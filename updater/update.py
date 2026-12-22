"""Daily refresh of site/data.js. Runs in GitHub Actions. No AI, no API keys.

Every run:  diesel price (EIA via Lane Cost) and the newest DAT Dry Van Report.
New index:  when Lane Cost releases new data, sample lanes and refit the price model.
Any source that fails or looks wrong keeps its previous numbers.
"""
import datetime, html, json, math, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
import numpy as np

DATA = Path(__file__).resolve().parent.parent / "site" / "data.js"
API = "https://lanecost.com/api/v1/"
EQUIPMENT = ("dry-van", "reefer", "flatbed", "step-deck", "power-only", "hotshot", "box-truck")
FEED = "https://www.dat.com/blog/feed"
HUB = dict(AL="Birmingham", AR="Little Rock", AZ="Phoenix", CA="Los Angeles", CO="Denver", CT="Hartford", DE="Wilmington", FL="Orlando", GA="Atlanta", IA="Des Moines", ID="Boise", IL="Chicago", IN="Indianapolis", KS="Wichita", KY="Louisville", LA="Baton Rouge", MA="Worcester", MD="Baltimore", ME="Portland", MI="Detroit", MN="Minneapolis", MO="Kansas City", MS="Jackson", MT="Billings", NC="Charlotte", ND="Fargo", NE="Omaha", NH="Manchester", NJ="Newark", NM="Albuquerque", NV="Las Vegas", NY="Albany", OH="Columbus", OK="Oklahoma City", OR="Portland", PA="Harrisburg", RI="Providence", SC="Greenville", SD="Sioux Falls", TN="Nashville", TX="Dallas", UT="Salt Lake City", VA="Richmond", VT="Burlington", WA="Seattle", WV="Charleston", WI="Milwaukee", WY="Cheyenne")


