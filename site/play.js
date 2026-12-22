// Music and mini games. The music is generated in the browser, no recordings.
{
let ac, out, timer, step = 0, next = 0, playing = false, files = [], fi = 0; const audio = new Audio();
const TRACKS = [
  { name: "Midnight dock", bpm: 72, chords: [[45, 60, 64, 67], [41, 57, 60, 64], [48, 55, 59, 64], [43, 55, 59, 62]], swing: .16, hat: .05 },
  { name: "Rain on I-75", bpm: 60, chords: [[50, 57, 60, 65], [46, 58, 62, 65], [43, 58, 62, 67], [45, 55, 60, 64]], swing: .08, hat: .025, rain: true },
  { name: "Fast lane", bpm: 104, chords: [[40, 59, 64, 67], [48, 55, 60, 64], [43, 59, 62, 67], [50, 57, 62, 66]], swing: 0, hat: .06 }];
const hz = n => 440 * 2 ** ((n - 69) / 12);
let noise, rain;
function setup() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); const lp = ac.createBiquadFilter(); lp.frequency.value = 2600; out.connect(lp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function tone(f, t, len, vol, type) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = Math.random() * 10 - 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); }
function hiss(t, len, vol, hp) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = "highpass"; f.frequency.value = hp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); }
function kick(t) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g).connect(out); o.start(t); o.stop(t + .3); }
function tick() {
  const T = loop() || TRACKS[0], e = 30 / T.bpm;
  while (next < ac.currentTime + .3) {
    const s = step % 8, c = T.chords[Math.floor(step / 8) % 4], t = next + (s % 2 ? e * T.swing : 0);
    if (s === 0) c.slice(1).forEach((n, i) => tone(hz(n), t + i * .03, e * 7.5, .07, "triangle"));
    if (s === 0 || s === 5) tone(hz(c[0]), t, e * 2.4, .2, "sine");
    if (s === 0 || s === 4 && T.bpm > 90 || s === 5 && T.bpm < 90) kick(t);
    if (s === 2 || s === 6) hiss(t, .14, .1, 1500);
    hiss(t, .04, T.hat, 7000);
    if (Math.random() < .3) tone(hz(c[1 + Math.floor(Math.random() * 3)] + 12), t, e * 2, .045, "sine");
    next += e; step++;
  }
}
function wet(on) { if (rain) { rain.stop(); rain = null; } if (!on) return; rain = ac.createBufferSource(); rain.buffer = noise; rain.loop = true; const f = ac.createBiquadFilter(), g = ac.createGain(); f.frequency.value = 900; g.gain.value = .05; rain.connect(f).connect(g).connect(out); rain.start(); }
/* Songs play in the official YouTube player. Each has backups in case a video is removed or can't be embedded. */
const SONGS = [
  { name: "Illusionary Daytime x TrackMaker (slowed)", ids: ["t4j97AYEJis", "51h6yjZ3zLE", "xOaiFM_rOI0"] },
  { name: "High Forever, Petite Meller (slowed)", ids: ["0jrjpS_Z4t0", "661i3UHZGzQ"] },
  { name: "Утро, Дайте танк (!) (slowed)", ids: ["A8v49RfgGGE", "enV_TFPQLIs"] },
  { name: "Impostor Syndrome, Sidney Gish (slowed)", ids: ["HCLyN9QTHGM", "ieIqCtOagD4", "qCLG660XeZo"] },
  { name: "Eyes Without A Face, Billy Idol (slowed)", ids: ["XqYsbXJ1kVA", "Qr4TsrKGaS4", "C3DTM0-t-XM"] },
  { name: "On The Nature Of Daylight, Max Richter (1 hour)", ids: ["4QgtvSSBNj4", "InyT9Gyoz_o"] }];
$("track").innerHTML = `<optgroup label="Your playlist">${SONGS.map((x, i) => `<option value="s${i}">${x.name}</option>`).join("")}</optgroup><optgroup label="Quiet loops made for this site">${TRACKS.map((x, i) => `<option value="t${i}">${x.name}</option>`).join("")}</optgroup>`;
let yt, ytReady, tryNo = 0, fails = 0;
const isSong = () => !files.length && S.song[0] === "s", idx = () => +S.song.slice(1), songId = () => SONGS[idx()].ids[tryNo], loop = () => TRACKS[idx()];
const level = () => { const v = (+S.vol || 0) / 100; audio.volume = v; if (out) out.gain.value = v * 1.4; if (yt && yt.setVolume) yt.setVolume(+S.vol); };
const label = () => { $("play").textContent = playing ? "Pause" : "Play"; $("musicbtn").textContent = playing ? "Music on" : "Music"; $("trackname").textContent = files.length ? files[fi].name : isSong() ? SONGS[idx()].name : loop().name;
  $("ytnote").hidden = !isSong(); if (isSong()) $("ytlink").href = "https://www.youtube.com/watch?v=" + songId(); $("yt").hidden = !isSong() || !yt; };
