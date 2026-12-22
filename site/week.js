/* Drivers: a week for each truck, with plan, commission and what the company keeps. Saved only in this browser. */
{
const SCALES = { a: [1, 1.5, 2], b: [1.5, 2, 2.5] }, PARTS = [["r", "Rate / Status"], ["p", "Driver pay"], ["n", "Load #"], ["m", "Miles"]], DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, plus = (s, n) => { const [y, m, d] = s.split("-"); return iso(new Date(+y, m - 1, +d + n)); };
const today = () => iso(new Date()), thisMon = () => { const d = new Date(); return plus(iso(d), -((d.getDay() + 6) % 7)); }, short = s => { const [y, m, d] = s.split("-"); return new Date(+y, m - 1, +d).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
let mon = thisMon();
const money = v => { const t = String(v ?? "").replace(/[$,\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; }, cut = n => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 });
const kind = v => { const t = String(v || "").trim().toLowerCase(); return !t ? "" : money(t) !== null ? "load" : /^(off|oos|home|out of service|vacation|repair|shop)/.test(t) ? "idle" : /^en ?-?route/.test(t) ? "road" : "other"; };
const T = () => { const t = S.team ||= {}; t.list = Array.isArray(t.list) ? t.list : []; t.weeks = t.weeks && typeof t.weeks === "object" ? t.weeks : {}; for (const [k, v] of [["solo", "13001"], ["pair", "16001"], ["low", ""], ["rpm", "3"], ["scale", "a"]]) t[k] ??= v; if (!SCALES[t.scale]) t.scale = "a"; return t; };
const cells = d => { const w = T().weeks[mon] ||= {}, c = w[d.id]; return w[d.id] = Array.from({ length: 7 }, (_, i) => ({ r: "", p: "", n: "", m: "", ...(c && c[i]) })); };
const add = (name, team) => { const d = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, team }; T().list.push(d); return d; };
function sums(d) {
  const t = T(), c = cells(d), g = c.reduce((s, x) => s + (money(x.r) || 0), 0), pay = c.reduce((s, x) => s + (money(x.p) || 0), 0), mi = c.reduce((s, x) => s + (money(x.m) || 0), 0), idle = c.filter(x => kind(x.r) === "idle").length, full = +(d.team ? t.pair : t.solo) || 0, plan = full * (7 - idle) / 7, act = plan ? g / plan : 0, [lo, mid, hi] = SCALES[t.scale];
  const pct = plan && g >= plan - .5 ? hi : +t.low && act * 100 < +t.low ? lo : mid; return { g, pay, mi, idle, full, plan, act, pct, hi, com: g * pct / 100, reach: g - plan, kept: g - pay, rpm: mi ? g / mi : 0, used: c.some(x => x.r), open: c.filter((x, i) => !x.r && plus(mon, i) >= today()).length };
}
const good = b => b ? "yes" : "nope";
function side(d) {
  const x = sums(d), t = T(); return [`<b>${cut(x.g)}</b><br><span class="dim">${cut(x.pay)}</span>`, x.rpm ? x.rpm.toFixed(2) : "", x.used ? cut(Math.round(x.reach)) : "", num(x.mi), x.used && x.plan ? Math.round(x.act * 100) + "%" : "", x.full && x.used ? Math.round(x.g / x.full * 100) + "%" : "", `<b>${cut(x.com)}</b><br><span class="dim">${x.pct}%</span>`, x.idle, cut(x.kept)]
    .map((h, i) => [h, i === 1 && x.rpm ? good(x.rpm >= +t.rpm) : i === 2 && x.used ? good(x.reach >= -.5) : i === 4 && x.used && x.plan ? good(x.act >= .9999) : i === 8 && x.kept < 0 ? "nope" : ""]);
}
function totals() {
  const t = T(), all = t.list.map(d => ({ d, ...sums(d) })), on = all.filter(x => x.used), s = k => on.reduce((a, x) => a + x[k], 0), g = s("g"), p = s("plan"), mi = s("mi");
  $("w-label").textContent = `${short(mon)} to ${short(plus(mon, 6))}${mon === thisMon() ? ", this week" : ""}`;
  $("w-total").innerHTML = [["Gross", cut(g)], ["Plan", cut(Math.round(p))], ["Done", p ? Math.round(g / p * 100) + "%" : "0%"], ["Per mile", mi ? pm$(g / mi) : "$0.00"], ["Drivers get", cut(s("pay"))], ["Company keeps", cut(s("kept"))], ["Your commission", cut(s("com"))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
  const need = on.filter(x => x.reach < -.5).sort((a, b) => b.reach - a.reach); $("w-need").hidden = !need.length;
  $("w-need").innerHTML = `<h2>Who needs another load</h2>${need.map(x => { const more = x.plan * x.hi / 100 - x.com; return `<div class="item"><span><b>${esc(x.d.name || "No name")}</b> is ${cut(Math.ceil(-x.reach))} short of the plan<br><span class="dim small">Reaching it raises your commission by ${cut(more)}, from ${x.pct}% to ${x.hi}%.${mon === thisMon() ? ` ${x.open ? `${x.open} open day${x.open > 1 ? "s" : ""} left` : "No open days left"} this week.` : ""}</span></span><b class="${x.act >= .9 ? "mid" : "no"}">${Math.round(x.act * 100)}%</b><span></span></div>`; }).join("")}`;
}
window.drawWeek = () => {
  const t = T(); for (const k of ["solo", "pair", "low", "rpm", "scale"]) $("w-" + k).value = t[k];
  $("w-grid").innerHTML = !t.list.length ? `<p class="pad dim">Add your first driver above, or copy rows from your Google Sheet, from the driver name to Sunday, and press Ctrl+V on this page.</p>` : `<div class="scroll"><table id="w-table"><thead><tr><th>Driver</th><th></th>${DAY.map((d, i) => `<th${plus(mon, i) === today() ? ` class="now"` : ""}>${d}<br><span class="dim">${short(plus(mon, i))}</span></th>`).join("")}${["Total", "RPM", "Plan reach", "Miles", "Actual", "Full week", "Commission", "Days off", "Saved"].map(x => `<th>${x}</th>`).join("")}</tr></thead>${t.list.map((d, i) => { const c = cells(d); return `<tbody data-i="${i}">${PARTS.map(([k, label], r) => `<tr>${r ? "" : `<th rowspan="4" class="who"><input data-name aria-label="Driver name" value="${esc(d.name)}"><label class="tick"><input type="checkbox" data-team${d.team ? " checked" : ""}>Team</label><button data-del>Remove</button></th>`}<td class="dim part">${label}</td>${c.map((x, j) => `<td class="${k === "r" ? kind(x.r) : ""}"><input data-c="${j}" data-k="${k}" aria-label="${esc(d.name || "Driver")}, ${DAY[j]}, ${label}" autocomplete="off"${k === "r" ? ` list="w-status"` : k === "n" ? "" : ` inputmode="decimal"`} value="${esc(x[k])}"></td>`).join("")}${r ? "" : side(d).map(([h, cl]) => `<td rowspan="4" class="sum ${cl}">${h}</td>`).join("")}</tr>`).join("")}</tbody>`; }).join("")}</table></div>`;
  totals();
};
const redo = body => { const d = T().list[body.dataset.i]; side(d).forEach(([h, cl], i) => { const c = body.querySelectorAll(".sum")[i]; c.innerHTML = h; c.className = "sum " + cl; }); totals(); };
$("w-grid").addEventListener("input", e => {
  const b = e.target.closest("tbody"), x = e.target; if (!b) return; const d = T().list[b.dataset.i];
  if ("name" in x.dataset) d.name = x.value; else if ("team" in x.dataset) d.team = x.checked; else { cells(d); T().weeks[mon][d.id][x.dataset.c][x.dataset.k] = x.value.trim(); if (x.dataset.k === "r") x.parentNode.className = kind(x.value); } save(); redo(b);
});
/* arrows and Enter move like in a sheet */
$("w-grid").addEventListener("keydown", e => { const x = e.target; if (!x.dataset.k || !["Enter", "ArrowDown", "ArrowUp"].includes(e.key) || (e.key !== "Enter" && x.dataset.k === "r" && !x.value)) return; const all = [...document.querySelectorAll(`#w-grid [data-c="${x.dataset.c}"]`)], n = all[all.indexOf(x) + (e.key === "ArrowUp" ? -1 : 1)]; e.preventDefault(); if (n) { n.focus(); n.select(); } });
$("w-grid").addEventListener("click", e => { const x = e.target; if (!("del" in x.dataset)) return; if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = "Tap again"; return setTimeout(() => { if (x.isConnected) { delete x.dataset.sure; x.textContent = "Remove"; } }, 3000); } const t = T(), [d] = t.list.splice(x.closest("tbody").dataset.i, 1); for (const w of Object.values(t.weeks)) delete w[d.id]; save(); drawWeek(); });
/* rows copied from a sheet: whole drivers, or a block that starts in the selected cell */
function whole(lines) {
  let got = 0; const t = T();
  lines.forEach((l, i) => { const k = l.findIndex(c => /^\s*rate\s*\/\s*status\s*$/i.test(c)); if (k < 0) return; const name = l.slice(0, k).map(c => c.trim()).filter(c => /[a-z]/i.test(c)).at(-1) || "", c = Array.from({ length: 7 }, (_, j) => Object.fromEntries(PARTS.map(([p], r) => [p, String((lines[i + r] || [])[k + 1 + j] || "").trim()]))); if (!name && !c.some(x => x.r)) return;
    let d = name && t.list.find(x => x.name.toLowerCase() === name.toLowerCase()); if (!d) d = add(name, /&| and /i.test(name)); cells(d); t.weeks[mon][d.id] = c; got++; }); return got;
}
addEventListener("paste", e => {
  if ($("v-team").hidden) return; const text = e.clipboardData.getData("text/plain").replace(/[\r\n]+$/, ""), lines = text.split(/\r?\n/).map(l => l.split("\t")), n = whole(lines);
  if (n) { e.preventDefault(); save(); drawWeek(); return toast(`${n} driver${n > 1 ? "s" : ""} pasted into ${short(mon)}`); }
  const x = e.target, b = x.closest && x.closest("tbody"); if (!b || !x.dataset.k || !/[\t\n]/.test(text)) return; e.preventDefault(); const t = T(), r0 = b.dataset.i * 4 + PARTS.findIndex(p => p[0] === x.dataset.k), c0 = +x.dataset.c;
  lines.forEach((l, i) => l.forEach((v, j) => { const r = r0 + i, d = t.list[r >> 2]; if (d && c0 + j < 7) { cells(d); t.weeks[mon][d.id][c0 + j][PARTS[r % 4][0]] = v.trim(); } })); save(); drawWeek(); toast("Pasted");
});
$("w-form").addEventListener("submit", e => { e.preventDefault(); const n = $("w-name").value.trim(); if (!n) return; add(n, $("w-team").checked || /&/.test(n)); e.target.reset(); save(); drawWeek(); });
for (const [id, n] of [["w-prev", -7], ["w-next", 7]]) $(id).addEventListener("click", () => { mon = plus(mon, n); drawWeek(); }); $("w-now").addEventListener("click", () => { mon = thisMon(); drawWeek(); });
$("w-rules").addEventListener("input", () => { for (const k of ["solo", "pair", "low", "rpm", "scale"]) T()[k] = $("w-" + k).value; save(); document.querySelectorAll("#w-grid tbody").forEach(redo); totals(); }); $("w-rules").addEventListener("submit", e => e.preventDefault());
$("w-load").addEventListener("click", () => { let n = 0; for (const l of S.loads) { if (l.status === "Cancelled" || !l.driver || l.date < mon || l.date > plus(mon, 6)) continue; const d = T().list.find(x => x.name.toLowerCase() === l.driver.toLowerCase()) || add(l.driver, false), i = Math.round((Date.parse(l.date) - Date.parse(mon)) / 864e5); cells(d); const c = T().weeks[mon][d.id][i]; if (c.r) continue; Object.assign(c, { r: String(l.pay), n: l.no || "", m: String(l.mi || "") }); n++; } save(); drawWeek(); toast(n ? `${n} load${n > 1 ? "s" : ""} added` : "No new loads with a driver name this week"); });
$("w-copy").addEventListener("click", () => copy(table([["Driver", "", ...DAY, "Total", "RPM", "Plan reach", "Miles", "Actual", "Full week", "Commission", "Days off", "Saved"], ...T().list.flatMap(d => { const x = sums(d), c = cells(d); return PARTS.map(([k, label], r) => [r ? "" : d.name, label.replace("Driver pay", "Driver Pay").replace("Miles", "Mile"), ...c.map(y => y[k]), ...(r ? [r === 1 ? x.pay : ""] : [x.g, x.rpm.toFixed(2), Math.round(x.reach), x.mi, Math.round(x.act * 100) + "%", x.full ? Math.round(x.g / x.full * 100) + "%" : "", x.com.toFixed(2), x.idle, x.kept])]); })]), "Copied. Paste into a sheet"));
if (window.boardReady) drawWeek(); else addEventListener("board-ready", () => drawWeek());
}
