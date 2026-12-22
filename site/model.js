// Places, prices and saved data shared by every part of the page.
const $ = id => document.getElementById(id);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const usd = n => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
const num = n => Math.round(n).toLocaleString("en-US");
const pm$ = n => (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2);
const codes = Object.keys(STATES);
/* Thin: few loads to pick from, whatever the rate. States without a DAT figure are never called strong or weak */
const market = s => STATES[s][6] === 2 ? "Thin" : STATES[s][6] ? "Average" : STATES[s][3] >= 6 ? "Strong" : STATES[s][3] <= -6 ? "Weak" : "Average";
const EQ = { "dry-van": "Van", reefer: "Reefer", flatbed: "Flatbed", "step-deck": "Step deck", "power-only": "Power only", hotshot: "Hotshot", "box-truck": "Box truck" };

const city = CITIES.map(([n, st, lat, lon]) => ({ name: `${n}, ${st}`, st, lat, lon }));
const norm = t => t.toLowerCase().replace(/\bst\.? /g, "saint ").replace(/\bmt\.? /g, "mount ").replace(/\bft\.? /g, "fort ").replace(/[^a-z, ]/g, "").replace(/\s+/g, " ").replace(/ ?, ?/g, ", ").trim();
const known = new Map(), allPlaces = [];
for (const st in PLACES) for (const p of PLACES[st].split(";")) { const [n, lat, lon] = p.split("|"); known.set(norm(`${n}, ${st}`), { name: `${n}, ${st}`, st, lat: +lat, lon: +lon }); }
for (const c of city) known.set(norm(c.name), c);
for (const c of known.values()) allPlaces.push(c);
const stateOf = t => { t = t.trim(); const u = t.toUpperCase(); return STATES[u] ? u : codes.find(s => STATES[s][0].toLowerCase() === t.toLowerCase()); };
const place = t => {
  if (!t) return null;
  const m = t.match(/^(.*),\s*([A-Za-z ]+?)\s*$/); if (!m) return null;
  const st = stateOf(m[2]); return st ? known.get(norm(`${m[1]}, ${st}`)) || null : null;
};
/* forgiving version for quick checks: "Dallas TX", "Dallas", or a whole state (its middle) */
function spot(t) {
  t = (t || "").trim().replace(/[.,]+$/, ""); if (!t) return null; const p = place(t); if (p) return p;
  let m = t.match(/^(.+?)[\s,]+([A-Za-z]{2})$/), c = m && place(`${m[1]}, ${m[2]}`); if (c) return c;
  for (const s of codes) { const n = STATES[s][0].toLowerCase(); if (t.toLowerCase().endsWith(" " + n) && (c = place(t.slice(0, -n.length).replace(/[\s,]+$/, "") + ", " + s))) return c; }
  const s = stateOf(t); if (s) { const l = city.filter(x => x.st === s), avg = k => l.reduce((a, x) => a + x[k], 0) / l.length; return { name: STATES[s][0], st: s, lat: avg("lat"), lon: avg("lon"), whole: true }; }
  const q = norm(t), is = x => norm(x.name).split(",")[0] === q; return city.find(is) || allPlaces.find(is) || null;
}
/* text in a search box: "" is anywhere, "GA, FL" is states, otherwise one city */
function where(t) {
  t = (t || "").trim(); if (!t) return { any: true };
  const c = place(t); if (c) return { city: c };
  const s = t.split(/[,;]/).map(x => x.trim()).filter(Boolean).map(stateOf);
  if (s.length && s.every(Boolean)) return { states: s };
  const hit = spot(t); return hit && !hit.whole ? { city: hit } : { bad: true };
}

