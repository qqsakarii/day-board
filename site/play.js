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
const box2 = $("music");
let yt, ytReady, tryNo = 0, fails = 0, loaded = "";
let temp = null; // something open now but not in the list, like Google
const mine = () => !!temp || S.song[0] === "u", idx = () => +S.song.slice(1), isWeb = () => !files.length && mine() && !!cur().embed, isSong = () => !files.length && !isWeb() && S.song[0] !== "t", isMedia = () => isSong() ? !!yt : isWeb(), loop = () => TRACKS[idx()];
const cur = () => temp || (mine() ? S.tubes[idx()] : SONGS[idx()]), songId = () => mine() ? cur().id : cur().ids[tryNo], key = () => mine() ? cur().list || cur().id : songId();
const menu = () => { const o = (k, list) => list.map((x, i) => `<option value="${k}${i}">${esc(x.name)}</option>`).join(""); $("track").innerHTML = (S.tubes.length ? `<optgroup label="Added by you">${o("u", S.tubes)}</optgroup>` : "") + `<optgroup label="Playlist">${o("s", SONGS)}</optgroup><optgroup label="Quiet loops made for this site">${o("t", TRACKS)}</optgroup>`; $("track").value = S.song; };
const level = () => { const v = (+S.vol || 0) / 100; audio.volume = v; if (out) out.gain.value = v * 1.4; if (yt && yt.setVolume) yt.setVolume(+S.vol); };
const label = () => {
  const song = isSong(), web = isWeb(), word = playing ? (web ? "Stop" : "Pause") : web ? "Open" : "Play"; $("play").textContent = $("quick").textContent = word;
  $("trackname").textContent = files.length ? files[fi].name : song || web ? cur().name : loop().name; $("quick").hidden = !playing && !box2.classList.contains("dock"); $("quick").title = $("trackname").textContent;
  $("ytnote").hidden = !song && !web; $("droptube").hidden = !mine() || !!temp || !song && !web; if (song || web) { $("ytlink").href = web ? cur().url : mine() && cur().list ? "https://www.youtube.com/playlist?list=" + cur().list : "https://www.youtube.com/watch?v=" + songId(); $("ytlink").textContent = web ? "Open in a new tab" : "Open on YouTube"; }
  $("yt").hidden = !song || !yt; $("web").hidden = !web || !playing; $("shrink").hidden = !isMedia() || web && !playing;
};
/* anything that is not YouTube: the site's own player, a video file or a picture */
function show() {
  const c = cur(), w = $("web"); if (w.dataset.src === c.embed) return; w.dataset.src = c.embed; w.className = c.tall ? "tall" : ""; w.innerHTML = "";
  const e = document.createElement(c.kind || "iframe"); if (c.kind === "video") { e.controls = e.autoplay = e.playsInline = true; e.volume = Math.min(1, (+S.vol || 0) / 100); } if (c.kind === "img") e.alt = c.name; if (!c.kind) { e.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; e.title = c.name; e.allowFullscreen = true; }
  e.onerror = () => toast("That file did not open. Use the link instead"); e.src = c.embed; w.append(e);
}
const clear = () => { const w = $("web"); w.innerHTML = ""; delete w.dataset.src; };
const api = () => ytReady ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { ytReady = null; s.remove(); no(new Error("blocked")); }; window.onYouTubeIframeAPIReady = ok; document.head.append(s); });
function cue() { if (loaded === key()) return yt.playVideo(); loaded = key(); if (mine() && cur().list) yt.loadPlaylist({ listType: "playlist", list: cur().list }); else yt.loadVideoById(songId()); }
async function song() {
  await api(); if (!playing || !isSong()) return;
  if (yt) { if (yt.loadVideoById) cue(); return label(); }
  const slot = document.createElement("div"), list = mine() && cur().list; $("yt").append(slot); loaded = key();
  yt = new YT.Player(slot, { host: "https://www.youtube-nocookie.com", ...(list ? {} : { videoId: songId() }), playerVars: { autoplay: 1, playsinline: 1, rel: 0, ...(list ? { listType: "playlist", list } : {}) }, events: {
    onReady: () => { level(); if (playing && isSong()) cue(); },
    onStateChange: e => { if (!isSong()) return;
      if (e.data === 1) { fails = 0; playing = true; level(); const t = mine() && !cur().list && yt.getVideoData().title; if (t && cur().name === "YouTube video") { cur().name = t.slice(0, 120); save(); menu(); } label(); }
      if (e.data === 2) { playing = false; label(); } if (e.data === 0) { if (!mine()) step2(1); else if (!cur().list) { playing = false; label(); } } },
    onError: () => { if (!isSong()) return; if (mine()) { if (cur().list) return; playing = false; label(); return toast("The owner does not allow this video on other sites. Use Open on YouTube"); }
      if (tryNo < cur().ids.length - 1) { tryNo++; label(); return cue(); } if (++fails < SONGS.length) { toast("That song is not available here. Playing the next one"); step2(1); } else { stop(); toast("YouTube did not play these songs. Use the link instead"); } } } });
  label();
}
function step2(d) { S.song = "s" + (idx() + d) % SONGS.length; tryNo = 0; $("track").value = S.song; save(); playing = true; label(); song(); }
/* a link plays here and joins the list; plain words open YouTube search in a small window */
function readLink(t) {
  t = t.trim(); if (/^[\w-]{11}$/.test(t) && /[\d_A-Z-]/.test(t.slice(1))) return { id: t };
  let u; try { u = new URL(/^https?:/.test(t) ? t : "https://" + t); } catch (e) { return null; }
  if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(u.hostname)) return null;
  const p = u.pathname.split("/").filter(Boolean), id = u.searchParams.get("v") || (/youtu\.be$/.test(u.hostname) ? p[0] : /^(shorts|live|embed)$/.test(p[0]) ? p[1] : ""), list = u.searchParams.get("list") || "";
  const good = /^[\w-]{11}$/.test(id || ""), pl = /^(PL|OL|UU|FL)[\w-]+$/.test(list); return good ? { id } : pl ? { list } : { bad: true };
}
/* players that other sites offer for embedding. Everything else opens in its own window */
function readAny(t) {
  let u; try { u = new URL(/^https?:/i.test(t) ? t : "https://" + t); } catch (e) { return null; } if (!/\.[a-z]{2,}$/i.test(u.hostname) || /\s/.test(t)) return null;
  const h = u.hostname.replace(/^(www|m|mobile)\./, ""), p = u.pathname, on = d => h === d || h.endsWith("." + d), url = u.href, q = encodeURIComponent; let m;
  const f = p.match(/\.(mp4|webm|m4v|ogv|mp3|ogg|wav|jpe?g|png|gif|webp|avif)$/i); if (f && u.protocol === "https:") return { name: decodeURIComponent(p.split("/").pop()).slice(0, 80), embed: url, url, kind: /^(jpe?g|png|gif|webp|avif)$/i.test(f[1]) ? "img" : "video" };
  if ((on("ok.ru") || on("odnoklassniki.ru")) && (m = p.match(/\/(?:video|live|videoembed)\/(\d+)/))) return { name: "OK video", embed: "https://ok.ru/videoembed/" + m[1] + "?autoplay=1", url };
  if (/(^|\.)pinterest\.[a-z.]+$/.test(h) && (m = p.match(/\/pin\/(?:[^/]*--)?(\d+)/))) return { name: "Pinterest pin", embed: "https://assets.pinterest.com/ext/embed.html?id=" + m[1], url, tall: true };
  if (on("tiktok.com") && (m = p.match(/\/video\/(\d+)/))) return { name: "TikTok video", embed: "https://www.tiktok.com/player/v1/" + m[1] + "?autoplay=1", url, tall: true };
  if (on("rutube.ru") && (m = p.match(/\/(?:video|shorts|play\/embed)\/([\da-f]{32}|\d+)/))) return { name: "Rutube video", embed: "https://rutube.ru/play/embed/" + m[1], url };
  if ((on("vk.com") || on("vkvideo.ru")) && (m = url.match(/(?:video|clip)(-?\d+)_(\d+)/))) return { name: "VK video", embed: `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}&hd=2&autoplay=1`, url };
  if (on("vimeo.com") && (m = p.match(/\/(\d+)/))) return { name: "Vimeo video", embed: "https://player.vimeo.com/video/" + m[1] + "?autoplay=1", url };
  if (on("twitch.tv") && (m = p.match(/^\/(?:videos\/(\d+)|(\w{3,25}))\/?$/)) && !/^(directory|settings|search)$/.test(m[2] || "")) return { name: m[1] ? "Twitch video" : "Twitch, " + m[2], embed: `https://player.twitch.tv/?${m[1] ? "video=" + m[1] : "channel=" + m[2]}&parent=${location.hostname}`, url };
  if (on("spotify.com") && (m = p.match(/\/(track|album|playlist|episode|show|artist)\/(\w+)/))) return { name: "Spotify " + m[1], embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, url, tall: true };
  if (on("soundcloud.com") && p.length > 1) return { name: "SoundCloud", embed: "https://w.soundcloud.com/player/?auto_play=true&url=" + q(url), url };
  if (h === "store.steampowered.com" && (m = p.match(/^\/app\/(\d+)/))) return { name: "Steam game card", embed: `https://store.steampowered.com/widget/${m[1]}/`, url };
  return { away: url };
}
const google = t => ({ name: "Google", embed: "https://www.google.com/search?igu=1&q=" + encodeURIComponent(t), url: "https://www.google.com/search?q=" + encodeURIComponent(t), tall: true });
const windowed = url => toast(open(url, "boardweb", "popup,width=900,height=760") ? "Opened in its own window. This site does not allow being shown inside another page" : "The browser blocked the window. Allow pop-ups for this site");
function launch(x, keep) { stop(); files = []; audio.removeAttribute("src"); tryNo = fails = 0; $("hits").hidden = $("keybox").hidden = true;
  if (!keep) temp = x; else { temp = null; const same = y => x.id ? y.id === x.id : x.list ? y.list === x.list : y.embed === x.embed; let i = S.tubes.findIndex(same); if (i < 0) { S.tubes.unshift(x); S.tubes = S.tubes.slice(0, 40); i = 0; } S.song = "u" + i; } save(); menu(); start(); }