const api = () => ytReady ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { ytReady = null; s.remove(); no(new Error("blocked")); }; window.onYouTubeIframeAPIReady = ok; document.head.append(s); });
async function song() {
  await api(); if (!playing || !isSong()) return;
  if (yt) { $("yt").hidden = false; if (yt.loadVideoById) yt.getVideoData && yt.getVideoData().video_id === songId() ? yt.playVideo() : yt.loadVideoById(songId()); return; }
  const slot = document.createElement("div"); $("yt").append(slot); $("yt").hidden = false;
  yt = new YT.Player(slot, { host: "https://www.youtube-nocookie.com", videoId: songId(), playerVars: { autoplay: 1, playsinline: 1, rel: 0 }, events: {
    onReady: () => { level(); if (!playing || !isSong()) return; yt.getVideoData().video_id === songId() ? yt.playVideo() : yt.loadVideoById(songId()); },
    onStateChange: e => { if (!isSong()) return; if (e.data === 1) { fails = 0; playing = true; level(); label(); } if (e.data === 2) { playing = false; label(); } if (e.data === 0) step2(1); },
    onError: () => { if (!isSong()) return; if (tryNo < SONGS[idx()].ids.length - 1) { tryNo++; label(); return yt.loadVideoById(songId()); } if (++fails < SONGS.length) { toast("That song is not available here. Playing the next one"); step2(1); } else { stop(); toast("YouTube did not play these songs. Use the link instead"); } } } });
}
function step2(d) { S.song = "s" + (idx() + d) % SONGS.length; tryNo = 0; $("track").value = S.song; save(); playing = true; label(); song(); }
async function start() {
  playing = true; label();
  try {
    if (files.length) { if (!audio.src) audio.src = URL.createObjectURL(files[fi]); await audio.play(); }
    else if (isSong()) await song();
    else { if (!ac) setup(); ac.resume(); next = ac.currentTime + .05; clearInterval(timer); timer = setInterval(tick, 100); wet(loop().rain); }
    level();
  } catch (e) { if (e.name !== "AbortError") { stop(); toast(e.message === "blocked" ? "YouTube is blocked here. Pick a quiet loop or your own file" : "This browser could not play the sound"); } }
}
function stop() { audio.pause(); clearInterval(timer); if (ac) { wet(false); ac.suspend(); } if (yt && yt.pauseVideo) yt.pauseVideo(); playing = false; label(); }
$("play").onclick = () => { if (playing) { stop(); if ($("music").classList.contains("mini")) panel(false); } else start(); };
$("vol").oninput = e => { S.vol = +e.target.value; level(); save(); };
$("track").onchange = e => { const was = playing; stop(); files = []; audio.removeAttribute("src"); $("own").value = ""; S.song = e.target.value; tryNo = fails = step = 0; save(); label(); if (was) start(); };
$("own").onchange = e => { stop(); files = [...e.target.files]; fi = 0; audio.removeAttribute("src"); if (files.length) start(); };
audio.onended = () => { URL.revokeObjectURL(audio.src); fi = (fi + 1) % files.length; audio.src = URL.createObjectURL(files[fi]); start(); };
/* closing the panel while a song plays leaves a small player in the corner */
function panel(open) { const m = $("music"), mini = !open && playing && isSong(); m.classList.toggle("mini", mini); m.hidden = !open && !mini; $("musicbtn").setAttribute("aria-expanded", open); if (open) view(false); }
const view = open => { $("view").hidden = !open; $("viewbtn").setAttribute("aria-expanded", open); };
$("musicbtn").onclick = () => panel($("music").hidden || $("music").classList.contains("mini"));
$("viewbtn").onclick = () => { const o = $("view").hidden; if (o) panel(false); view(o); };

