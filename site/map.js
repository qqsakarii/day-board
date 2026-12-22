// USA map: state shapes, colors by rate, best lanes and the user's own routes.
{
const svg = $("usa"), OUT = { NH: [985, 118], MA: [985, 148], RI: [985, 178], CT: [985, 208], NJ: [985, 238], DE: [985, 268], MD: [985, 298], VT: [846, 84] };
const NUDGE = { FL: [18, 4], LA: [-12, 0], MI: [18, 34], ID: [0, 24], CA: [-6, 0], WV: [-5, 6], KY: [8, 2], VA: [10, 6], MN: [-6, 0], NY: [4, 0], TN: [0, 1] };
/* same projection the state shapes were made with */
const r = Math.PI / 180, s0 = Math.sin(29.5 * r), n = (s0 + Math.sin(45.5 * r)) / 2, C = 1 + s0 * (2 * n - s0), R0 = Math.sqrt(C) / n;
const raw = (x, y) => { const q = Math.sqrt(C - 2 * n * Math.sin(y)) / n; return [q * Math.sin(x * n), R0 - q * Math.cos(x * n)]; }, mid = raw(-.6 * r, 38.7 * r);
const xy = c => { const q = raw((c.lon + 96) * r, c.lat * r); return [487.5 + 1300 * (q[0] - mid[0]), 305 - 1300 * (q[1] - mid[1])]; };
let pick = "GA";
const kind = () => +$("m-dir").value;
/* best paying lane into each other state */
function best(s, into) {
  const seen = {}, eq = META.equip[S.f.eq], key = l => into ? l.a.st : l.b.st;
  return lanes.filter(l => (into ? l.b.st : l.a.st) === s && l.m >= 250 && key(l) !== s).sort((x, y) => y.pm - x.pm).filter(l => !seen[key(l)] && (seen[key(l)] = 1)).slice(0, 5).map(l => ({ ...l, v: Math.round(l.v * eq / 10) * 10, pm: l.pm * eq }));
}
function arc(a, b) { const [x, y] = xy(a), [u, v] = xy(b), d = Math.hypot(u - x, v - y); return `M${x.toFixed(1)},${y.toFixed(1)}Q${((x + u) / 2).toFixed(1)},${((y + v) / 2 - d * .18).toFixed(1)} ${u.toFixed(1)},${v.toFixed(1)}`; }
const line = (a, b, c) => `<path class="ln" d="${arc(a, b)}"/><path class="ln2 ${c}" d="${arc(a, b)}"/>`;
const dot = c => { const [x, y] = xy(c); return `<circle class="city" data-c="${c.name}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"><title>${c.name}. Tap to search loads from here</title></circle>`; };
const tag = c => { const [x, y] = xy(c); return `<text class="tag" x="${x.toFixed(1)}" y="${(y - 9).toFixed(1)}">${c.name.split(",")[0]}</text>`; };
/* city names that would sit on top of each other are left out */
function names(list) { const used = []; return list.filter(c => { const [x, y] = xy(c), w = c.name.length * 3.4; if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 17)) return false; used.push([x, y, w]); return true; }).map(tag).join(""); }
function mine() {
  const legs = S.example ? [] : S.plan.map(g => [place(g.from), place(g.to)]), live = S.loads.filter(l => l.status === "Booked" || l.status === "Picked up").map(l => [place(l.from), place(l.to)]);
  return [...legs, ...live].filter(([a, b]) => a && b && a !== b);
}
window.drawMap = () => {
  const k = kind(), into = k === 2, v = codes.map(s => STATES[s][k]), lo = Math.min(...v), hi = Math.max(...v), eq = k === 3 ? 1 : META.equip[S.f.eq];
  const fill = s => { if (k === 3) return { Strong: "rgba(63,184,115,.72)", Average: "rgba(224,176,74,.5)", Weak: "rgba(217,83,92,.62)" }[market(s)]; return `rgba(255,255,255,${(.05 + .85 * (STATES[s][k] - lo) / (hi - lo)).toFixed(2)})`; };
  const dark = s => k !== 3 && (STATES[s][k] - lo) / (hi - lo) > .42, val = s => k === 3 ? market(s) : pm$(STATES[s][k] * eq);
  const top = best(pick, into), own = $("m-mine").checked ? mine() : [], ends = [...new Set([...top, ...own.map(([a, b]) => ({ a, b }))].flatMap(l => [l.a, l.b]))];
  svg.innerHTML = Object.keys(SHAPES).filter(s => s !== pick).concat(pick).map(s => STATES[s] ? `<path class="st${s === pick ? " on" : ""}" data-s="${s}" d="${SHAPES[s]}" fill="${fill(s)}"><title>${STATES[s][0]}, ${val(s)}</title></path>` : `<path d="${SHAPES[s]}" fill="rgba(255,255,255,.3)"/>`).join("") +
    codes.map(s => { const o = OUT[s], [cx, cy] = CENTER[s]; if (o) { const up = s === "VT"; return `<line class="lead" x1="${cx}" y1="${cy}" x2="${up ? o[0] + 12 : o[0] - 4}" y2="${up ? o[1] + 4 : o[1] - 4}"/><text class="out" data-s="${s}" x="${o[0]}" y="${o[1]}">${s}${k === 3 ? "" : ` <tspan class="n">${(STATES[s][k] * eq).toFixed(2)}</tspan>`}</text>`; }
      const [dx, dy] = NUDGE[s] || [0, 0]; return `<text x="${cx + dx}" y="${cy + dy + (k === 3 ? 5 : 0)}" fill="${dark(s) ? "#0c0d0f" : "#fff"}">${s}${k === 3 ? "" : `<tspan class="n" x="${cx + dx}" dy="13">${(STATES[s][k] * eq).toFixed(2)}</tspan>`}</text>`; }).join("") +
    own.map(([a, b]) => line(a, b, "mine")).join("") + top.map(l => line(l.a, l.b, "best")).join("") + ends.map(dot).join("") + names(ends);
  $("m-state").value = pick; const st = STATES[pick], e = META.equip[S.f.eq], mk = market(pick);
  $("mapnote").textContent = `Average ${EQ[S.f.eq].toLowerCase()} $/mile with fuel on a 750-mile haul. Tap a state. ${k === 3 ? "Green pays well for the next load, red pays badly." : "Brighter pays more."}`;
  $("mapinfo").innerHTML = `<h2>${st[0]}</h2><dl class="kv"><dt>Leaving</dt><dd>${pm$(st[1] * e)}/mi</dd><dt>Going in</dt><dd>${pm$(st[2] * e)}/mi</dd><dt>Next load market</dt><dd class="${mk}">${mk}</dd></dl>
   <h3 style="margin-bottom:0">Best paying lanes ${into ? "in" : "out"}, 250+ miles</h3><div>${top.map((l, i) => `<div class="item"><span><b>${l.a.name} to ${l.b.name}</b><br><span class="dim small">${num(l.m)} mi at ${pm$(l.pm)}/mi, <span class="${l.mk}">${l.mk.toLowerCase()}</span> market next</span></span><b>${usd(l.v)}</b><button data-go="${i}">Open</button></div>`).join("")}</div>
   <div class="bar"><button data-all="out" class="main">All loads out</button><button data-all="in">All loads in</button></div>${$("m-mine").checked && !own.length ? `<p class="dim small">Your week plan and booked loads will show here as yellow lines.</p>` : ""}`;
  $("mapinfo").querySelectorAll("[data-go]").forEach((b, i) => b.onclick = () => searchFor(top[i].a.name, top[i].b.name));
};
$("m-state").innerHTML = codes.slice().sort((a, b) => STATES[a][0].localeCompare(STATES[b][0])).map(s => `<option value="${s}">${STATES[s][0]}</option>`).join("");
$("m-dir").onchange = $("m-mine").onchange = drawMap;
$("m-state").onchange = e => { pick = e.target.value; drawMap(); };
svg.onclick = e => { const t = e.target.closest("[data-s],[data-c]"); if (!t) return; if (t.dataset.c) return searchFor(t.dataset.c, ""); pick = t.dataset.s; drawMap(); };
$("mapinfo").addEventListener("click", e => { const d = e.target.dataset.all; if (d) searchFor(d === "out" ? pick : "", d === "out" ? "" : pick); });
drawMap();
}
