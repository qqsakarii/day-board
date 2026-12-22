// Reads loads the user copied from a load board: pasted text, or a screenshot read inside the browser.
const DatRead = (() => {
  const squash = t => t.toLowerCase().replace(/[^a-z]/g, "").replace(/^ft(?=[a-z]{4})/, "fort").replace(/^st(?=[a-z]{4})/, "saint").replace(/^mt(?=[a-z]{4})/, "mount");
  function far(a, b) { if (Math.abs(a.length - b.length) > 3) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
  const byState = {}, tidy = t => t.replace(/[^A-Za-z.' -]/g, " ").replace(/\s+/g, " ").trim();
  /* nearest known city in that state. Unknown towns keep their own name and use the state's middle */
  function town(name, st) {
    st = st.toUpperCase(); if (!STATES[st]) return null; const q = squash(name); if (!q) return null;
    byState[st] ||= allPlaces.filter(c => c.st === st).map(c => [squash(c.name.slice(0, -4)), c]);
    let best = null, d = 9; for (const [k, c] of byState[st]) { const x = Math.min(far(q, k), far(q.replace(/m/g, "rn"), k)); if (x < d) { d = x; best = c; } if (!x) break; }
    if (d <= (q.length > 9 ? 2 : q.length > 4 ? 1 : 0)) return { name: best.name, p: best };
    if (st === "NY" && far(q, "bronx") < 2) return { name: "Bronx, NY", p: place("New York, NY") || spot("NY") };
    return { name: `${tidy(name).replace(/([a-z])([A-Z])/g, "$1 $2")}, ${st}`, p: spot(st), rough: true };
  }
  const n = t => +String(t).replace(/[^\d]/g, "");
  const ROUTE = /(?:^|\s)([\d,]{2,5})\s+([A-Za-z][A-Za-z.,' -]{1,40}?)[,.\s]\s*([A-Z]{2})\b[\s,]*(?:[({\[]?\s*(\d{1,4})\s*[)}\]])?[^A-Za-z\d]*(?:[oe0]+[^A-Za-z\d\s]*[>»-]+\s*)?([A-Za-z][A-Za-z.,' -]{1,40}?)[,.\s]\s*([A-Z]{2})\b(?:[\s,]*[({\[]\s*(\d{1,4})\s*[)}\]])?/;
  function row(head, m, tail) {
    const from = town(m[2], m[3]), to = town(m[5], m[6]); if (!from || !to || !from.p || !to.p) return null;
    const all = head + " " + tail, age = head.match(/(\d+)\s*([mhd])\b/), rp = head.match(/(\d)\s*[.,]\s*(\d\d)\s*\/\s*mi/i) || tail.match(/(\d)\s*[.,]\s*(\d\d)\s*\/\s*mi/i), rt = [...head.matchAll(/(?:^|[^\d.])\$?\s?(\d{1,2}[,.]\d{3}|\d{3,5})(?![\d.]|\s*\/\s*mi)/g)].map(x => n(x[1])).filter(x => x >= 100 && x <= 40000);
    const x = { age: age ? age[1] + age[2] : "", pay: rt.length ? rt.at(-1) : 0, mi: n(m[1]), from: from.name, to: to.name, a: from.p, b: to.p, rough: !!(from.rough || to.rough), dho: m[4] ? +m[4] : "", dhd: m[7] ? +m[7] : "", check: false };
    /* rate, miles and $/mile must agree. "$5,500" often reads as 35500, so try it without the first digit */
    const rpm = rp ? +`${rp[1]}.${rp[2]}` : 0, cand = rt.flatMap(v => [v, +String(v).slice(1)]).filter(v => v >= 100), e = rpm * x.mi;
    if (e) { const hit = cand.sort((p, q) => Math.abs(p - e) - Math.abs(q - e))[0]; if (hit && Math.abs(hit / e - 1) < .03) x.pay = hit; else { x.pay = Math.round(e / 5) * 5; x.check = true; } }
    else if (x.pay && x.mi >= 250 && x.pay / x.mi > 10) { x.pay = +String(x.pay).slice(1); x.check = true; } else if (x.pay && x.mi >= 250 && x.pay / x.mi < .7) x.check = true;
    const d = tail.match(/(\d{1,2}\/\d{1,2})(?:\s*[-–]\s*(\d{1,2}\/\d{1,2}))?/), rest = d ? tail.slice(d.index + d[0].length) : tail; x.date = d ? d[0].replace(/\s+/g, "") : "";
    const eq = rest.match(/^\s*(V[A-Z]?|R[A-Z]?|F[A-Z]?|SD|PO|HS|SB|[A-Z]{2})\b/i); x.eq = d && eq ? eq[1].toUpperCase().replace("VV", "V") : "";
    const ft = rest.match(/(\d{2})\s*ft/i), w = rest.match(/([\d,.]{4,7})\s*[l1I|!][bh]s/); x.len = ft ? +ft[1] : ""; x.lbs = w ? n(w[1]) : "";
    const cap = rest.match(/\b(Full?|Partial)\b/i); x.cap = cap ? (/^p/i.test(cap[1]) ? "Partial" : "Full") : "";
    let end = cap ? rest.slice(cap.index + cap[0].length) : w ? rest.slice(w.index + w[0].length) : ""; const cs = all.match(/(\d{2,3})\s*[CG]S\b/i), dtp = end.match(/(\d{1,2})\s*DTP/i) || all.match(/(\d{1,2})\s*DTP/i); x.cs = cs ? +cs[1] : ""; x.dtp = dtp && +dtp[1] > 9 ? +dtp[1] : "";
    end = end.replace(/\b\d{2,3}\s*[CG]S\b|\b\d*\s*\d*\s*DTP|\d\s*[.,]\s*\d\d\s*\/\s*mi/gi, " "); const ct = end.match(/\S+@\S+|\(?\d{3}\)?[\s-]*\d{3}[\s-]\d{4}(?:\s*x\s*\d+)?/); x.contact = ct ? ct[0] : "";
    x.co = (ct ? end.slice(0, ct.index) : end).replace(/[^A-Za-z\d.,&/' ()-]/g, " ").replace(/\s+/g, " ").replace(/^[\s.,-]+|[\s.,/-]+$/g, "").replace(/\b(L[li1]c)$/, "LLC");
    if (/@/.test(x.contact)) x.co = x.co.replace(/(\b(?:LLC|Inc|Corp|Ltd|Solutions|Logistics))\s+[\w.]+$/i, "$1").replace(/\s[a-z][\w.]*$/, ""); x.co = x.co.slice(0, 60);
    return x.mi >= 10 && x.mi < 5000 ? x : null;
  }
  /* pasted text: cells may be split by tabs, spaces or new lines */
  function text(t) {
    t = " " + t.replace(/[\s\u00a0]+/g, " ") + " "; const hits = []; let at = 0, m;
    while ((m = t.slice(at).match(ROUTE))) { hits.push([at + m.index, m]); at += m.index + m[0].length; }
    /* what stands before a route up to the last contact or DTP belongs to that route */
    const cut = hits.map(([i], k) => { const from = k ? hits[k - 1][0] + hits[k - 1][1][0].length : 0, gap = t.slice(from, i), a = [...gap.matchAll(/(?:^|\s)(?:\d+\s*[mhd]\s|[–—-]\s|\$\s?\d)/g)]; const start = a.find((x, q) => q >= a.length - 3 && /^\s*\d+\s*[mhd]\s/.test(x[0])) || a.find(x => /\$/.test(x[0])); return start ? from + start.index : i; });
    return hits.map(([i, m], k) => row(t.slice(cut[k], i), m, t.slice(i + m[0].length, k + 1 < hits.length ? cut[k + 1] : undefined))).filter(Boolean);
  }
  /* words with positions, from a screenshot */
  function words(ws) {
    /* drop ghost words that sit on top of a longer one */
    ws = ws.filter(w => w.t.trim()); ws = ws.filter(w => !ws.some(o => { if (o === w || o.x1 - o.x0 <= w.x1 - w.x0) return false; const x = Math.min(o.x1, w.x1) - Math.max(o.x0, w.x0), y = Math.min(o.y1, w.y1) - Math.max(o.y0, w.y0); return x > (w.x1 - w.x0) * .55 && y > (w.y1 - w.y0) * .5; }));
    const mid = w => (w.y0 + w.y1) / 2, key = ws.filter(w => /^(\d\d?\/\d\d?|ft|ful\w?|partial)$|[l1I|!][bh]s$/i.test(w.t)).sort((a, b) => mid(a) - mid(b)), tall = key.map(w => w.y1 - w.y0).sort((a, b) => a - b)[key.length >> 1] || 0, groups = [];
    for (const k of key) { const g = groups.at(-1); if (g && mid(k) - g.at(-1) < tall * .8) g.push(mid(k)); else groups.push([mid(k)]); }
    const ys = groups.filter(g => g.length > 1).map(g => g[g.length >> 1]), gaps = ys.slice(1).map((y, i) => y - ys[i]).sort((a, b) => a - b), pitch = gaps[gaps.length >> 1] || tall * 3.4;
    return ys.map(y => { const s = ws.filter(w => Math.abs(mid(w) - y) < pitch * .44).sort((a, b) => a.x0 - b.x0).map(w => w.t).join(" "), m = s.match(ROUTE); const x = m && row(s.slice(0, m.index), m, s.slice(m.index + m[0].length)); return x && { ...x, y }; }).filter(Boolean);
  }
  /* two readings of one picture: keep every row, and fill gaps in one from the other */
  function merge(a, b, step) {
    const out = a.map(x => { const o = b.find(z => Math.abs(z.y - x.y) < step); if (!o) return x; const r = { ...x }; for (const k in o) if (r[k] === "" || r[k] === 0) r[k] = o[k];
      if (x.check && !o.check) Object.assign(r, { pay: o.pay, mi: o.mi, check: false }); if (x.rough && !o.rough) Object.assign(r, { from: o.from, to: o.to, a: o.a, b: o.b, rough: false }); if (o.co.length > x.co.length && o.co.length < x.co.length + 4) r.co = o.co; if (String(o.dho).length > String(x.dho).length) r.dho = o.dho; return r; });
    return [...out, ...b.filter(x => !a.some(z => Math.abs(z.y - x.y) < step))].sort((p, q) => p.y - q.y).map(({ y, ...x }) => x);
  }
  return { text, words, merge };
})();