/* ---------- moving background ---------- */
const bg = $("bg"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches || navigator.connection && navigator.connection.saveData;
bg.muted = true; bg.onplay = bg.onpause = () => $("still").textContent = bg.paused ? "Play video" : "Pause video";
const film = on => { if (on) { if (!bg.src) bg.src = innerWidth > 900 ? "background.mp4" : "background-small.mp4"; bg.play().catch(() => {}); } else bg.pause(); };
$("still").onclick = () => { S.still = !bg.paused; film(bg.paused); save(); };
const shade = () => document.documentElement.style.setProperty("--a", Math.min(95, Math.max(25, +S.solid || 50)) / 100);
$("solid").oninput = e => { S.solid = +e.target.value; shade(); save(); };

/* ---------- Rate call: judge an offer ---------- */
let q, n = 0, right = 0, streak = 0;
function ask() {
  let l; do l = lanes[Math.floor(Math.random() * lanes.length)]; while (l.m < 250 || l.m > 1800);
  const [lo, hi] = [[.68, .84], [.93, 1.02], [1.1, 1.3]][Math.floor(Math.random() * 3)], pay = Math.round(l.v * (lo + Math.random() * (hi - lo)) / 50) * 50; q = { l, pay, word: verdict(pay / l.v - 1)[0] };
  $("quiz").innerHTML = `<p class="dim">Offer ${n + 1} of 10. ${right} right, best ${S.best} of 10.</p><h2 style="margin-top:8px">${l.a.name} to ${l.b.name}</h2><p style="font-size:20px"><b>${usd(pay)}</b> for ${num(l.m)} miles, dry van</p><p class="dim">Work out the rate per mile, then answer the broker.</p><div class="bar" style="margin-top:12px"><button data-a="Good price">Take it</button><button data-a="Negotiate">Negotiate</button><button data-a="Too low">Pass</button></div>`;
}
$("quiz").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; if (b.dataset.next) { if (n >= 10) { n = right = 0; } return ask(); }
  const ok = b.dataset.a === q.word, { l, pay } = q; n++; if (ok) right++; const end = n >= 10; if (end && right > S.best) { S.best = right; save(); }
  $("quiz").innerHTML = `<h2 class="${ok ? "go" : "no"}">${ok ? "Right" : "Not this time"}</h2><p style="margin-top:8px">${usd(pay)} is ${pm$(pay / l.m)} a mile. The market is about ${pm$(l.pm)}, or ${usd(l.v)}. The answer was ${{ "Good price": "take it", Negotiate: "negotiate", "Too low": "pass" }[q.word]}.</p><p class="dim">${STATES[l.b.st][0]} is ${l.mk === "Average" ? "an average" : "a " + l.mk.toLowerCase()} market for the next load.</p>${end ? `<p><b>${right} of 10.</b> ${right >= 8 ? "You are ready for the phones." : right >= 5 ? "Close. Watch the short hauls, they pay more per mile." : "Look through the board and try again."}</p>` : ""}<div class="bar" style="margin-top:12px"><button class="main" data-next="1">${end ? "Play again" : "Next offer"}</button></div>`;
  $("quiz").querySelector("button").focus();
};

