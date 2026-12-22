{
const $ = id => document.getElementById(id);
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const num = n => Math.round(n).toLocaleString("en-US");
const pm$ = n => "$" + n.toFixed(2);
const codes = Object.keys(STATES);
const market = s => STATES[s][3] >= 8 ? "Strong" : STATES[s][3] <= -12 ? "Weak" : "Average";
const city = CITIES.map(([name, st, lat, lon]) => ({ name: `${name}, ${st}`, st, lat, lon }));
const byName = Object.fromEntries(city.map(c => [c.name, c]));

/* ---------- price model ---------- */
const rad = Math.PI / 180;
function miles(a, b) {
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return Math.round(MODEL.milesFactor * 2 * 3959 * Math.asin(Math.sqrt(h)));
}
function perMile(a, b, m) {
  const l = Math.log(Math.max(m, 25));
  const curve = MODEL.poly.reduce((t, c, i) => t + c * l ** i, 0);
  return Math.exp(MODEL.c0 + MODEL.c1 * (STATES[a.st][4] + STATES[b.st][5] + curve));
}
function lane(a, b, own) {
  const m = own || miles(a, b), pm = perMile(a, b, m), v = Math.round(m * pm / 10) * 10;
  return { a, b, m, v, pm: v / m, days: Math.max(1, Math.ceil(m / 550)), mk: market(b.st) };
}
const lanes = [];
for (const a of city) for (const b of city) if (a !== b) { const l = lane(a, b); if (l.m >= 40) lanes.push(l); }

/* ---------- saved state ---------- */
const fresh = () => ({
  f: { from: "GA", to: "", min: "250", max: "", mk: "", sort: "pm" },
  c: { from: "Phoenix, AZ", to: "Colorado Springs, CO", pay: "2600", dh: "40", mi: "850" },
  log: [], example: true,
  plan: [["Orlando, FL", "Atlanta, GA"], ["Atlanta, GA", "Chicago, IL"], ["Chicago, IL", "Newark, NJ"], ["Newark, NJ", "Charlotte, NC"]].map(([from, to]) => ({ from, to, pay: "" }))
});
let S = fresh(), page = 0, undo = [];
const KEY = "neon-day-board-1";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
function toast(t) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").classList.remove("on"), 2000); }

/* ---------- selects ---------- */
const cityOpts = codes.map(s => `<optgroup label="${STATES[s][0]}">` + city.filter(c => c.st === s).map(c => `<option>${c.name}</option>`).join("") + "</optgroup>").join("");
const placeOpts = codes.map(s => `<optgroup label="${STATES[s][0]}"><option value="${s}">All of ${STATES[s][0]}</option>` + city.filter(c => c.st === s).map(c => `<option>${c.name}</option>`).join("") + "</optgroup>").join("");
for (const id of ["f-from", "f-to"]) $(id).innerHTML = `<option value="">Anywhere</option>` + placeOpts;
for (const id of ["c-from", "c-to"]) $(id).innerHTML = cityOpts;

/* ---------- load board ---------- */
const hit = (c, q) => !q || c.st === q || c.name === q;
function found() {
  const f = S.f, lo = +f.min || 0, hi = +f.max || 1e9;
  const key = { pm: l => -l.pm, v: l => -l.v, day: l => -l.v / l.days, m: l => l.m }[f.sort] || (l => -l.pm);
  return lanes.filter(l => hit(l.a, f.from) && hit(l.b, f.to) && l.m >= lo && l.m <= hi && (!f.mk || l.mk === f.mk)).sort((x, y) => key(x) - key(y));
}
let shown = [];
function board() {
  const all = found(), size = 40, pages = Math.max(1, Math.ceil(all.length / size));
  page = Math.min(page, pages - 1); shown = all.slice(page * size, page * size + size);
  $("rows").innerHTML = `<div class="head"><span>Avg rate</span><span>Per mile</span><span>Trip</span><span>Origin</span><span>Destination</span><span>Usual range</span><span>Next market</span><span></span></div>` +
    (shown.map((l, i) => `<div class="row"><span class="rate">${usd(l.v)}</span><span class="pm">${pm$(l.pm)}/mi</span><span class="tr dim">${num(l.m)} mi</span><b class="o">${l.a.name}</b><b class="d">${l.b.name}</b><span class="rg dim">${usd(l.v * .8)} to ${usd(l.v * 1.2)}</span><span class="mk ${l.mk}">${l.mk}</span><span class="acts"><button data-check="${i}" aria-label="Check an offer on ${l.a.name} to ${l.b.name}">Check</button><button data-plan="${i}" aria-label="Add ${l.a.name} to ${l.b.name} to the week">Plan</button></span></div>`).join("") ||
      `<div class="row" style="display:block;padding:24px 16px">No lanes match. Lower the minimum miles or choose Anywhere for the destination.</div>`);
  $("count").textContent = all.length ? `${num(all.length)} lanes, page ${page + 1} of ${num(pages)}` : "0 lanes";
  $("prev").disabled = page === 0; $("next").disabled = page >= pages - 1;
}
const fields = { from: "f-from", to: "f-to", min: "f-min", max: "f-max", mk: "f-mk", sort: "f-sort" };
const fill = () => { for (const k in fields) $(fields[k]).value = S.f[k]; for (const k of ["from", "to", "pay", "dh", "mi"]) $("c-" + k).value = S.c[k]; };
$("search").addEventListener("input", () => { for (const k in fields) S.f[k] = $(fields[k]).value; page = 0; save(); board(); });
$("search").addEventListener("submit", e => e.preventDefault());
$("swap").onclick = () => { [S.f.from, S.f.to] = [S.f.to, S.f.from]; page = 0; fill(); save(); board(); };
$("reset").onclick = () => { S.f = { from: "", to: "", min: "", max: "", mk: "", sort: "pm" }; page = 0; fill(); save(); board(); };
$("prev").onclick = () => { page--; board(); $("v-board").scrollIntoView(); };
$("next").onclick = () => { page++; board(); $("v-board").scrollIntoView(); };
$("rows").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.check) { const l = shown[b.dataset.check]; S.c = { from: l.a.name, to: l.b.name, pay: "", dh: "0", mi: "" }; fill(); save(); check(); location.hash = "check"; }
  else { const l = shown[b.dataset.plan]; keep(); if (S.example) S.plan = []; S.example = false; S.plan.push({ from: l.a.name, to: l.b.name, pay: "" }); save(); plan(); toast("Added to the week planner"); }
});