def get(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 day-board-updater"})
            return urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
        except Exception:
            if attempt == 3:
                raise
            time.sleep(15 * (attempt + 1))


def api(path, **q):
    return json.loads(get(API + path + ("?" + urllib.parse.urlencode(q) if q else "")))


def read():
    out = {}
    for name in ("META", "MODEL", "STATES", "CITIES", "REGIONS"):
        out[name] = json.loads(re.search(rf"^const {name} = (.*);$", DATA.read_text(), re.M).group(1))
    return out


def write(d):
    lines = ["// Written by updater/update.py. Do not edit by hand."]
    lines += [f"const {k} = {json.dumps(v)};" for k, v in d.items()]
    DATA.write_text("\n".join(lines) + "\n")


def curve(m):
    l = math.log(max(m, 25))
    return [l ** i for i in range(5)]


def refit(d, stamp, month):
    """Lane Cost prices split into origin + destination + distance, so a sample of lanes recovers them all."""
    S, pos = sorted(HUB), {f"{c}, {s}": (a, b) for c, s, a, b in d["CITIES"]}
    here = {s: pos[f"{HUB[s]}, {s}"] for s in S}
    pairs = {p for s in S for h in ("IL", "CA") if s != h for p in ((h, s), (s, h))}
    for s in S:
        near = min((t for t in S if t != s), key=lambda t: (here[t][0] - here[s][0]) ** 2 + (here[t][1] - here[s][1]) ** 2)
        pairs.add((s, near))
    A, y = [], []
    for a, b in sorted(pairs):
        e = api("estimate", origin=f"{HUB[a]}, {a}", destination=f"{HUB[b]}, {b}", equipment="dry-van")["data"]
        row = [0.0] * 101
        row[S.index(a)] = row[48 + S.index(b)] = 1.0
        row[96:] = curve(e["miles"])
        A.append(row)
        y.append(math.log(e["estimates"][0]["totalUsd"] / e["miles"]))
        time.sleep(1.1)  # the free limit is 60 requests a minute
    A, y = np.array(A), np.array(y)
    w = np.linalg.lstsq(A, y, rcond=None)[0]
    if np.abs(y - A @ w).max() > 0.02:
        raise ValueError("price model no longer fits Lane Cost")
    rows = {x["state"]: x for x in api("states", equipment="dry-van")["data"]["states"]}
    states = {}
    for i, s in enumerate(S):
        x = rows[s]
        if not (1 < x["outboundRatePerMile"] < 12 and 1 < x["inboundRatePerMile"] < 12):
            raise ValueError(f"odd rate for {s}")
        states[s] = [d["STATES"][s][0], x["outboundRatePerMile"], x["inboundRatePerMile"], x["outboundVsNationalPct"], round(float(w[i]), 7), round(float(w[48 + i]), 7)]
    d["STATES"] = states
    d["MODEL"]["poly"] = [float(v) for v in w[96:]]
    d["META"].update(index=month, indexStamp=stamp)


def index(d):
    r = api("rates")
    stamp, month = r["meta"]["dataUpdated"], r["data"]["month"]
    rpm = {x["equipment"]: x["ratePerMile"] for x in r["data"]["rates"]}
    ratios = {k: round(rpm[k] / rpm["dry-van"], 3) for k in EQUIPMENT}
    if not all(0.3 < v < 3 for v in ratios.values()):
        raise ValueError("odd equipment rates")
    d["META"]["equip"] = ratios
    if d["META"]["indexStamp"] == stamp and "--force" not in sys.argv:
        return "no new release"
    refit(d, stamp, month)
    return f"updated to {month}"


def diesel(d):
    x = api("diesel")["data"]["latest"]
    price, week = float(x["pricePerGallon"]), datetime.date.fromisoformat(x["week"])
    if not 1 < price < 15:
        raise ValueError("odd diesel price")
    d["META"]["diesel"] = [price, week.isoformat()]
    return f"${price} for {week}"


def dat(d):
    links = re.findall(r"<link>(https://www\.dat\.com/blog/dry-van-report[a-z0-9-]*)", get(FEED))
    if not links:
        return "no dry van report in the feed"
    page = re.sub(r"(?s)<(script|style).*?</\1>", "", get(links[0]))
    text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", page)))
    week = datetime.datetime.strptime(re.search(r"Week Ending (\w+ \d+, \d{4})", text).group(1), "%B %d, %Y").date().isoformat()
    if week < d["META"]["dat"]["week"]:
        return "feed is older than what we have"
    avg = float(re.search(r"spot linehaul rates[^$]*averaged \$(\d\.\d\d) per mile", text).group(1))
    rows = re.findall(r"\b\d{1,2} ([A-Z][A-Za-z .-]{3,30}?) \$(\d\.\d\d) ([+\u2212-]?)\$(\d\.\d\d) [+\u2212-]?\$\d\.\d\d", text)
    regions = [[n.replace("Florida-So Georgia", "Florida, South Georgia"), float(v), (-1 if s in "\u2212-" and s else 1) * float(w)] for n, v, s, w in rows]
    if not 8 <= len(regions) <= 16 or not all(0.8 < r[1] < 9 for r in regions) or not 0.8 < avg < 9:
        raise ValueError("report table looks different")
    d["REGIONS"] = sorted(regions, key=lambda r: -r[1])
    d["META"]["dat"] = dict(week=week, avg=avg, url=links[0])
    return f"week ending {week}, {len(regions)} regions"


if __name__ == "__main__":
    d, failed = read(), 0
    for name, step in (("Lane Cost index", index), ("Diesel", diesel), ("DAT report", dat)):
        before = json.dumps(d)
        try:
            print(f"{name}: {step(d)}")
        except Exception as e:
            d = json.loads(before)
            failed += 1
            print(f"::warning::{name} kept its old numbers: {type(e).__name__}: {e}")
    if failed == 3:
        sys.exit("Every source failed, nothing was written.")
    d["META"]["checked"] = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    write(d)