const rad = Math.PI / 180;
function miles(a, b) {
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return Math.round(MODEL.milesFactor * 2 * 3959 * Math.asin(Math.sqrt(h)));
}
function perMile(a, b, m) {
  const l = Math.log(Math.max(m, 25));
  return Math.exp(MODEL.c0 + STATES[a.st][4] + MODEL.c1 * (STATES[b.st][5] + MODEL.poly.reduce((t, c, i) => t + c * l ** i, 0)));
}
function lane(a, b, own, eq = "dry-van") {
  const m = Math.max(1, own || miles(a, b)), v = Math.round(m * perMile(a, b, m) * META.equip[eq] / 10) * 10;
  return { a, b, m, v, pm: v / m, days: Math.max(1, Math.ceil(m / 550)), mk: market(b.st) };
}
const lanes = [];
for (const a of city) for (const b of city) if (a !== b) { const l = lane(a, b); if (l.m >= 40) lanes.push(l); }

/* saved data */
const KEY = "day-board-2";
const blankF = () => ({ from: "", dho: "150", to: "", dhd: "150", eq: "dry-van", min: "", max: "", rate: "", rpm: "", days: "", mk: "", fav: false });
const fresh = () => ({
  f: { ...blankF(), from: "Orlando, FL", min: "250" }, sort: ["pm", -1],
  searches: [{ name: "Out of Florida", f: { ...blankF(), from: "FL", min: "250" } }, { name: "Atlanta to Midwest", f: { ...blankF(), from: "Atlanta, GA", to: "IL, IN, OH, MI" } }],
  cost: { mpg: "6.5", fuel: "", driver: "0.70", other: "0.55" },
  c: { from: "Phoenix, AZ", to: "Denver, CO", eq: "dry-van", pay: "2600", dh: "40", mi: "", broker: "" },
  paste: "Example\nBaton Rouge, LA to Greenville, SC $2,400\nColumbus, OH to Albany, NY $1,500\nJoliet, IL to Houston, TX $3,600",
  log: [], dat: [], dv: { truck: "", end: "", dest: "", co: "", rate: "", lbs: "", dh: "", age: "", good: false, sort: ["score", -1] }, loads: [], brokers: [], fav: {}, notes: {}, goal: "12000", vol: 40, song: "s0", tubes: [], size: 1, spot: null, solid: 50, still: false, hi: 0, best: 0, example: true,
  plan: [["Orlando, FL", "Atlanta, GA"], ["Atlanta, GA", "Chicago, IL"], ["Chicago, IL", "Newark, NJ"], ["Newark, NJ", "Charlotte, NC"]].map(([from, to]) => ({ from, to, pay: "" }))
});
let S = fresh();
const adopt = old => {
  const n = fresh(), ok = (v, d) => Array.isArray(d) ? (Array.isArray(v) ? v : d) : v && typeof v === "object" ? v : d;
  S = { ...n, ...old, f: { ...n.f, ...ok(old.f, {}) }, c: { ...n.c, ...ok(old.c, {}) }, cost: { ...n.cost, ...ok(old.cost, {}) }, dv: { ...n.dv, ...ok(old.dv, {}) } };
  if (!Array.isArray(S.dv.sort)) S.dv.sort = n.dv.sort;
  for (const k of ["searches", "log", "loads", "brokers", "plan", "sort", "tubes", "dat"]) S[k] = ok(S[k], n[k]);
  for (const k of ["fav", "notes"]) S[k] = ok(S[k], {});
  S.plan = S.plan.filter(g => place(g.from) && place(g.to));
  if (!EQ[S.f.eq]) S.f.eq = "dry-van"; if (!EQ[S.c.eq]) S.c.eq = "dry-van";
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
function toast(t) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").classList.remove("on"), 2400); }
const copy = (text, done) => { const no = () => toast("The browser blocked copying"); try { navigator.clipboard.writeText(text).then(() => toast(done), no); } catch (e) { no(); } };
const table = rows => rows.map(r => r.map(x => String(x ?? "").replace(/[\t\n]/g, " ")).join("\t")).join("\n");
const maps = (a, b) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a)}&destination=${encodeURIComponent(b)}`;
const verdict = d => d >= .05 ? ["Good load", "go"] : d >= -.1 ? ["Average load", "mid"] : ["Bad load", "no"];