/* ---------- offer check ---------- */
function judge(c) {
  const a = byName[c.from], b = byName[c.to]; if (!a || !b || a === b) return null;
  const l = lane(a, b, +c.mi || 0), pay = +c.pay || 0, real = pay / (l.m + (+c.dh || 0)), diff = real / l.pm - 1;
  return { ...l, pay, real, diff, word: diff >= .05 ? "Good price" : diff >= -.1 ? "Negotiate" : "Too low", cls: diff >= .05 ? "go" : diff >= -.1 ? "mid" : "no" };
}
function check() {
  const j = judge(S.c), r = $("result");
  if (!j) { r.innerHTML = "<p>Choose two different cities to see the market rate.</p>"; return; }
  const at = v => Math.max(3, Math.min(97, 50 + (v / j.v - 1) * 125));
  const eff = j.real * j.m;
  r.innerHTML = (j.pay ? `<div class="verdict ${j.cls}">${j.word}</div><p style="margin-top:8px">${usd(j.pay)} is ${pm$(j.real)} a mile with deadhead, ${Math.abs(j.diff * 100).toFixed(0)}% ${j.diff >= 0 ? "above" : "below"} the estimated market.</p>` : `<h2>Market is about ${usd(j.v)}</h2><p style="margin-top:8px">Enter the broker's offer to get a verdict.</p>`) +
    `<div class="gauge"><span class="dn" style="left:25%">${usd(j.v * .8)}</span><span class="dn" style="left:50%">${usd(j.v)}</span><span class="dn" style="left:75%">${usd(j.v * 1.2)}</span>${j.pay ? `<i style="left:${at(eff)}%"></i><span class="up" style="left:${Math.max(14, Math.min(86, at(eff)))}%">This offer</span>` : ""}</div>
    <dl><div><dt>Market per mile</dt><dd>${pm$(j.pm)}</dd></div><div><dt>Trip</dt><dd>${num(j.m)} mi</dd></div><div><dt>Ask first for</dt><dd>${usd(Math.round(j.v * 1.1 / 10) * 10)}</dd></div><div><dt>Next market</dt><dd class="${j.mk}">${j.mk}</dd></div></dl>
    <p class="dim small" style="margin-top:14px">The verdict covers price only. Check the appointment times and the driver's hours yourself.</p>`;
}
$("offer").addEventListener("input", () => { for (const k of ["from", "to", "pay", "dh", "mi"]) S.c[k] = $("c-" + k).value; save(); check(); });
$("offer").addEventListener("submit", e => {
  e.preventDefault(); const j = judge(S.c);
  if (!j || !j.pay) { toast("Enter two cities and the offer first"); $("c-pay").focus(); return; }
  S.log.unshift({ ...S.c, at: Date.now() }); S.log = S.log.slice(0, 200); save(); log(); toast("Saved to the log");
});
function log() {
  $("log").innerHTML = S.log.map((c, i) => { const j = judge(c); if (!j) return ""; const d = new Date(c.at);
    return `<div class="item"><span><b>${j.a.name} to ${j.b.name}</b><br><span class="dim small">${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. ${usd(j.pay)} at ${pm$(j.real)}/mi, market ${usd(j.v)}</span></span><b class="${j.cls}">${j.word}</b><button data-del="${i}" aria-label="Delete ${j.a.name} to ${j.b.name}">Delete</button></div>`; }).join("") || `<p class="dim">Nothing saved yet. Check an offer above and save it here.</p>`;
}
$("log").addEventListener("click", e => { const b = e.target.closest("[data-del]"); if (b) { S.log.splice(+b.dataset.del, 1); save(); log(); } });
$("clearlog").onclick = e => { const b = e.target; if (!S.log.length) return; if (b.dataset.sure) { S.log = []; save(); log(); delete b.dataset.sure; b.textContent = "Clear log"; } else { b.dataset.sure = 1; b.textContent = "Tap again to clear"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Clear log"; }, 3000); } };

/* ---------- week planner ---------- */
const keep = () => { undo.push(JSON.stringify([S.plan, S.example])); undo = undo.slice(-30); };
function sums() {
  let load = 0, dead = 0, gross = 0, hours = 0;
  const gaps = S.plan.map((g, i) => {
    const a = byName[g.from], b = byName[g.to], l = a !== b ? lane(a, b) : { m: 0, v: 0 };
    const gap = i && S.plan[i - 1].to !== g.from ? miles(byName[S.plan[i - 1].to], a) : 0;
    load += l.m; dead += gap; gross += g.pay === "" ? l.v : +g.pay || 0; hours += (l.m + gap) / 55 + 2; return gap;
  });
  return { load, dead, gross, hours, gaps };
}
function totals() {
  const t = sums(), all = t.load + t.dead, over = t.hours > 70, tight = t.hours > 60;
  $("total").innerHTML = `<dl><div><dt>Week gross</dt><dd class="rate" style="font-size:42px">${usd(t.gross)}</dd></div><div><dt>Per mile, all miles</dt><dd style="font-size:42px">${all ? pm$(t.gross / all) : "$0.00"}</dd></div><div><dt>Loaded</dt><dd>${num(t.load)} mi</dd></div><div><dt>Deadhead</dt><dd>${num(t.dead)} mi</dd></div></dl>
   <p style="margin:18px 0 6px"><b class="${over ? "no" : tight ? "mid" : "go"}">${num(t.hours)} of 70 on-duty hours.</b> ${over ? "Too much for one solo driver. Remove a leg or move it to next week." : tight ? "Legal on paper, but one delay breaks it." : "Fits a solo driver."}</p>
   <div class="hours"><i style="width:${Math.min(100, t.hours / 70 * 100)}%;${over ? "background:var(--red)" : ""}"></i></div>
   <p class="dim small" style="margin-top:10px">Assumes 55 mph and 2 hours on duty per load. The legal limit is 70 hours in 8 days and 11 driving hours a shift.</p>`;
  return t;
}
function ideas() {
  const last = S.plan.at(-1), from = last ? last.to : "Orlando, FL", left = 70 - sums().hours - 2;
  $("nexth").textContent = `Strong next moves from ${from}`;
  const mean = codes.reduce((t, s) => t + STATES[s][1], 0) / codes.length, seen = {};
  const best = lanes.filter(l => l.a.name === from && l.m >= 250 && l.m / 55 <= left).map(l => ({ ...l, score: l.pm + .5 * (STATES[l.b.st][1] - mean) })).sort((x, y) => y.score - x.score).filter(l => !seen[l.b.st] && (seen[l.b.st] = 1)).slice(0, 5);
  $("ideas").innerHTML = best.map(l => `<div class="item"><span><b>${l.b.name}</b><br><span class="dim small">${num(l.m)} mi at ${pm$(l.pm)}/mi, <span class="${l.mk}">${l.mk.toLowerCase()}</span> market next</span></span><span class="rate">${usd(l.v)}</span><button data-to="${l.b.name}" aria-label="Add ${from} to ${l.b.name}">Add</button></div>`).join("") || `<p class="dim">No hours left this week for another load over 250 miles.</p>`;
}
function plan() {
  $("planhint").textContent = S.example ? "Example week. Change any leg, or clear it and build your own." : "Leave the rate empty to use the market estimate.";
  const t = totals();
  $("legs").innerHTML = S.plan.map((g, i) => { const l = lane(byName[g.from], byName[g.to]); const same = g.from === g.to;
    return `<div class="leg"><label for="l${i}-from">From<select id="l${i}-from" data-i="${i}" data-k="from">${cityOpts}</select></label><label for="l${i}-to">To<select id="l${i}-to" data-i="${i}" data-k="to">${cityOpts}</select></label><label for="l${i}-pay">Rate, $<input id="l${i}-pay" data-i="${i}" data-k="pay" type="number" min="0" inputmode="decimal" placeholder="${same ? 0 : l.v}"></label><output>${same ? 0 : num(l.m)} mi</output><output data-pm="${i}">${same ? "" : pm$((g.pay === "" ? l.v : +g.pay) / l.m) + "/mi"}</output><button data-rm="${i}" aria-label="Remove leg ${i + 1}">Remove</button></div>${t.gaps[i + 1] ? `<div class="gap">${num(t.gaps[i + 1])} empty miles to ${S.plan[i + 1].from}</div>` : ""}`; }).join("") || `<p class="dim" style="padding:14px 0">No legs yet. Add one here, or press Plan on the load board.</p>`;
  S.plan.forEach((g, i) => { $(`l${i}-from`).value = g.from; $(`l${i}-to`).value = g.to; $(`l${i}-pay`).value = g.pay; });
  $("undo").disabled = !undo.length; ideas();
}
$("legs").addEventListener("focusin", e => { if (e.target.dataset.k === "pay") keep(); });
$("legs").addEventListener("input", e => {
  const { i, k } = e.target.dataset; if (k !== "pay") return;
  const g = S.plan[i]; g.pay = e.target.value; S.example = false; save(); totals(); $("undo").disabled = false;
  const l = lane(byName[g.from], byName[g.to]); document.querySelector(`[data-pm="${i}"]`).textContent = g.from === g.to ? "" : pm$((g.pay === "" ? l.v : +g.pay) / l.m) + "/mi";
});
$("legs").addEventListener("change", e => { const { i, k } = e.target.dataset; if (!k || k === "pay") return; keep(); S.plan[i][k] = e.target.value; S.example = false; save(); plan(); $(`l${i}-${k}`).focus(); });
$("legs").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { keep(); S.plan.splice(+b.dataset.rm, 1); S.example = false; save(); plan(); } });
const add = to => { const last = S.plan.at(-1), from = last ? last.to : "Orlando, FL"; keep(); S.plan.push({ from, to: to || (from === "Atlanta, GA" ? "Dallas, TX" : "Atlanta, GA"), pay: "" }); S.example = false; save(); plan(); };
$("addleg").onclick = () => add();
$("ideas").addEventListener("click", e => { const b = e.target.closest("[data-to]"); if (b) add(b.dataset.to); });
$("undo").onclick = () => { if (undo.length) { [S.plan, S.example] = JSON.parse(undo.pop()); save(); plan(); } };
$("clearplan").onclick = () => { keep(); S.plan = []; S.example = false; save(); plan(); };