/* YouTube search with the user's own key. The key is kept out of backups */
const YK = "day-board-yt-key", getKey = () => { try { return localStorage.getItem(YK) || ""; } catch (e) { return ""; } }; let asked = "";
const plain = t => { const a = document.createElement("textarea"); a.innerHTML = t; return a.value; };
async function find(t) {
  asked = t; const key = getKey(), box = $("hits"); if (!key) { box.hidden = true; $("keybox").hidden = false; return $("ytkey").focus(); }
  $("keybox").hidden = true; box.hidden = false; box.innerHTML = "<p>Searching YouTube</p>"; let d;
  try { d = await (await fetch("https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=15&q=" + encodeURIComponent(t) + "&key=" + encodeURIComponent(key))).json(); } catch (e) { box.innerHTML = "<p>No connection to YouTube. Check the internet and try again.</p>"; return; }
  if (asked !== t) return;
  if (d.error) { const why = JSON.stringify(d.error); box.innerHTML = `<p>${/quota/i.test(why) ? "The free searches for today are used up. They come back tomorrow." : /API_KEY_INVALID|API key not valid/i.test(why) ? "This key is not right. Copy it again from Google Cloud." : /has not been used|SERVICE_DISABLED|disabled/i.test(why) ? "The key works, but YouTube Data API is not enabled for it yet. Press Enable in Google Cloud and wait a minute." : "YouTube said no: " + esc(d.error.message)}</p><div class="bar"><button type="button" data-key>Change key</button><button type="button" data-win>Search in a window</button></div>`; return; }
  box.innerHTML = (d.items || []).filter(x => x.id && x.id.videoId).map(x => { const s = x.snippet, n = plain(s.title); return `<button type="button" class="hit" data-id="${esc(x.id.videoId)}" data-name="${esc(n)}"><img src="https://i.ytimg.com/vi/${esc(x.id.videoId)}/mqdefault.jpg" alt="" loading="lazy"><span><b>${esc(n)}</b><br><span class="dim small">${esc(plain(s.channelTitle))}</span></span></button>`; }).join("") || "<p>Nothing found. Try other words.</p>";
}
const ytWindow = () => { const w = open("https://www.youtube.com/results?search_query=" + encodeURIComponent(asked), "boardweb", "popup,width=900,height=760"); toast(w ? "YouTube opened in its own window" : "The browser blocked the window. Allow pop-ups for this site"); };
$("hits").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.id) launch({ id: b.dataset.id, name: b.dataset.name.slice(0, 120) }, true); else if ("win" in b.dataset) ytWindow(); else { $("hits").hidden = true; $("keybox").hidden = false; $("ytkey").focus(); } };
$("keybox").onsubmit = e => { e.preventDefault(); const k = $("ytkey").value.trim(); if (!k) return $("ytkey").focus(); try { localStorage.setItem(YK, k); } catch (x) {} $("ytkey").value = ""; find(asked); };
$("ytwin").onclick = ytWindow;
$("tube").onsubmit = e => {
  e.preventDefault(); const t = $("link").value.trim(); if (!t) return $("link").focus(); const y = readLink(t);
  if (y && !y.bad) { $("link").value = ""; return launch({ ...y, name: y.list ? "YouTube playlist" : "YouTube video" }, true); }
  const a = readAny(t); if (!a) return find(t); $("link").value = ""; if (a.away) return windowed(a.away); launch(a, true);
};
$("gog").onclick = () => { const t = $("link").value.trim(); if (!t) return $("link").focus(); launch(google(t)); toast("If a result stays blank, that site blocks it. Right-click it and open a new tab"); };
/* the key left of 1 works on any keyboard layout */
addEventListener("keydown", e => { if (e.code !== "Backquote" || e.ctrlKey || e.altKey || e.metaKey || $("game").open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.id !== "link") return; e.preventDefault(); const up = !box2.hidden && !isMini() && !box2.classList.contains("dock"); panel(!up); if (!up) $("link").focus(); });
$("droptube").onclick = () => { stop(); S.tubes.splice(idx(), 1); temp = null; S.song = "s0"; tryNo = 0; save(); menu(); label(); };
async function start() {
  playing = true; label();
  try {
    if (files.length) { if (!audio.src) audio.src = URL.createObjectURL(files[fi]); await audio.play(); }
    else if (isWeb()) { show(); label(); }
    else if (isSong()) await song();
    else { if (!ac) setup(); ac.resume(); next = ac.currentTime + .05; clearInterval(timer); timer = setInterval(tick, 100); wet(loop().rain); }
    level();
  } catch (e) { if (e.name !== "AbortError") { stop(); toast(e.message === "blocked" ? "YouTube is blocked here. Pick a quiet loop or your own file" : "This browser could not play the sound"); } }
}
function stop() { audio.pause(); clearInterval(timer); if (ac) { wet(false); ac.suspend(); } if (yt && yt.pauseVideo) yt.pauseVideo(); clear(); playing = false; label(); }
$("play").onclick = () => { if (playing) stop(); else start(); };
$("vol").oninput = e => { S.vol = +e.target.value; level(); save(); };
$("track").onchange = e => { const was = playing; stop(); files = []; audio.removeAttribute("src"); $("own").value = ""; S.song = e.target.value; temp = null; tryNo = fails = step = 0; save(); label(); if (was) start(); };
$("own").onchange = e => { stop(); files = [...e.target.files]; temp = null; fi = 0; audio.removeAttribute("src"); if (files.length) start(); };
audio.onended = () => { URL.revokeObjectURL(audio.src); fi = (fi + 1) % files.length; audio.src = URL.createObjectURL(files[fi]); start(); };
/* small screen: stays over the board, can be dragged and resized */
const W = [260, 380, 560], isMini = () => box2.classList.contains("mini");
function put() { if (!isMini() || !S.spot) { box2.style.left = box2.style.top = box2.style.right = box2.style.bottom = ""; return; } const x = Math.max(8, Math.min(innerWidth - box2.offsetWidth - 8, S.spot[0])), y = Math.max(8, Math.min(innerHeight - box2.offsetHeight - 8, S.spot[1])); Object.assign(box2.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" }); }
function panel(open, small) { const mini = !open && isMedia() && (playing || small); box2.classList.remove("dock"); box2.classList.toggle("mini", mini); box2.hidden = !open && !mini; box2.style.setProperty("--w", W[S.size] + "px"); $("musicbtn").setAttribute("aria-expanded", open); if (open) view(false); put(); }
$("shrink").onclick = () => panel(false, true);
$("size").onclick = () => { S.size = ((+S.size || 0) + 1) % 3; save(); panel(false, true); };
/* Hide parks the player under the page, like any embedded video, so it keeps playing and covers nothing */
$("shut").onclick = () => { panel(false, true); box2.classList.remove("mini"); box2.classList.add("dock"); put(); label(); toast("Still playing. Pause is at the top, the video is at the bottom of the page"); };
$("quick").onclick = () => playing ? stop() : start();
$("grip").onpointerdown = e => { if (!isMini() || e.target.closest("button")) return; const r = box2.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, g = $("grip"); g.setPointerCapture(e.pointerId); $("yt").style.pointerEvents = $("web").style.pointerEvents = "none"; g.onpointermove = m => { S.spot = [m.clientX - dx, m.clientY - dy]; put(); }; g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; $("yt").style.pointerEvents = $("web").style.pointerEvents = ""; save(); }; };
addEventListener("resize", put);
const view = open => { $("view").hidden = !open; $("viewbtn").setAttribute("aria-expanded", open); };
$("musicbtn").onclick = () => panel(box2.hidden || isMini() || box2.classList.contains("dock"));
$("viewbtn").onclick = () => { const o = $("view").hidden; if (o && !box2.classList.contains("dock")) panel(false); view(o); };

/* ---------- moving background ---------- */
const bg = $("bg");
bg.muted = true; bg.onplay = bg.onpause = () => { $("still").textContent = bg.paused ? "Play video" : "Pause video"; bg.classList.toggle("still", S.still); };
const film = on => { if (on) { if (!bg.src) bg.src = innerWidth > 900 ? "background.mp4" : "background-small.mp4"; bg.play().catch(() => {}); } else bg.pause(); };
$("still").onclick = () => { S.still = !bg.paused; bg.classList.toggle("still", S.still); film(bg.paused); save(); };
/* some browsers hold autoplay until the first tap, or pause it in the background */
const nudge = () => { if (!S.still && bg.paused) film(true); };
addEventListener("pointerdown", nudge); addEventListener("keydown", nudge); document.addEventListener("visibilitychange", () => document.hidden || nudge());
const shade = () => document.documentElement.style.setProperty("--a", Math.min(95, Math.max(25, +S.solid || 50)) / 100);
$("solid").oninput = e => { S.solid = +e.target.value; shade(); save(); };

/* ---------- Rate call: judge an offer ---------- */
let q, n = 0, right = 0, streak = 0;
function ask() {
  let l; do l = lanes[Math.floor(Math.random() * lanes.length)]; while (l.m < 250 || l.m > 1800);
  const [lo, hi] = [[.68, .84], [.93, 1.02], [1.1, 1.3]][Math.floor(Math.random() * 3)], pay = Math.round(l.v * (lo + Math.random() * (hi - lo)) / 50) * 50; q = { l, pay, word: verdict(pay / l.v - 1)[0] };
  $("quiz").innerHTML = `<p class="dim">Offer ${n + 1} of 10. ${right} right, best ${S.best} of 10.</p><h2 style="margin-top:8px">${l.a.name} to ${l.b.name}</h2><p style="font-size:20px"><b>${usd(pay)}</b> for ${num(l.m)} miles, dry van</p><p class="dim">Work out the rate per mile, then answer the broker.</p><div class="bar" style="margin-top:12px"><button data-a="Good load">Take it</button><button data-a="Average load">Negotiate</button><button data-a="Bad load">Pass</button></div>`;
}
$("quiz").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; if (b.dataset.next) { if (n >= 10) { n = right = 0; } return ask(); }
  const ok = b.dataset.a === q.word, { l, pay } = q; n++; if (ok) right++; const end = n >= 10; if (end && right > S.best) { S.best = right; save(); }
  $("quiz").innerHTML = `<h2 class="${ok ? "go" : "no"}">${ok ? "Right" : "Not this time"}</h2><p style="margin-top:8px">${usd(pay)} is ${pm$(pay / l.m)} a mile. The market is about ${pm$(l.pm)}, or ${usd(l.v)}. The answer was ${{ "Good load": "take it", "Average load": "negotiate", "Bad load": "pass" }[q.word]}.</p><p class="dim">${STATES[l.b.st][0]} is ${l.mk === "Average" ? "an average" : "a " + l.mk.toLowerCase()} market for the next load.</p>${end ? `<p><b>${right} of 10.</b> ${right >= 8 ? "You are ready for the phones." : right >= 5 ? "Close. Watch the short hauls, they pay more per mile." : "Look through the board and try again."}</p>` : ""}<div class="bar" style="margin-top:12px"><button class="main" data-next="1">${end ? "Play again" : "Next offer"}</button></div>`;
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
  S.tubes = S.tubes.filter(x => x && typeof x.name === "string" && (x.id || x.list || /^https:/.test(x.embed))); if (!/^(s[0-5]|t[0-2]|u\d+)$/.test(S.song) || mine() && !cur()) S.song = "s0"; if (!W[S.size]) S.size = 1;
  $("vol").value = S.vol; menu(); $("solid").value = S.solid; shade(); label(); bg.classList.toggle("still", S.still); if (!S.still) film(true); else $("still").textContent = "Play video";
};
if (window.boardReady) begin(); else addEventListener("board-ready", begin);
}
