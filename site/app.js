{
const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
$("f-eq").innerHTML = $("c-eq").innerHTML = Object.entries(EQ).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");

/* city suggestions for every box that uses the list */
document.addEventListener("input", e => {
  if (e.target.getAttribute("list") !== "places") return;
  const q = norm(e.target.value); if (q.length < 2) return;
  const st = codes.filter(s => STATES[s][0].toLowerCase().startsWith(q)).map(s => STATES[s][0]);
  const hits = [...city.filter(c => norm(c.name).startsWith(q)), ...allPlaces.filter(c => norm(c.name).startsWith(q))].map(c => c.name);
  $("places").innerHTML = [...new Set([...st, ...hits])].slice(0, 12).map(n => `<option value="${esc(n)}">`).join("");
});

/* ---------- search ---------- */
let page = 0, shown = [], open = "", all = [];
const keys = { from: "f-from", dho: "f-dho", to: "f-to", dhd: "f-dhd", eq: "f-eq", min: "f-min", max: "f-max", rate: "f-rate", rpm: "f-rpm", days: "f-days", mk: "f-mk" };
const id = l => l.a.name + " to " + l.b.name;
const costs = () => { const k = S.cost, fuel = (+k.fuel || META.diesel[0]) / Math.max(1, +k.mpg || 6.5), driver = +k.driver || 0, other = +k.other || 0; return { fuel, driver, other, all: fuel + driver + other }; };
function near(q, radius) {
  const out = new Map();
  for (const c of city) { if (q.any || q.states && q.states.includes(c.st)) out.set(c, 0); else if (q.city) { const d = q.city.name === c.name ? 0 : miles(q.city, c); if (d <= radius) out.set(c, d); } }
  return out;
}
function find() {
  const f = S.f, A = where(f.from), B = where(f.to); $("f-from").classList.toggle("bad", !!A.bad); $("f-to").classList.toggle("bad", !!B.bad);
  if (A.bad || B.bad) return { why: `Can't find "${A.bad ? f.from : f.to}". Use a city and state like Ocala, FL, or state codes like GA, FL.` };
  const O = near(A, +f.dho || 0), D = near(B, +f.dhd || 0), r = META.equip[f.eq], k = costs().all;
  for (const [q, m, w] of [[A, O, "origin"], [B, D, "destination"]]) if (!m.size) { const c = [...city].sort((x, y) => miles(q.city, x) - miles(q.city, y))[0]; return { why: `No board city within that radius of ${q.city.name}. The nearest is ${c.name}, ${miles(q.city, c)} miles away. Raise the ${w} deadhead.` }; }
  const out = [];
  for (const l of lanes) {
    if (!O.has(l.a) || !D.has(l.b)) continue;
    const v = Math.round(l.v * r / 10) * 10, pm = v / l.m, dho = O.get(l.a), dhd = D.get(l.b);
    if (l.m < (+f.min || 0) || l.m > (+f.max || 1e9) || v < (+f.rate || 0) || pm < (+f.rpm || 0) || l.days > (+f.days || 99) || f.mk && l.mk !== f.mk || f.fav && !S.fav[id(l)]) continue;
    out.push({ ...l, v, pm, dho, dhd, net: v - (l.m + dho + dhd) * k });
  }
  const [s, dir] = S.sort, val = { o: l => l.a.name, d: l => l.b.name, mk: l => STATES[l.b.st][1] }[s] || (l => l[s]);
  out.sort((x, y) => { const p = val(x), q = val(y); return (p < q ? -1 : p > q ? 1 : 0) * dir; });
  return { out };
}
const cols = [["v", "Rate"], ["pm", "$/mile"], ["m", "Trip"], ["o", "Origin"], ["dho", "DH-O"], ["d", "Destination"], ["dhd", "DH-D"], ["days", "Days"], ["mk", "Market"], ["net", "Net"]];
function board() {
  const r = find(); all = r.out || [];
  const size = 30, pages = Math.max(1, Math.ceil(all.length / size)); page = Math.max(0, Math.min(page, pages - 1)); shown = all.slice(page * size, page * size + size);
  $("rows").innerHTML = `<div class="r head"><span></span>${cols.map(([k, t]) => `<button data-sort="${k}"${S.sort[0] === k ? ` aria-sort="${S.sort[1] > 0 ? "ascending" : "descending"}"` : ""}>${t}${S.sort[0] === k ? (S.sort[1] > 0 ? " ▲" : " ▼") : ""}</button>`).join("")}<span></span></div>` +
    (shown.map((l, i) => { const k = id(l), o = open === k, s = !!S.fav[k];
      return `<div class="r lane${o ? " open" : ""}" data-i="${i}"><button class="star" data-star="${i}" aria-pressed="${s}" aria-label="Star ${k}">${s ? "★" : "☆"}</button><span class="v">${usd(l.v)}</span><span class="pm">${pm$(l.pm)}</span><span class="tr dim">${num(l.m)} mi</span><b class="o">${l.a.name}</b><span class="dho dim">${l.dho || ""}</span><b class="d">${l.b.name}</b><span class="dhd dim">${l.dhd || ""}</span><span class="dy">${l.days}</span><span class="mk ${l.mk}">${l.mk}</span><span class="net ${l.net < 0 ? "no" : ""}">${usd(l.net)}</span><button class="exp" aria-expanded="${o}" aria-label="Details for ${k}">${o ? "−" : "+"}</button></div>${o ? details(l) : ""}`; }).join("") ||
      `<p class="pad">${esc(r.why || "No lanes match. Lower the filters, or widen the deadhead.")}</p>`);
  $("count").innerHTML = `<b>${num(all.length)} lanes</b> <span class="dim">estimated rates, ${EQ[S.f.eq].toLowerCase()}</span>`;
  $("pageno").textContent = `Page ${page + 1} of ${num(pages)}`; $("prev").disabled = !page; $("next").disabled = page >= pages - 1;
}
/* best way home: straight back, or through a third city */
function home(l) {
  const r = META.equip[S.f.eq], k = costs().all, back = lane(l.b, l.a, 0, S.f.eq), opts = [{ via: null, v: back.v, m: back.m }];
  for (const c of city) if (c !== l.a && c !== l.b) { const x = lane(l.b, c), y = lane(c, l.a); if (x.m > 200 && y.m > 200 && x.m + y.m < back.m * 1.6 + 200) opts.push({ via: c, v: (x.v + y.v) * r, m: x.m + y.m }); }
  for (const o of opts) o.net = o.v - o.m * k;
  const via = opts.slice(1).sort((x, y) => y.net - x.net), seen = {}; return [opts[0], ...via.filter(o => !seen[o.via.st] && (seen[o.via.st] = 1)).slice(0, 3)];
}
function details(l) {
  const c = costs(), t = l.m + l.dho + l.dhd, ask = Math.round(l.v * 1.1 / 10) * 10, low = Math.round(l.v * .9 / 10) * 10, k = id(l);
  return `<div class="more"><div><h3>Rate</h3><dl class="kv"><dt>Usual range</dt><dd>${usd(l.v * .8)} to ${usd(l.v * 1.2)}</dd><dt>Ask first for</dt><dd>${usd(ask)}</dd><dt>Walk away under</dt><dd>${usd(low)}</dd></dl>
   <h3 style="margin-top:12px">What to say</h3><p class="small">"Hi, I have a ${EQ[S.f.eq].toLowerCase()} empty near ${l.a.name}. What are you paying to ${l.b.name}? I need ${usd(ask)} to cover it. What's the weight, and is it live or drop?"</p></div>
  <div><h3>Your profit</h3><dl class="kv"><dt>Rate</dt><dd>${usd(l.v)}</dd><dt>Fuel, ${num(t)} mi with deadhead</dt><dd>${usd(-t * c.fuel)}</dd><dt>Driver</dt><dd>${usd(-t * c.driver)}</dd><dt>Other costs</dt><dd>${usd(-t * c.other)}</dd><dt class="sum">Net</dt><dd class="sum ${l.net < 0 ? "no" : "go"}">${usd(l.net)}</dd><dt>Net per day</dt><dd>${usd(l.net / l.days)}</dd></dl></div>
  <div><h3>Way back to ${l.a.name}</h3><dl class="kv">${home(l).map(o => `<dt>${o.via ? "Through " + o.via.name : "Straight back"}, ${num(o.m)} mi</dt><dd>${usd(o.v)}, net ${usd(o.net)}</dd>`).join("")}</dl></div>
  <label for="note">Your note on this lane<input id="note" data-k="${k}" value="${esc(S.notes[k])}"></label>
  <div class="bar"><button data-act="book" class="main">Book as my load</button><button data-act="check">Check an offer</button><button data-act="plan">Add to week</button><button data-act="swap">Search the return</button><a href="${maps(l.a.name, l.b.name)}">Route in Google Maps</a></div></div>`;
}
const fill = () => { for (const k in keys) $(keys[k]).value = S.f[k]; $("f-fav").checked = !!S.f.fav; for (const k in S.c) if ($("c-" + k)) $("c-" + k).value = S.c[k]; };
const rerun = () => { page = 0; open = ""; save(); board(); };
const tabs = () => $("searches").innerHTML = S.searches.map((s, i) => `<span><button data-use="${i}">${esc(s.name)}</button><button data-drop="${i}" aria-label="Remove search ${esc(s.name)}">×</button></span>`).join("");
let wait; on("search", "input", e => { for (const k in keys) S.f[k] = $(keys[k]).value; S.f.fav = $("f-fav").checked; clearTimeout(wait); wait = setTimeout(rerun, 180); });
on("search", "submit", e => { e.preventDefault(); rerun(); });
on("swap", "click", () => { const f = S.f;[f.from, f.to, f.dho, f.dhd] = [f.to, f.from, f.dhd, f.dho]; fill(); rerun(); });
on("reset", "click", () => { S.f = blankF(); fill(); rerun(); });
const fold = (b, p) => on(b, "click", () => { $(p).hidden = !$(p).hidden; $(b).setAttribute("aria-expanded", !$(p).hidden); });
fold("more", "filters"); fold("costbtn", "costs");
on("savesearch", "click", () => { const f = S.f; S.searches.push({ name: `${f.from || "Anywhere"} to ${f.to || "anywhere"}`, f: { ...f } }); S.searches = S.searches.slice(-12); save(); tabs(); toast("Search saved"); });
on("searches", "click", e => { const d = e.target.dataset; if (d.use) { S.f = { ...blankF(), ...S.searches[d.use].f }; fill(); rerun(); } if (d.drop) { S.searches.splice(+d.drop, 1); save(); tabs(); } });
on("prev", "click", () => { page--; board(); $("rows").scrollIntoView(); }); on("next", "click", () => { page++; board(); $("rows").scrollIntoView(); });
on("rows", "input", e => { if (e.target.id === "note") { const k = e.target.dataset.k; if (e.target.value) S.notes[k] = e.target.value; else delete S.notes[k]; save(); } });
on("rows", "click", e => {
  const b = e.target.closest("button"), d = b ? b.dataset : {};
  if (d.sort) { S.sort = S.sort[0] === d.sort ? [d.sort, -S.sort[1]] : [d.sort, "o d dho dhd m days".split(" ").includes(d.sort) ? 1 : -1]; page = 0; save(); return board(); }
  if (d.star) { const k = id(shown[d.star]); if (S.fav[k]) delete S.fav[k]; else S.fav[k] = 1; save(); return board(); }
  if (d.act) { const l = shown.find(l => id(l) === open), n = { from: l.a.name, to: l.b.name };
    if (d.act === "book") book({ ...n, pay: l.v, mi: l.m }); if (d.act === "check") { S.c = { ...S.c, ...n, eq: S.f.eq, pay: "", dh: String(l.dho), mi: "" }; fill(); save(); check(); location.hash = "check"; }
    if (d.act === "plan") { keep(); if (S.example) S.plan = []; S.example = false; S.plan.push({ ...n, pay: "" }); save(); plan(); toast("Added to the week planner"); }
    if (d.act === "swap") { Object.assign(S.f, { from: n.to, to: n.from }); fill(); rerun(); $("v-board").scrollIntoView(); } return; }
  const r = e.target.closest(".lane"); if (r) { const k = id(shown[r.dataset.i]); open = open === k ? "" : k; board(); }
});
const kfill = () => { for (const k in S.cost) $("k-" + k).value = S.cost[k]; $("k-fuel").placeholder = META.diesel[0].toFixed(2); const c = costs(); $("costline").textContent = `${pm$(c.all)} a mile in total, ${pm$(c.fuel)} of it fuel. These are example costs. Put in your company's numbers. Empty diesel uses the US average.`; };
on("costs", "input", () => { for (const k in S.cost) S.cost[k] = $("k-" + k).value; save(); kfill(); board(); }); on("costs", "submit", e => e.preventDefault());
on("copycsv", "click", () => copy(table([["Origin", "DH-O", "Destination", "DH-D", "Miles", "Rate", "Per mile", "Market", "Net"], ...all.slice(0, 1000).map(l => [l.a.name, l.dho, l.b.name, l.dhd, l.m, l.v, l.pm.toFixed(2), l.mk, Math.round(l.net)])]), `Copied ${num(Math.min(1000, all.length))} lanes. Paste into a sheet`));

/* ---------- offers ---------- */
function judge(c) {
  const a = spot(c.from), b = spot(c.to); if (!a || !b || a.name === b.name) return null;
  const l = lane(a, b, +c.mi || 0, EQ[c.eq] ? c.eq : "dry-van"), pay = +c.pay || 0, real = pay / (l.m + (+c.dh || 0)), diff = real / l.pm - 1, [word, cls] = verdict(diff);
  return { ...l, pay, real, diff, word, cls };
}
/* reasons for and against, in plain words */
function reasons(j, c) {
  const pro = [], con = [], k = costs().all, dh = +c.dh || 0, net = j.pay - (j.m + dh) * k, day = net / j.days, pct = Math.round(Math.abs(j.diff) * 100), eq = EQ[c.eq] ? c.eq : "dry-van", st = STATES[j.b.st][0], ask = usd(Math.round(j.v * 1.1 / 10) * 10);
  if (j.diff >= .05) pro.push(`Pays ${pct}% above the market average.`); else if (j.diff >= -.1) (j.diff < 0 ? con : pro).push(pct ? `Pays ${pct}% ${j.diff < 0 ? "below" : "above"} the market average. Ask for ${ask}.` : `Pays the market average. Ask for ${ask}.`); else con.push(`Pays ${pct}% below the market average. Ask for ${ask}.`);
  if (j.diff > .35) con.push("Far above market. Ask why: heavy, extra stops, tight times, team only, or a fake broker.");
  if (net < 0) con.push(`Loses ${usd(-net)} after fuel, driver and other costs.`); else (day >= 300 ? pro : con).push(`Leaves ${usd(net)} after costs, ${usd(day)} a day.`);
  if (j.mk === "Strong") pro.push(`${st} pays well for the next load.`); if (j.mk === "Weak") con.push(`${st} pays badly for the next load. Find the way out first.`);
  if (dh > j.m * .15) con.push(`${num(dh)} empty miles is a lot for a ${num(j.m)}-mile trip.`); else if (dh) pro.push(`Only ${num(dh)} empty miles.`);
  const back = lane(j.b, j.a, 0, eq), all = (j.pay + back.v) / (j.m + dh + back.m); (all >= k * 1.3 ? pro : con).push(`With an average load straight back, the round trip makes ${pm$(all)} a mile. Your cost is ${pm$(k)}.`);
  if (j.m < 250) con.push("Short trip. Loading and unloading can eat the whole day.");
  const name = (c.broker || "").trim(), b = name && S.brokers.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (b) { if (b.rank === "Good") pro.push(`You rated ${b.name} as good.`); if (b.rank === "Do not use") con.push(`You marked ${b.name} as do not use.`); if (+b.days > 35) con.push(`${b.name} pays in ${b.days} days.`); else if (+b.days) pro.push(`${b.name} pays in ${b.days} days.`); }
  else con.push(name ? `${name} is not in your broker book. Check the MC number first.` : "No broker entered. Check the MC number before you book.");
  return { pro, con };
}
function check() {
  const j = judge(S.c), r = $("result");
  for (const k of ["from", "to"]) $("c-" + k).classList.toggle("bad", !!S.c[k] && !spot(S.c[k]));
  if (!j) { r.innerHTML = "<p>Enter two different places, like GA and Dallas, TX.</p>"; return; }
  const at = Math.max(3, Math.min(97, 50 + (j.real / j.pm - 1) * 125)), w = j.pay ? reasons(j, S.c) : null, ul = (t, l, c) => `<div><h3 class="${c}">${t}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join("") || "<li>Nothing stands out.</li>"}</ul></div>`;
  r.innerHTML = `<p class="dim">${j.a.name} to ${j.b.name}, ${num(j.m)} miles${S.c.broker ? ", " + esc(S.c.broker) : ""}</p>` + (j.pay ? `<div class="verdict ${j.cls}">${j.word}</div><p>${usd(j.pay)} is ${pm$(j.real)} a mile${+S.c.dh ? " with deadhead" : ""}. The market is about ${pm$(j.pm)}, or ${usd(j.v)}.</p>` : `<h2>Market is about ${usd(j.v)}</h2><p>Enter the broker's offer to get a verdict.</p>`) +
    `<div class="gauge"><span class="dn" style="left:25%">${usd(j.v * .8)}</span><span class="dn" style="left:50%">${usd(j.v)}</span><span class="dn" style="left:75%">${usd(j.v * 1.2)}</span>${j.pay ? `<i style="left:${at}%"></i><span class="up" style="left:${Math.max(12, Math.min(88, at))}%">This offer</span>` : ""}</div>` +
    (w ? `<div class="pc">${ul("Pluses", w.pro, "go")}${ul("Minuses", w.con, "no")}</div>` : "") +
    `<p class="dim small">${j.a.whole || j.b.whole ? "A whole state is measured from the middle of its cities. Add the city for a closer number. " : ""}Market numbers are estimates and can be off by about 20%. Check the appointment times and the driver's hours yourself.</p>`;
}
/* "GA to Dallas TX 3500 dh 40 TQL" */
function oneLine(t) {
  const c = { from: "", to: "", eq: "dry-van", pay: "", dh: "", mi: "", broker: "" }; t = " " + t.replace(/\s+/g, " ").trim() + " ";
  const take = (re, k) => { t = t.replace(re, (m, a) => { c[k] = a.replace(/,/g, ""); return " "; }); };
  take(/\s(?:dh|deadhead)[\s:]*(\d+)(?:\s*mi(?:les)?)?(?=\s)/i, "dh"); take(/\s(\d+)\s*(?:dh|deadhead)(?=\s)/i, "dh"); take(/\s([\d,]+)\s*(?:miles|mile|mi)(?=\s)/i, "mi");
  for (const [k, n] of [["reefer", "reefer"], ["flatbed", "flatbed"], ["step-deck", "step deck"]]) if (t.toLowerCase().includes(` ${n} `)) { c.eq = k; t = t.replace(new RegExp(` ${n} `, "i"), " "); }
  const m = t.match(/\s\$?\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?\s?\$?(?=\s)/i); let head = t, tail = "";
  if (m) { c.pay = String(+m[1].replace(/,/g, "") * (m[2] ? 1000 : 1)); head = t.slice(0, m.index); tail = t.slice(m.index + m[0].length); }
  const clean = x => x.trim().replace(/^(?:from|с|из|load|от)\s+/i, "").replace(/\s+(?:for|at|за|pays|rate)$/i, "").replace(/[,\s]+$/, ""), side = clean(head).split(/\s*(?:->|➜|→|–|—|>)\s*|\s+-\s+|\s+(?:to|до|в|на)\s+/i).map(clean).filter(Boolean);
  c.from = side[0] || ""; c.to = side[1] || ""; c.broker = tail.trim().replace(/^(?:by|from|broker|от)\s+/i, "").slice(0, 60); return c;
}
document.querySelectorAll("[data-quick]").forEach(f => f.addEventListener("submit", e => {
  e.preventDefault(); const i = f.querySelector("input"), c = oneLine(i.value), a = spot(c.from), b = spot(c.to), bad = !a ? c.from : !b ? c.to : ""; i.classList.toggle("bad", !a || !b);
  if (!a || !b) return toast(bad ? `Can't find "${bad}". Try a city and state, like Dallas TX` : "Type it like this: GA to Dallas TX 3500");
  S.c = { ...c, from: a.name, to: b.name }; $("q1").value = $("q2").value = i.value; fill(); save(); check(); location.hash = "check";
}));
on("offer", "input", () => { for (const k in S.c) if ($("c-" + k)) S.c[k] = $("c-" + k).value; save(); check(); });
on("offer", "submit", e => { e.preventDefault(); const j = judge(S.c); if (!j || !j.pay) { toast("Enter two cities and the offer first"); return $("c-pay").focus(); } logit(S.c); });
on("bookoffer", "click", () => { const j = judge(S.c); if (!j || !j.pay) return toast("Enter two cities and the offer first"); book({ from: j.a.whole ? "" : j.a.name, to: j.b.whole ? "" : j.b.name, pay: j.pay, mi: j.m }); $("l-broker").value = S.c.broker || ""; });
const logit = c => { S.log.unshift({ ...c, at: Date.now() }); S.log = S.log.slice(0, 300); save(); log(); toast("Saved to the log"); };
function log() {
  $("log").innerHTML = S.log.map((c, i) => { const j = judge(c); if (!j) return ""; const d = new Date(c.at);
    return `<div class="item"><span><b>${esc(j.a.name)} to ${esc(j.b.name)}</b> ${esc(c.broker)}<br><span class="dim small">${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. ${usd(j.pay)} at ${pm$(j.real)}/mi, market ${usd(j.v)}</span></span><b class="${j.cls}">${j.word}</b><button data-del="${i}">Delete</button></div>`; }).join("") || `<p class="dim">Nothing saved yet. Check an offer and save it here.</p>`;
}
on("log", "click", e => { const d = e.target.dataset.del; if (d) { S.log.splice(+d, 1); save(); log(); } });
const sure = (bid, text, fn) => on(bid, "click", () => { const b = $(bid); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = text; fn(); } else { b.dataset.sure = 1; b.textContent = "Tap again to clear"; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 3000); } });
sure("clearlog", "Clear log", () => { S.log = []; save(); log(); });