/* ---------- market map ---------- */
const TILES = ["..........ME", ".........VT NH", "WA ID MT ND MN IL WI MI NY RI MA", "OR NV WY SD IA IN OH PA NJ CT", "CA UT CO NE MO KY WV VA MD DE", ".AZ NM KS AR TN NC SC", "...OK LA MS AL GA", "...TX....FL"];
const pos = []; TILES.forEach((r, y) => { let x = 0; for (const t of r.match(/\.|[A-Z]{2}/g)) { if (t !== ".") pos.push([t, x, y]); x++; } });
function map() {
  const k = +$("m-dir").value, v = codes.map(s => STATES[s][k]), lo = Math.min(...v), hi = Math.max(...v);
  $("map").innerHTML = pos.map(([s, x, y]) => { const n = STATES[s][k], p = (n - lo) / (hi - lo);
    return `<button data-s="${s}" style="grid-area:${y + 1}/${x + 1};background:color-mix(in oklch,#3df0ff ${Math.round(p * 100)}%,#5c0f34);color:${p > .5 ? "#04070c" : "#fff"}" aria-label="${STATES[s][0]}, ${pm$(n)} a mile">${s}<small>${n.toFixed(2)}</small></button>`; }).join("");
}
$("m-dir").onchange = map;
$("map").addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (!b) return; const out = $("m-dir").value === "1"; S.f = { ...S.f, from: out ? b.dataset.s : "", to: out ? "" : b.dataset.s }; page = 0; fill(); save(); board(); location.hash = "board"; });
$("regions").innerHTML = REGIONS.map(([n, v, w]) => `<div class="reg"><span>${n}</span><b style="width:${v / REGIONS[0][1] * 100}%"></b><strong>${pm$(v)}</strong><span class="${w < 0 ? "no" : "go"} small">${w < 0 ? "-" : "+"}$${Math.abs(w).toFixed(2)}</span></div>`).join("");

