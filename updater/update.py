"""Daily refresh of site/data.js. Runs in GitHub Actions. No AI, no API keys.

Every run:  diesel price (EIA via Lane Cost) and the newest DAT reports.
New index:  when Lane Cost releases new data, sample lanes to learn how distance and destination change a price.
Then blend: DAT sets the level for each region, because it is weekly and is what carriers are paid.
            Lane Cost only sets the differences between lanes. Its own level is higher.
Any source that fails or looks wrong keeps its previous numbers.
"""
import datetime, html, json, math, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
import numpy as np

DATA = Path(__file__).resolve().parent.parent / "site" / "data.js"
API = "https://lanecost.com/api/v1/"
EQUIPMENT = ("dry-van", "reefer", "flatbed", "step-deck", "power-only", "hotshot", "box-truck")
FEED = "https://www.dat.com/blog/feed"
# DAT does not say which states make up its regions, so this grouping is ours. States left out are not in DAT's table.
GROUP = {"California": "CA", "Ohio River": "IN OH KY", "Great Lakes": "IL MI WI", "Lower Midwest": "MO IA KS NE", "Upper Atlantic": "PA NJ NY MD DE", "Lower Mountain": "AZ NM NV UT CO", "Southeast": "GA AL TN MS", "Carolinas": "NC SC", "South Central": "TX OK AR LA", "Florida, South Georgia": "FL"}
# Little outbound freight: high rates there do not mean loads. DAT names North Dakota and New Mexico, the rest have under 1.5 million people.
THIN = "ND SD MT WY VT ME NH NM".split()
PEOPLE = dict(AL=5.0, AZ=7.2, AR=3.0, CA=39.5, CO=5.8, CT=3.6, DE=1.0, FL=21.5, GA=10.7, ID=1.8, IL=12.8, IN=6.8, IA=3.2, KS=2.9, KY=4.5, LA=4.7, ME=1.4, MD=6.2, MA=7.0, MI=10.1, MN=5.7, MS=3.0, MO=6.2, MT=1.1, NE=2.0, NV=3.1, NH=1.4, NJ=9.3, NM=2.1, NY=20.2, NC=10.4, ND=0.8, OH=11.8, OK=4.0, OR=4.2, PA=13.0, RI=1.1, SC=5.1, SD=0.9, TN=6.9, TX=29.1, UT=3.3, VT=0.6, VA=8.6, WA=7.7, WV=1.8, WI=5.9, WY=0.6)
SPREAD, DISTANCE, LEVEL = 0.5, 0.6, 1.0  # chosen by leaving out each of 34 real December 2026 offers in turn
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
    raw = {}
    for i, s in enumerate(S):
        x = rows[s]
        if not (1 < x["outboundRatePerMile"] < 12 and 1 < x["inboundRatePerMile"] < 12):
            raise ValueError(f"odd rate for {s}")
        raw[s] = [x["outboundRatePerMile"], round(float(w[48 + i]), 7)]
    d["MODEL"]["raw"] = raw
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
    d["MODEL"].setdefault("region", {}).update({n: v for n, v, _ in regions})  # a region that drops out of the table keeps its last rate
    d["REGIONS"] = sorted(regions, key=lambda r: -r[1])
    d["META"]["dat"] = dict(week=week, avg=avg, url=links[0])
    return f"week ending {week}, {len(regions)} regions"


def trailers(d):
    """Reefer and flatbed against van, from DAT's own weekly national rates."""
    feed, fuel, out = get(FEED), fuel_part(d), {}
    text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(feed))))
    for key, name, extra in (("reefer", "Reefer", 1.09), ("flatbed", "Flatbed", 1.19)):  # they burn more fuel than a van
        m = re.search(name + r" spot linehaul rates[^$]{0,60}averaged \$(\d\.\d\d) per mile", text)
        if m:
            out[key] = round((float(m.group(1)) + fuel * extra) / (d["META"]["dat"]["avg"] + fuel), 3)
    if not out or not all(0.8 < v < 1.6 for v in out.values()):
        raise ValueError("no reefer or flatbed rate")
    d["META"]["equip"].update(out)
    return str(out)


def fuel_part(d):
    """DAT's rates leave fuel out. This matches the fuel part of its all-in averages in November and December 2026."""
    return (d["META"]["diesel"][0] - 1) / 6


def blend(d):
    M, raw, fuel = d["MODEL"], d["MODEL"]["raw"], fuel_part(d)
    mean = lambda f, group: sum(PEOPLE[s] * f(s) for s in group) / sum(PEOPLE[s] for s in group)
    lc = lambda s: math.log(raw[s][0])
    leave, xs, ys = {}, [], []
    for name, group in GROUP.items():
        group = group.split()
        inside, rate = mean(lc, group), math.log(M["region"][name] + fuel)
        xs.append(inside)
        ys.append(rate)
        for s in group:
            leave[s] = rate + SPREAD * (lc(s) - inside)
    slope, base = np.polyfit(xs, ys, 1)
    nation = d["META"]["dat"]["avg"] + fuel
    for s in raw:
        if s not in leave:  # no DAT number, so stay halfway to the national average
            leave[s] = (base + slope * lc(s) + math.log(nation)) / 2
    poly = sum(c * math.log(750) ** i for i, c in enumerate(M["poly"]))
    here, there = mean(leave.get, raw), mean(lambda s: raw[s][1], raw)
    M.update(c0=float(math.log(nation * LEVEL) - here - DISTANCE * (there + poly)), c1=DISTANCE, fuel=round(fuel, 3), nation=round(nation, 3))
    known = {s for g in GROUP.values() for s in g.split()}
    states = {}
    for s in sorted(raw):
        out = math.exp(M["c0"] + leave[s] + DISTANCE * (there + poly))
        into = math.exp(M["c0"] + here + DISTANCE * (raw[s][1] + poly))
        if not (1 < out < 12 and 1 < into < 12):
            raise ValueError(f"odd rate for {s}")
        states[s] = [d["STATES"][s][0], round(out, 2), round(into, 2), round((out / nation - 1) * 100, 1), round(leave[s], 7), raw[s][1], 2 if s in THIN else 0 if s in known else 1]
    d["STATES"] = states
    return f"national ${nation:.2f} with fuel"


if __name__ == "__main__":
    d, failed = read(), 0
    for name, step in (("Lane Cost index", index), ("Diesel", diesel), ("DAT report", dat), ("Reefer and flatbed", trailers), ("State rates", blend)):
        before = json.dumps(d)
        try:
            print(f"{name}: {step(d)}")
        except Exception as e:
            d = json.loads(before)
            failed += 1
            print(f"::warning::{name} kept its old numbers: {type(e).__name__}: {e}")
    if failed >= 4:
        sys.exit("Every source failed, nothing was written.")
    d["META"]["checked"] = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    write(d)