/* ---------- Night haul: drive ---------- */
const cv = $("road"), g = cv.getContext("2d"), X = [100, 210, 320]; let run = false, me, things, t0, gap, dist, money, speed, last;
function truck(x, y, c) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x - 24, y - 40, 54, 96); g.fillStyle = "#f4f5f7"; g.fillRect(x - 26, y - 18, 52, 74); g.strokeStyle = "#a9b0ba"; for (let i = 0; i < 4; i++) g.strokeRect(x - 26, y - 18 + i * 18.5, 52, 18.5); g.fillStyle = c; g.fillRect(x - 22, y - 48, 44, 28); g.fillStyle = "#1b222c"; g.fillRect(x - 17, y - 42, 34, 9); g.fillStyle = "#fff3b8"; g.fillRect(x - 20, y - 51, 8, 4); g.fillRect(x + 12, y - 51, 8, 4); }
function car(x, y, c) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x - 17, y - 26, 40, 62); g.fillStyle = c; g.beginPath(); g.roundRect(x - 19, y - 30, 38, 60, 9); g.fill(); g.fillStyle = "#1b222c"; g.fillRect(x - 14, y - 14, 28, 11); g.fillRect(x - 14, y + 13, 28, 8); g.fillStyle = "#e0323e"; g.fillRect(x - 16, y + 26, 8, 4); g.fillRect(x + 8, y + 26, 8, 4); }
function box(x, y, v) { g.fillStyle = "#b98546"; g.fillRect(x - 24, y - 17, 48, 34); g.fillStyle = "#8a5f2c"; g.fillRect(x - 24, y - 3, 48, 5); g.fillStyle = "#fff"; g.font = "700 14px Barlow,sans-serif"; g.textAlign = "center"; g.fillText("$" + v, x, y - 6); }
function scene() {
  g.fillStyle = "#23282f"; g.fillRect(0, 0, 420, 460); g.fillStyle = "#12161b"; for (let i = 0; i < 9; i++) { const y = (i * 70 + dist * 4) % 630 - 90; for (const x of [18, 402]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 20, y + 52); g.lineTo(x + 20, y + 52); g.fill(); } }
  g.fillStyle = "#3c434d"; g.fillRect(45, 0, 330, 460); g.fillStyle = "#e9ecef"; g.fillRect(49, 0, 4, 460); g.fillRect(367, 0, 4, 460); for (const x of [155, 265]) for (let i = 0; i < 8; i++) g.fillRect(x - 2, (i * 66 + dist * 5) % 528 - 66, 4, 34);
  for (const o of things) o.v ? box(X[o.k], o.y, o.v) : car(X[o.k], o.y, o.c); truck(me.x, 380, "#0b57c4");
}
const say = t => $("score").textContent = t || `$${num(money)} hauled, best $${num(S.hi)}`;
function over() { run = false; const b = money > S.hi; if (b) { S.hi = money; save(); } $("go").textContent = "Drive again"; say(`Crashed with $${num(money)}. ${b ? "New best!" : `Best $${num(S.hi)}`}`); }
function frame(t) {
  if (!run) return; if (!$("game").open || $("drive").hidden) { run = false; $("go").textContent = "Start"; return; }
  const dt = Math.min(.04, (t - last) / 1000 || 0); last = t; speed += dt * 6; dist += speed * dt * .25; me.x += (X[me.k] - me.x) * Math.min(1, dt * 14); gap -= dt * speed;
  if (gap <= 0) { gap = 175; const a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3; things.push({ k: a, y: -50, c: ["#c9ced6", "#8d2f36", "#39424f", "#c79a2b"][Math.floor(Math.random() * 4)] }); if (Math.random() < .75) things.push({ k: b, y: -50, v: [400, 900, 1500, 2600][Math.floor(Math.random() * 4)] }); }
  for (const o of things) { o.y += speed * dt; if (Math.abs(o.y - 380) < (o.v ? 58 : 72) && Math.abs(X[o.k] - me.x) < 42) { if (o.v) { money += o.v; o.y = 999; say(); } else { scene(); return over(); } } }
  things = things.filter(o => o.y < 520); scene(); requestAnimationFrame(frame);
}
function reset() { me = { k: 1, x: 210 }; things = []; gap = 60; dist = 0; money = 0; speed = 210; last = 0; }
const go = () => { if (run) return; reset(); run = true; $("go").textContent = "Driving"; say(); $("go").blur(); requestAnimationFrame(t => { last = t; frame(t); }); };
const move = d => { if (run) me.k = Math.max(0, Math.min(2, me.k + d)); };
$("go").onclick = go; $("left").onclick = () => move(-1); $("right").onclick = () => move(1);
cv.onpointerdown = e => { const r = cv.getBoundingClientRect(); if (!run) return go(); move(e.clientX - r.left < r.width / 2 ? -1 : 1); };
addEventListener("keydown", e => { if (!$("game").open || $("drive").hidden) return; const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key]; if (d) { e.preventDefault(); move(d); } });
const tab = d => { $("drive").hidden = !d; $("quiz").hidden = d; $("g-drive").setAttribute("aria-pressed", d); $("g-quiz").setAttribute("aria-pressed", !d); if (d && !run) { reset(); scene(); say(); } };
$("g-drive").onclick = () => tab(true); $("g-quiz").onclick = () => tab(false);
$("gamebtn").onclick = () => { if (!q) ask(); $("game").showModal(); }; $("closegame").onclick = () => $("game").close();
const begin = () => {
  if (!/^(s[0-5]|t[0-2])$/.test(S.song)) S.song = "s0";
  $("vol").value = S.vol; $("track").value = S.song; $("solid").value = S.solid; shade(); label(); if (!calm && !S.still) film(true); else $("still").textContent = "Play video";
};
if (window.boardReady) begin(); else addEventListener("board-ready", begin);
}