/* reads load lists ("City, ST ➜ City, ST $3,000") and trip messages with full addresses */
function parse(text) {
  const out = [], money = t => [...t.matchAll(/\$\s?([\d,]{3,7})(?!\.\d*\s*\/)/g)].map(m => +m[1].replace(/,/g, "")).filter(n => n >= 100);
  const dollars = t => { const r = t.match(/Total:\s*\$?\s*([\d,]+)\s*\$?/i) || t.match(/Rate:\s*\$?\s*([\d,]+)/i); return r ? [+r[1].replace(/,/g, "")] : money(t); };
  const loc = "([A-Za-z][A-Za-z.' -]*?),\\s*([A-Za-z]{2})\\b", arrow = new RegExp(loc + "[^\\n$]{0,12}?\\s*(?:➜|→|➔|➡️?|->|–>|\\bto\\b|–|—)\\s*" + loc, "gi");
  if (/\d{5}/.test(text) && /STOP\s*\d|NEW TRIP/i.test(text)) {
    for (const t of text.split(/(?=NEW TRIP)/i)) {
      const st = [...t.split(/CHARGES/i)[0].matchAll(/([A-Za-z][A-Za-z.' -]*?)\s*,\s*([A-Z]{2})\s+\d{5}/g)].map(m => [m[1].trim(), m[2]]); if (st.length < 2) continue;
      const mi = t.match(/Miles:\s*([\d,]+)/i), [p] = dollars(t.split(/CHARGES/i)[0]), z = st.at(-1), round = st[0].join() === z.join();
      out.push({ from: st[0], to: round ? st[1] : z, pay: p, mi: mi ? +mi[1].replace(/,/g, "") : 0, round });
    }
    return out;
  }
  const hits = [...text.matchAll(arrow)];
  hits.forEach((m, i) => { const body = text.slice(m.index + m[0].length, hits[i + 1] ? hits[i + 1].index : undefined);
    for (const pay of [...new Set(money(body))].slice(0, 6)) out.push({ from: [m[1].trim(), m[2].toUpperCase()], to: [m[3].trim(), m[4].toUpperCase()], pay, mi: 0 }); });
  return out;
}
let read = [];
function pasted() {
  const spot = ([n, st]) => { if (!STATES[st]) return null; const w = n.split(" "); for (let i = 0; i < w.length; i++) { const p = place(w.slice(i).join(" ") + ", " + st); if (p) return { p }; } return { p: city.find(c => c.st === st), guess: `${n}, ${st}` }; };
  read = parse(S.paste).map(x => { const a = spot(x.from), b = spot(x.to); if (!a || !b || !x.pay || a.p === b.p) return null;
    if (x.round) { const o = lane(a.p, b.p), h = lane(b.p, a.p), v = o.v + h.v, m = x.mi || o.m + h.m, [word, cls] = verdict(x.pay / v * (o.m + h.m) / m - 1); return { a, b, m, v, pay: x.pay, word, cls, round: true }; }
    const l = lane(a.p, b.p, x.mi), [word, cls] = verdict(x.pay / l.v - 1); return { a, b, m: l.m, v: l.v, mk: l.mk, pay: x.pay, word, cls, own: x.mi }; }).filter(Boolean).sort((x, y) => y.pay / y.v - x.pay / x.v);
  $("parsed").innerHTML = read.map((x, i) => `<div class="item"><span><b>${esc(x.a.guess || x.a.p.name)} to ${esc(x.b.guess || x.b.p.name)}</b>${x.round ? " and back" : ""}<br><span class="dim small">${usd(x.pay)} at ${pm$(x.pay / x.m)}/mi, ${num(x.m)} mi, market ${usd(x.v)}${x.a.guess || x.b.guess ? ". Small town, priced from the state's main city" : ""}</span></span><b class="${x.cls}">${x.word}</b><button data-b="${i}">Book</button></div>`).join("") || (S.paste.trim() ? `<p class="dim">No lanes found. Each load needs an origin, a destination and a price, like: Dallas, TX to Atlanta, GA $2,300</p>` : "");
}
on("paste", "input", () => { S.paste = $("paste").value.slice(0, 40000); save(); pasted(); });
on("parsed", "click", e => { const x = read[e.target.dataset.b]; if (x) book({ from: x.a.p.name, to: x.b.p.name, pay: x.pay, mi: x.m }); });

/* ---------- week planner ---------- */
let undo = []; const keep = () => { undo.push(JSON.stringify([S.plan, S.example])); undo = undo.slice(-30); };
const cityOpts = codes.map(s => `<optgroup label="${STATES[s][0]}">` + city.filter(c => c.st === s).map(c => `<option>${c.name}</option>`).join("") + "</optgroup>").join("");
function sums() {
  let load = 0, dead = 0, gross = 0, hours = 0;
  const gaps = S.plan.map((g, i) => { const a = place(g.from), b = place(g.to), l = a !== b ? lane(a, b) : { m: 0, v: 0 }, gap = i && S.plan[i - 1].to !== g.from ? miles(place(S.plan[i - 1].to), a) : 0; load += l.m; dead += gap; gross += g.pay === "" ? l.v : +g.pay || 0; hours += (l.m + gap) / 55 + 2; return gap; });
  return { load, dead, gross, hours, gaps };
}
function totals() {
  const t = sums(), n = t.load + t.dead, over = t.hours > 70, tight = t.hours > 60;
  $("total").innerHTML = `<dl class="facts"><div><dt>Week gross</dt><dd>${usd(t.gross)}</dd></div><div><dt>Per mile, all miles</dt><dd>${n ? pm$(t.gross / n) : "$0.00"}</dd></div><div><dt>Net after costs</dt><dd>${usd(t.gross - n * costs().all)}</dd></div><div><dt>Loaded</dt><dd>${num(t.load)} mi</dd></div><div><dt>Deadhead</dt><dd>${num(t.dead)} mi</dd></div></dl>
   <p><b class="${over ? "no" : tight ? "mid" : "go"}">${num(t.hours)} of 70 on-duty hours.</b> ${over ? "Too much for one solo driver. Remove a leg or move it to next week." : tight ? "Legal on paper, but one delay breaks it." : "Fits a solo driver."}</p>
   <div class="meter"><i style="width:${Math.min(100, t.hours / .7)}%;${over ? "background:var(--no)" : ""}"></i></div><p class="dim small">Assumes 55 mph and 2 hours on duty per load. The legal limit is 70 hours in 8 days and 11 driving hours a shift.</p>`;
  return t;
}
function ideas() {
  const last = S.plan.at(-1), from = last ? last.to : "Orlando, FL", left = 70 - sums().hours - 2, mean = codes.reduce((t, s) => t + STATES[s][1], 0) / 48, seen = {};
  $("nexth").textContent = `Strong next moves from ${from}`;
  $("ideas").innerHTML = lanes.filter(l => l.a.name === from && l.m >= 250 && l.m / 55 <= left).map(l => ({ ...l, s: l.pm + .5 * (STATES[l.b.st][1] - mean) })).sort((x, y) => y.s - x.s).filter(l => !seen[l.b.st] && (seen[l.b.st] = 1)).slice(0, 5).map(l => `<div class="item"><span><b>${l.b.name}</b><br><span class="dim small">${num(l.m)} mi at ${pm$(l.pm)}/mi, <span class="${l.mk}">${l.mk.toLowerCase()}</span> market next</span></span><b>${usd(l.v)}</b><button data-to="${l.b.name}">Add</button></div>`).join("") || `<p class="dim">No hours left this week for another load over 250 miles.</p>`;
}
const legpm = g => { const l = lane(place(g.from), place(g.to)); return g.from === g.to ? "" : pm$((g.pay === "" ? l.v : +g.pay) / l.m) + "/mi"; };
function plan() {
  $("planhint").textContent = S.example ? "Example week, dry van. Change any leg, or clear it and build your own." : "Dry van. Leave the rate empty to use the market estimate.";
  const t = totals();
  $("legs").innerHTML = S.plan.map((g, i) => { const same = g.from === g.to, l = lane(place(g.from), place(g.to)); return `<div class="leg"><label for="p${i}-from">From<select id="p${i}-from" data-i="${i}" data-k="from">${cityOpts}</select></label><label for="p${i}-to">To<select id="p${i}-to" data-i="${i}" data-k="to">${cityOpts}</select></label><label for="p${i}-pay">Rate, $<input id="p${i}-pay" data-i="${i}" data-k="pay" type="number" min="0" inputmode="decimal" placeholder="${same ? 0 : l.v}"></label><output>${same ? 0 : num(l.m)} mi</output><output data-pm="${i}">${legpm(g)}</output><button data-rm="${i}" aria-label="Remove leg ${i + 1}">Remove</button></div>${t.gaps[i + 1] ? `<div class="gap">${num(t.gaps[i + 1])} empty miles to ${esc(S.plan[i + 1].from)}</div>` : ""}`; }).join("") || `<p class="dim">No legs yet. Add one here, or open a lane on the board and press Add to week.</p>`;
  S.plan.forEach((g, i) => { for (const k of ["from", "to", "pay"]) $(`p${i}-${k}`).value = g[k]; }); $("undo").disabled = !undo.length; ideas();
}
on("legs", "focusin", e => { if (e.target.dataset.k === "pay") keep(); });
on("legs", "input", e => { const { i, k } = e.target.dataset; if (k !== "pay") return; S.plan[i].pay = e.target.value; S.example = false; save(); totals(); $("undo").disabled = false; document.querySelector(`[data-pm="${i}"]`).textContent = legpm(S.plan[i]); });
on("legs", "change", e => { const { i, k } = e.target.dataset; if (!k || k === "pay") return; keep(); S.plan[i][k] = e.target.value; S.example = false; save(); plan(); $(`p${i}-${k}`).focus(); });
on("legs", "click", e => { const d = e.target.dataset.rm; if (d) { keep(); S.plan.splice(+d, 1); S.example = false; save(); plan(); } });
const add = to => { const l = S.plan.at(-1), from = l ? l.to : "Orlando, FL"; keep(); S.plan.push({ from, to: to || (from === "Atlanta, GA" ? "Dallas, TX" : "Atlanta, GA"), pay: "" }); S.example = false; save(); plan(); };
on("addleg", "click", () => add()); on("ideas", "click", e => { if (e.target.dataset.to) add(e.target.dataset.to); });
on("undo", "click", () => { if (undo.length) { [S.plan, S.example] = JSON.parse(undo.pop()); save(); plan(); } });
on("clearplan", "click", () => { keep(); S.plan = []; S.example = false; save(); plan(); });

/* ---------- my loads ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const steps = ["Booked", "Picked up", "Delivered", "Paid", "Cancelled"];
function book(x) { for (const k of ["from", "to", "pay", "mi"]) $("l-" + k).value = x[k]; $("l-date").value = iso(new Date()); location.hash = "loads"; setTimeout(() => $("l-no").focus(), 50); toast("Fill in the load number and press Add load"); }
function loads() {
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7), end = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6), live = S.loads.filter(l => l.status !== "Cancelled"), wk = live.filter(l => l.date >= iso(mon) && l.date <= iso(end));
  const g = wk.reduce((t, l) => t + +l.pay, 0), m = wk.reduce((t, l) => t + +l.mi, 0), due = live.filter(l => l.status === "Delivered").reduce((t, l) => t + +l.pay, 0), goal = +S.goal || 0, sh = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  $("gross").innerHTML = `<dl class="facts"><div><dt>${sh(mon)} to ${sh(end)}</dt><dd>${usd(g)}</dd></div><div><dt>Loads</dt><dd>${wk.length}</dd></div><div><dt>Per loaded mile</dt><dd>${m ? pm$(g / m) : "$0.00"}</dd></div><div><dt>Left to goal</dt><dd>${usd(Math.max(0, goal - g))}</dd></div><div><dt>Delivered, not paid</dt><dd>${usd(due)}</dd></div></dl><div class="meter" style="margin-top:12px"><i style="width:${goal ? Math.min(100, g / goal * 100) : 0}%"></i></div>`;
  $("mine").innerHTML = S.loads.map((l, i) => { const j = judge({ ...l, eq: "dry-van", dh: 0 }); return `<div class="item pad"><span><b>${esc(l.from)} to ${esc(l.to)}</b> ${l.no ? "#" + esc(l.no) : ""}<br><span class="dim small">${esc(l.date)}. ${usd(+l.pay)} at ${pm$(l.pay / l.mi)}/mi, ${num(+l.mi)} mi${l.driver ? ". " + esc(l.driver) : ""}${l.broker ? ". " + esc(l.broker) : ""}${j ? `. <span class="${j.cls}">${j.word}</span>` : ""}</span></span><select data-st="${i}" id="st${i}" aria-label="Status">${steps.map(s => `<option${s === l.status ? " selected" : ""}>${s}</option>`).join("")}</select><button data-del="${i}">Delete</button></div>`; }).join("") || `<p class="dim pad">No loads yet. Add one above, or book a lane from the board.</p>`;
}
on("loadform", "submit", e => { e.preventDefault(); const v = k => $("l-" + k).value.trim(), a = place(v("from")), b = place(v("to")); $("l-from").classList.toggle("bad", !a); $("l-to").classList.toggle("bad", !b);
  if (!a || !b) return toast("Use a city and state, like Ocala, FL");
  S.loads.unshift({ no: v("no"), driver: v("driver"), broker: v("broker"), from: a.name, to: b.name, date: v("date"), pay: +v("pay"), mi: +v("mi") || Math.max(1, miles(a, b)), status: "Booked" }); S.loads.sort((x, y) => x.date < y.date ? 1 : -1); save(); loads(); $("loadform").reset(); $("l-date").value = iso(new Date()); toast("Load added"); });
on("mine", "change", e => { const i = e.target.dataset.st; if (i) { S.loads[i].status = e.target.value; save(); loads(); $("st" + i).focus(); } });
let gone; const drop = (k, i, draw) => { gone = [k, i, S[k].splice(i, 1)[0], draw]; save(); draw(); toast("Deleted. Press Ctrl+Z to bring it back"); };
on("mine", "click", e => { const d = e.target.dataset.del; if (d) drop("loads", +d, loads); });
addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "z" && gone && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { const [k, i, x, draw] = gone; S[k].splice(i, 0, x); gone = null; save(); draw(); toast("Restored"); } });
on("goal", "input", () => { S.goal = $("goal").value; save(); loads(); });
on("copyloads", "click", () => copy(table([["Load", "Driver", "Broker", "Origin", "Destination", "Pickup", "Rate", "Miles", "Status"], ...S.loads.map(l => [l.no, l.driver, l.broker, l.from, l.to, l.date, l.pay, l.mi, l.status])]), "Copied. Paste into a sheet"));
on("backup", "click", () => { $("backuptext").value = JSON.stringify(S); copy(JSON.stringify(S), "Backup copied"); });
on("restore", "click", () => { try { const o = JSON.parse($("backuptext").value); if (!o || !Array.isArray(o.loads)) throw 0; adopt(o); save(); draw(); toast("Backup restored"); } catch (e) { toast("That is not a day board backup"); } });

/* ---------- brokers ---------- */
function brokers() {
  $("brokernames").innerHTML = S.brokers.map(b => `<option value="${esc(b.name)}">`).join("");
  $("book").innerHTML = S.brokers.map((b, i) => { const mine = S.loads.filter(l => l.broker.toLowerCase() === b.name.toLowerCase() && l.status !== "Cancelled"); return `<div class="item pad"><span><b>${esc(b.name)}</b> ${b.mc ? "MC " + esc(b.mc) : ""}<br><span class="dim small">${[b.who, b.days && `Pays in ${b.days} days`, mine.length && `${mine.length} loads, ${usd(mine.reduce((t, l) => t + +l.pay, 0))}`, b.note].filter(Boolean).map(esc).join(". ")}</span></span><b class="${{ Good: "go", Okay: "mid" }[b.rank] || "no"}">${esc(b.rank)}</b><button data-del="${i}">Delete</button></div>`; }).join("") || `<p class="dim pad">No brokers yet. Add the ones you talk to, with how fast they pay.</p>`;
}
on("brokerform", "submit", e => { e.preventDefault(); const b = {}; for (const k of ["name", "mc", "who", "days", "rank", "note"]) b[k] = $("b-" + k).value.trim(); if (!b.name) return; S.brokers.push(b); S.brokers.sort((x, y) => x.name.localeCompare(y.name)); save(); brokers(); $("brokerform").reset(); toast("Broker added"); });
on("book", "click", e => { const d = e.target.dataset.del; if (d) drop("brokers", +d, brokers); });
$("steps").innerHTML = ["Look up the MC number at FMCSA. The authority must be active.", "Call the phone number listed at FMCSA, not only the one in the email.", "Ask for weight, commodity, live or drop, and both appointment times.", "Check that the driver has the hours to make them.", "Agree on detention, layover and TONU before you say yes.", "Read the rate con. Every number must match the call.", "Send the driver only after the rate con is signed."].map(t => `<li>${t}</li>`).join("");

/* ---------- market ---------- */
$("regions").innerHTML = REGIONS.map(([n, v, w]) => `<div class="reg"><span>${esc(n)}</span><b style="width:${v / REGIONS[0][1] * 100}%"></b><strong>${pm$(v)}</strong><span class="${w < 0 ? "no" : "go"} small">${w < 0 ? "-" : "+"}$${Math.abs(w).toFixed(2)}</span></div>`).join("");
const day = (t, o = { month: "long", day: "numeric", year: "numeric" }) => new Date(t + "T12:00:00").toLocaleDateString("en-US", o);
const facts = { index: day(META.index + "-01", { month: "long", year: "numeric" }), week: day(META.dat.week), avg: pm$(META.dat.avg), checked: day(META.checked), diesel: "$" + META.diesel[0].toFixed(3), dweek: day(META.diesel[1]) };
document.querySelectorAll("[data-m]").forEach(e => e.textContent = facts[e.dataset.m]); $("datlink").href = META.dat.url;

$("termlist").innerHTML = [["RPM", "Rate per mile. Total rate divided by miles. Count the empty miles too."], ["DH-O and DH-D", "Deadhead at origin and at destination. Empty miles to the pickup, and from the drop to where you want to be."], ["Rate con", "Rate confirmation. The signed deal for one load. Match every number before the truck rolls."], ["BOL", "Bill of lading. The driver gets it at pickup. It lists the freight."], ["POD", "Proof of delivery. The signed paper that gets you paid."], ["Detention", "Pay for waiting at the dock, often after 2 free hours. Get it written on the rate con."], ["Layover", "Pay when the driver is held overnight because of the shipper or receiver."], ["TONU", "Truck ordered, not used. A fee when the load cancels after you sent the truck."], ["Lumper", "A paid unloading crew. Keep the receipt so the broker pays it back."], ["FCFS", "First come, first served. Arrive any time inside the window."], ["Drop and hook", "Leave one trailer and take another. Saves hours compared with a live load."], ["MC number", "The broker's or carrier's authority number. Look it up at FMCSA before you book."], ["Double brokering", "Someone resells your load without permission. A common way to not get paid."], ["HOS", "Hours of service. 11 driving hours a shift, then 10 off. 70 on-duty hours in 8 days."], ["Triangle", "A way home through a third city when the straight return pays badly."], ["FAK", "Freight of all kinds. Mixed goods at one rate."]].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("");

/* the map asks the board to open a search */
window.searchFor = (from, to) => { S.f = { ...blankF(), eq: S.f.eq, from, to }; fill(); rerun(); location.hash = "board"; };

/* ---------- views ---------- */
const views = ["board", "check", "planner", "loads", "brokers", "market", "terms"];
function route() {
  const h = location.hash.slice(1), v = views.includes(h) ? h : "board"; for (const x of views) $("v-" + x).hidden = x !== v;
  document.querySelectorAll("nav a").forEach(a => a.hash === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const a = document.querySelector("nav a[aria-current]"); a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 16; if (v === "brokers") brokers(); if (v === "market" && window.drawMap) drawMap(); scrollTo(0, 0);
}
addEventListener("hashchange", route);
addEventListener("claude:export", e => e.detail.setRows("#rows", lanes.map(l => ({ Origin: l.a.name, Destination: l.b.name, Miles: String(l.m), Rate: usd(l.v), "Per mile": pm$(l.pm), Market: l.mk }))));
function draw() { fill(); kfill(); tabs(); $("paste").value = S.paste; $("goal").value = S.goal; board(); check(); pasted(); log(); plan(); loads(); brokers(); }
function start(d) {
  let old = d && d.plan ? d : null;
  try { old = old || JSON.parse(localStorage.getItem(KEY)); if (!old) { const o = JSON.parse(localStorage.getItem("neon-day-board-1")); if (o) old = { log: o.log, plan: o.plan, example: o.example }; } } catch (e) {}
  if (old) adopt(old); $("l-date").value = iso(new Date()); draw(); route(); window.boardReady = true; dispatchEvent(new Event("board-ready"));
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(start); else setTimeout(() => start(hot && hot.data));
}