const day = (iso, o = { month: "long", day: "numeric", year: "numeric" }) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", o);
const facts = { index: day(META.index + "-01", { month: "long", year: "numeric" }), week: day(META.dat.week), avg: pm$(META.dat.avg), checked: day(META.checked), diesel: "$" + META.diesel[0].toFixed(3), dweek: day(META.diesel[1]) };
document.querySelectorAll("[data-m]").forEach(e => e.textContent = facts[e.dataset.m]);
$("datlink").href = META.dat.url;

/* ---------- terms ---------- */
$("termlist").innerHTML = [
  ["RPM", "Rate per mile. Total rate divided by miles. Count the empty miles too."],
  ["Deadhead (DH)", "Empty miles to the next pickup. Nobody pays for them unless you negotiate it."],
  ["Rate con", "Rate confirmation. The signed deal for one load. Match every number before the truck rolls."],
  ["BOL", "Bill of lading. The driver gets it at pickup. It lists the freight."],
  ["POD", "Proof of delivery. The signed paper that gets you paid."],
  ["Detention", "Pay for waiting at the dock, often after 2 free hours. Get it written on the rate con."],
  ["Layover", "Pay when the driver is held overnight because of the shipper or receiver."],
  ["TONU", "Truck ordered, not used. A fee when the load cancels after you sent the truck."],
  ["Lumper", "A paid unloading crew. Keep the receipt so the broker pays it back."],
  ["FCFS", "First come, first served. Arrive any time inside the window."],
  ["Drop and hook", "Leave one trailer and take another. Saves hours compared with a live load."],
  ["MC number", "The broker's or carrier's authority number. Look it up at FMCSA before you book."],
  ["Double brokering", "Someone resells your load without permission. A common way to not get paid."],
  ["HOS", "Hours of service. 11 driving hours a shift, then 10 off. 70 on-duty hours in 8 days."],
  ["Backhaul", "The trip back out of a weak market. Usually cheaper, so price the trip in higher."]
].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join("");

/* ---------- views ---------- */
const views = ["board", "check", "planner", "market", "terms"];
function route() {
  const v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : "board";
  for (const x of views) $("v-" + x).hidden = x !== v;
  document.querySelectorAll("nav a").forEach(a => a.hash === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const on = document.querySelector("nav a[aria-current]"); on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 16;
  scrollTo(0, 0);
}
addEventListener("hashchange", route);
addEventListener("claude:export", e => e.detail.setRows("#rows", lanes.map(l => ({ Origin: l.a.name, Destination: l.b.name, Miles: String(l.m), "Avg rate": usd(l.v), "Per mile": pm$(l.pm), "Next market": l.mk }))));

function start(d) {
  let old = d && d.plan ? d : null;
  try { old = old || JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (old) { const n = fresh(); S = { ...n, ...old, f: { ...n.f, ...old.f }, c: { ...n.c, ...old.c } }; S.plan = S.plan.filter(g => byName[g.from] && byName[g.to]); }
  fill(); board(); check(); log(); plan(); map(); route();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
