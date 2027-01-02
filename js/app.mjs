// Same Word: the page. Home (online room or one phone), the lobby, the table (both modes), settings.
// The rules live in words.mjs and game.mjs; the online room is the shared kit js/online.js,
// loaded only when someone opens a room or comes back to one.
import { game, MIN_PLAYERS, MAX_PLAYERS } from "./game.mjs";
import { wordKey, needFor, wordProblem, groupWords, cleanWord, MAX_LEN } from "./words.mjs";
import { shownRound, closeness, beatsBest, shareText, revealStep } from "./table.mjs";
import { backButton, panels, askHTML } from "./back.mjs";

const FX = window.FX, Profile = window.Profile;
const ONLINE_URL = "./online.js?v=8cf0e991";   // node _online/tools/stamp.mjs
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const BUILD = (document.querySelector("script[data-version]") || { dataset: {} }).dataset.version || "0";
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

// ------------------------------------------------------------------ storage (always try/catch)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const SET_DEF = { players: 4, names: [], need: null, netName: "" };
const settings = Object.assign({}, SET_DEF, store.get("sameword:settings", {}));
settings.players = clamp(settings.players, MIN_PLAYERS, MAX_PLAYERS, 4);
if (!Array.isArray(settings.names)) settings.names = [];
const saveSettings = () => store.set("sameword:settings", settings);

// best rounds per group of names (both modes)
const groupKey = (names) => names.map((n) => wordKey(n) || n.toLowerCase()).sort().join("|");
function bestFor(names) { const b = store.get("sameword:best", {}); return b[groupKey(names)] || null; }
function saveBest(names, rounds) { const b = store.get("sameword:best", {}), k = groupKey(names); if (!b[k] || rounds < b[k]) { b[k] = rounds; store.set("sameword:best", b); } }

// ------------------------------------------------------------------ state
// L = the one-phone game { s, gid, shown }; NET = the online room (kit) and its last snapshot.
let L = null, tab = "play", home = "home", uncovered = -1, err = "", counting = 0, countTimer = null, shownKey = "";
const NET = { room: null, loading: null, snap: null, busy: false, joining: false, msg: "" };
const saveLocal = () => { if (L) store.set("sameword:game", L); };
const netOn = () => !!(NET.snap && ["lobby", "joining", "playing", "finished"].includes(NET.snap.status));
const netPlaying = () => !!(NET.snap && (NET.snap.status === "playing" || NET.snap.status === "finished") && NET.snap.pub);

// The table as both modes see it.
function view() {
  if (netPlaying()) {
    const s = NET.snap, p = s.pub;
    return { mode: "online", p, me: s.mySeat, myWord: (s.mine && s.mine.word) || null, code: s.code, key: "n:" + s.code };
  }
  if (L) return { mode: "local", p: game.publicView(L.s), me: -1, myWord: null, code: "", key: "l:" + L.gid };
  return null;
}
const namesOf = (p) => p.people.map((i) => p.names[i]);

// ------------------------------------------------------------------ one phone
function startLocal() {
  const n = settings.players, seats = [];
  for (let i = 0; i < n; i++) seats.push({ kind: "human", name: (settings.names[i] || "").trim().slice(0, 12) || "Player " + (i + 1) });
  L = { s: game.setup(n, { need: settings.need }, Math.random, seats), gid: Date.now().toString(36), shown: 0 };
  uncovered = -1; err = ""; saveLocal(); renderPlay();
}
function quitLocal() {
  if (Profile && L && !L.s.won) { try { Profile.abandon("g"); } catch (e) { /* ignore */ } }
  L = null; uncovered = -1; store.del("sameword:game"); closeSheet(); setTab("play");
}

// ------------------------------------------------------------------ online (the shared kit)
function loadNet() {
  if (NET.room) return Promise.resolve(NET.room);
  if (!NET.loading) NET.loading = import(ONLINE_URL).then((m) => {
    const r = m.createOnline({ game, gameId: "same-word", botDelayMs: 800 });
    r.on("change", onSnap);
    r.on("error", (m2) => toast(typeof m2 === "string" ? m2 : (m2 && m2.message) || "Online error"));
    NET.room = r; return r;
  }).catch((e) => { NET.loading = null; throw e; });
  return NET.loading;
}
function onSnap(s) {
  const was = NET.snap; NET.snap = s;
  if (["none", "closed", "left"].includes(s.status)) {
    if (s.status === "closed" && Profile) { try { Profile.cancel("online"); } catch (e) { /* ignore */ } }
    if (was && was.status !== s.status && (was.status === "playing" || was.status === "lobby")) toast(s.status === "closed" ? "The room was closed." : "You left the room.");
    NET.snap = null; home = "home";
  }
  if (tab === "play") renderPlay(); else if (tab === "settings") renderSettings();
}
async function netGo(kind) {
  if (NET.busy) return;
  const name = (($("#netName") || {}).value || "").trim().slice(0, 12) || (Profile && Profile.name) || "Player";
  settings.netName = name; saveSettings();
  const code = (($("#netCode") || {}).value || "").trim().toUpperCase();
  if (kind === "join" && !/^([0-9]{2}|[A-Z0-9]{4,8})$/.test(code.replace(/[^A-Z0-9]/g, ""))) { NET.msg = "Type the room code."; renderPlay(); return; }
  NET.busy = true; NET.joining = kind === "join"; NET.msg = ""; renderPlay();
  let r;
  try {
    const o = await loadNet();
    r = kind === "create"
      ? await o.createRoom({ name, seats: ["human"].concat(Array(MAX_PLAYERS - 1).fill("empty")), options: { need: null, turnTimeoutSec: 0 } })
      : !NET.joining ? { ok: false, left: true } : await o.joinRoom(code, name);   // called off while the kit was loading
  } catch (e) { r = { ok: false, message: "Online play couldn't load. Check your internet and try again." }; }
  NET.busy = NET.joining = false;
  if (!r.ok && !r.left) NET.msg = r.message || "That didn't work. Try again.";   // left = went away before the host answered
  renderPlay();
}
// "Find players" (shared kit): lists rooms waiting for players; a tap types the code and presses Join.
// Wired the first time the online form shows (online.js loads then; Firebase only when it's used).
let findWired = false;
function wireFind() {
  if (findWired) return;
  findWired = true;
  import(ONLINE_URL).then((m) => m.findPlayers({ online: loadNet, code: "#netCode", join: '[data-act="netjoin"]', create: '[data-act="netcreate"]' }))
    .catch(() => { findWired = false; });
}
async function netAct(a) {
  if (!NET.room) return;
  const r = await NET.room.act(a);
  if (!r.ok && r.message) toast(r.message);
}
const goHome = () => { if (NET.joining) netLeave(); else { home = "home"; renderPlay(); } };   // Back also calls off a join in progress
function netLeave() {
  if (NET.joining) NET.busy = NET.joining = false;   // the form can be used again at once
  if (Profile && netPlaying() && !NET.snap.pub.won) { try { Profile.abandon("online"); } catch (e) { /* ignore */ } }
  const r = NET.room; NET.snap = null; home = "home";
  if (r) r.leave();
  closeSheet(); setTab("play");
}

// ------------------------------------------------------------------ game log (profile kit)
const LOG = { scoreName: "Rounds", low: true, par: false, roundsName: "Rounds", note: "" };
const recorded = () => store.get("sameword:rec", []);
function logSync(v) {
  if (!Profile) return;
  try {
    if (!v) { Profile.settle(false); return; }
    const p = v.p, key = v.key + ":" + p.gameNo, slot = v.mode === "online" ? "online" : "g";
    if (p.won) return;
    Profile.begin({ key, slot, mode: v.mode === "online" ? "online" : "friends", players: p.people.length, seat: null, variant: `${p.need} of ${p.people.length} must match`, challenge: false });
  } catch (e) { /* stats never break the game */ }
}
function recordWin(v) {
  const p = v.p, key = v.key + ":" + p.gameNo, rounds = p.trail.length;
  saveBest(namesOf(p), rounds);
  const done = recorded(); if (done.includes(key)) return;
  store.set("sameword:rec", done.concat([key]).slice(-40));
  if (!Profile) return;
  try {
    Profile.begin({ key, slot: v.mode === "online" ? "online" : "g", mode: v.mode === "online" ? "online" : "friends", players: p.people.length, seat: null, variant: `${p.need} of ${p.people.length} must match`, challenge: false });
    Profile.recordResult({ mode: v.mode === "online" ? "online" : "friends", won: true, score: rounds,
      extra: { rounds, players: p.people.length },
      log: { slot: v.mode === "online" ? "online" : "g", players: p.people.length, rounds, score: rounds, variant: `${p.need} of ${p.people.length} must match` } });
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------ moves
function lockWord() {
  const v = view(); if (!v) return;
  const inp = $("#word"), w = cleanWord(inp ? inp.value : "");
  const why = wordProblem(w, v.p.used);
  if (why) { err = why; renderGame(true); FX && FX.play("error"); return; }
  err = "";
  if (v.mode === "online") { netAct({ t: "word", w }); FX && FX.play("place"); return; }
  const seat = uncovered;
  if (seat < 0 || !game.toAct(L.s).includes(seat)) return;
  try { L.s = game.apply(L.s, seat, { t: "word", w }, Math.random); } catch (e) { err = e.message; renderGame(true); return; }
  uncovered = -1; FX && FX.play("place"); saveLocal(); renderGame();
}
function playAgain() {
  const v = view(); if (!v || !v.p.won) return;
  if (v.mode === "online") { netAct({ t: "again", g: v.p.gameNo }); return; }
  L.s = game.apply(L.s, L.s.people[0], { t: "again", g: L.s.gameNo }, Math.random);
  L.shown = 0; uncovered = -1; err = ""; saveLocal(); renderGame();
}

// ------------------------------------------------------------------ the 3-2-1 before a reveal
function checkReveal(v) {
  const sk = v.key + ":" + v.p.gameNo, n = v.p.trail.length;
  if (shownKey !== sk) {   // a new table (or a reload): show what's there, no count
    shownKey = sk; clearInterval(countTimer); counting = 0; seen = n; return;
  }
  if (n > seen && !counting) {
    counting = 3; FX && FX.play("tick");
    countTimer = setInterval(() => {
      counting--;
      if (counting <= 0) { clearInterval(countTimer); counting = 0; seen = (view() || { p: { trail: [] } }).p.trail.length; afterReveal(); }
      else FX && FX.play("tick");
      renderGame();
    }, 650);
  } else if (n < seen) seen = n;
}
let seen = 0;
// After the 3-2-1 the cards turn over one at a time (a flip sound each); the result comes after the last.
const R = { key: "", t0: 0, step: 0, cards: 0, doneT: 0, newBest: "", timer: null };
const revKey = (v) => v.key + ":" + v.p.gameNo + ":" + v.p.trail.length;
const revealEnd = () => R.t0 + R.step * Math.max(0, R.cards - 1) + 450;
const revealing = (v) => R.key === revKey(v) && Date.now() < revealEnd();
const calm = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
function afterReveal() {
  const v = view(); if (!v) return;
  const p = v.p, last = p.trail.at(-1); if (!last) return;
  const cards = groupWords(last.words).length + last.words.filter((w) => w === "").length;
  const won = p.won && !!last.win, prev = won ? bestFor(namesOf(p)) : null;   // the best before this win is saved
  clearTimeout(R.timer);
  Object.assign(R, { key: revKey(v), t0: Date.now(), step: calm() ? 0 : revealStep(cards), cards, doneT: 0 });
  for (let k = 0; k < cards; k++) setTimeout(() => FX && FX.play("cardFlip"), k * R.step);
  R.timer = setTimeout(() => {
    R.doneT = Date.now();
    if (won) {
      R.newBest = beatsBest(prev, p.trail.length) ? R.key : "";
      recordWin(v);
      FX && FX.play("ding"); setTimeout(() => FX && FX.celebrate({ kind: R.newBest ? "big" : "win" }), 150);
    }
    renderGame();
  }, Math.max(0, revealEnd() - Date.now()));
}
async function shareWin() {
  const v = view(), text = v ? shareText(v.p, location.origin + location.pathname) : "";
  if (!text) return;
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast("Copied. Paste it to your friends."); } catch (e) { toast("Sharing doesn't work in this browser."); }
}

// ------------------------------------------------------------------ home
function renderHome() {
  const n = settings.players, need = needFor(n, settings.need);
  const names = `<div class="names">${Array.from({ length: n }, (_, i) => `<input class="txt" data-name="${i}" maxlength="12" placeholder="Player ${i + 1}" value="${esc(settings.names[i] || "")}" aria-label="Name of player ${i + 1}">`).join("")}</div>`;
  $("#v-play").innerHTML = `<div class="setup">
    <div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Same Word</h1></div>
    <p class="tag">Say a word at once. Link them until you match.</p>
    <button class="btn big warm" data-act="online">Online: your own phones<span class="sub">apart or in the same room</span></button>
    <div class="lbl-row"><span class="label">Together: one phone</span><button class="q" data-act="rules" aria-label="How to play">?</button></div>
    <div class="set-grid">
      <div class="stepper"><span>Players</span><div class="row"><button class="btn small" data-step="players" data-d="-1" aria-label="Fewer players" ${n <= MIN_PLAYERS ? "disabled" : ""}>−</button><b class="num">${n}</b><button class="btn small" data-step="players" data-d="1" aria-label="More players" ${n >= MAX_PLAYERS ? "disabled" : ""}>+</button></div></div>
      <div class="stepper"><span>Match</span><div class="row"><button class="btn small" data-step="need" data-d="-1" aria-label="Fewer must match" ${need <= 2 ? "disabled" : ""}>−</button><b class="num">${need}</b><button class="btn small" data-step="need" data-d="1" aria-label="More must match" ${need >= n ? "disabled" : ""}>+</button></div></div>
    </div>
    <div class="muted small" style="text-align:center">${need} of ${n} must say the same word</div>
    ${names}
    <button class="btn big primary" data-act="local">Start<span class="sub">pass the phone around</span></button>
    <div class="links"><button class="btn small ghost" data-act="rules">How to play</button><button class="btn small ghost pf-open" data-act="stats">${Profile ? Profile.avatarSVG(Profile.avatar, 22) : ""}My stats</button></div>
  </div>`;
}
function renderOnlineHome() {
  const s = NET.snap, nm = settings.netName || (Profile && Profile.name) || "";
  let body;
  if (s && s.status === "joining") {
    body = `<p class="muted" style="text-align:center">${s.askingHost ? "Waiting for the host to let you in…" : "Joining " + esc(s.code) + "…"}</p>
      <button class="btn" data-act="netleave">Cancel</button>`;
  } else if (s && s.status === "lobby") {
    const ppl = s.seats.map((q, i) => ({ q, i })).filter((x) => x.q.kind === "human"), n = ppl.length, need = needFor(Math.max(2, n), (s.options || {}).need);
    const best = n >= 2 ? bestFor(ppl.map((x) => x.q.name)) : null;
    body = `<div class="label" style="text-align:center">Room code</div><div class="net-code" id="netCodeShow">${esc(s.code)}</div>
      <p class="muted small" style="text-align:center">Friends open this page, tap Online and type the code.</p>
      <div class="lbl-row"><span class="label">In the room · ${n}</span></div>
      <div class="net-people">${ppl.map((x) => `<span class="pchip${x.i === s.mySeat ? " me" : ""}"><i style="background:var(--good)"></i><span>${esc(x.q.name)}${x.q.isHost ? " · host" : ""}</span></span>`).join("")}</div>
      <div class="stepper"><span><b style="font-size:15px">${need} of ${Math.max(2, n)}</b> must match</span>${s.isHost ? `<div class="row"><button class="btn small" data-act="netneed" data-d="-1" aria-label="Fewer must match" ${need <= 2 ? "disabled" : ""}>−</button><button class="btn small" data-act="netneed" data-d="1" aria-label="More must match" ${need >= Math.max(2, n) ? "disabled" : ""}>+</button></div>` : ""}</div>
      ${best ? `<div class="muted small" style="text-align:center">Best for this group: ${plural(best, "round")}</div>` : ""}
      ${s.isHost ? `<button class="btn big warm" data-act="netstart" ${n >= 2 ? "" : "disabled"}>Start<span class="sub">${n >= 2 ? plural(n, "player") : "waiting for 1 more"}</span></button>` : `<p class="muted" style="text-align:center">Waiting for the host to start.</p>`}
      <button class="btn small ghost" data-act="netleave">Leave</button>`;
  } else {
    body = `<p class="muted small" style="text-align:center">Everyone plays on their own phone, 2 to 8 players.</p>
      <input type="text" class="txt" id="netName" maxlength="12" placeholder="Your name" autocomplete="nickname" value="${esc(nm)}">
      <button class="btn big warm" data-act="netcreate" ${NET.busy ? "disabled" : ""}>Make a room</button>
      <div class="row"><input type="text" class="txt grow" id="netCode" maxlength="5" placeholder="Room code" autocapitalize="characters" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:.12em">
      <button class="btn primary" data-act="netjoin" ${NET.busy ? "disabled" : ""}>Join</button></div>
      ${NET.busy ? `<p class="muted small" style="text-align:center">Connecting…</p>` : ""}
      ${NET.msg ? `<p class="bad small" style="text-align:center">${esc(NET.msg)}</p>` : ""}
      <button class="btn small ghost" data-act="home">Back</button>`;
  }
  $("#v-play").innerHTML = `<div class="setup"><div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Same Word</h1></div>${body}</div>`;
  if ($("#netCode")) wireFind();
}

// ------------------------------------------------------------------ the table
// anim = the card-by-card reveal in progress ({ el: ms since it began, step }), or null = show them still.
function groupsHTML(words, names, win, need, anim) {
  const gs = groupWords(words);
  const out = (words || []).map((w, i) => (w === "" ? i : -1)).filter((i) => i >= 0);
  const d = (k) => (anim ? ` style="animation-delay:${k * anim.step - anim.el}ms"` : "");
  return gs.map((g, k) => `<div class="grp${g.key === win ? " win" : g.seats.length > 1 ? " multi" : ""}" data-n="×${g.seats.length}"${d(k)}><span class="w">${esc(g.word)}</span><span class="who">${g.seats.map((i) => esc(names[i])).join(", ")}</span></div>`).join("")
    + out.map((i, k) => `<div class="grp out"${d(gs.length + k)}><span class="w">sat out</span><span class="who">${esc(names[i])}</span></div>`).join("");
}
function trailHTML(p, upto) {
  const rows = p.trail.slice(0, upto).map((t, r) => {
    const gs = groupWords(t.words);
    return `<div class="tr"><span class="n">R${r + 1}</span><span class="ws">${gs.map((g) => `<span class="${g.key === t.win ? "win" : g.seats.length > 1 ? "m" : ""}">${esc(g.word)}${g.seats.length > 1 ? " ×" + g.seats.length : ""}</span>`).join("")}</span></div>`;
  }).reverse().join("");
  return rows || `<div class="empty">The rounds will show here.</div>`;
}
function renderGame(keepInput) {
  const v = view(); if (!v) return renderPlay();
  const p = v.p, names = p.names, nP = p.people.length;
  checkReveal(v); logSync(v);
  const rev = !counting && revealing(v), hold = counting || rev;   // hold = the newest round isn't fully shown yet
  const upto = counting ? p.trail.length - 1 : p.trail.length, last = upto > 0 ? p.trail[upto - 1] : null;
  const won = p.won && !hold, best = Math.min(...[bestFor(namesOf(p)), p.best].filter((x) => x != null));
  const bestTxt = Number.isFinite(best) && !(hold && p.won) ? `Best: ${plural(best, "round")}` : "";
  const popIn = R.key === revKey(v) && Date.now() - R.doneT < 900 ? " pop-in" : "";
  // ---- the stage
  let stage;
  if (counting) stage = `<div class="count" data-c="${counting}">${counting}</div><div class="hint">Say it together…</div>`;
  else if (!last) stage = `<div class="hint"><b style="color:var(--text);font-size:17px">Round 1: any word</b><br>Type a word in secret. All words show at once.</div>`;
  else {
    const close = closeness(last.words, p.need);
    stage = `<div class="groups${groupWords(last.words).length > 4 ? " many" : ""}${rev ? " flip" : ""}">${groupsHTML(last.words, names, rev ? null : last.win, p.need, rev ? { el: Date.now() - R.t0, step: R.step } : null)}</div>`
      + (rev ? `<div class="hint">&nbsp;</div>`
        : won ? `<div class="result win${popIn}">Same word in ${plural(p.trail.length, "round")}!</div>`
          + `<div class="row win-row">${R.newBest === revKey(v) ? `<span class="newbest${popIn}">New best!</span>` : bestTxt ? `<span class="muted small">${bestTxt}</span>` : ""}<button class="btn small" data-act="share">Share</button></div>`
        : (close.near ? `<div class="near${popIn}">So close! ${close.top} of ${p.need}</div>` : "") + `<div class="hint">Now one word that links these.</div>`);
  }
  // ---- who is in
  const lockedSeats = p.people.filter((_, k) => p.locked[k]);
  const who = won ? "" : p.people.map((i, k) => `<span class="pchip${p.locked[k] ? " in" : ""}${i === v.me ? " me" : ""}"><i></i><span>${esc(names[i])}</span></span>`).join("");
  // ---- typing
  let say, phase;
  const input = (label) => `<div class="say"><input class="txt grow" id="word" type="text" maxlength="${MAX_LEN}" placeholder="${label}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" aria-label="Your word"><button class="btn big warm" data-act="lock">Lock in</button></div>`;
  if (won) {
    phase = "You matched!";
    say = `<div class="cover"><button class="btn big warm" data-act="again">Play again<span class="sub">same players</span></button><button class="btn big" data-act="${v.mode === "online" ? "netleave" : "quit"}">Done</button></div>`;
  } else if (hold) {
    phase = "Revealing…"; say = `<div class="say"><div class="wait">…</div></div>`;
  } else if (v.mode === "online") {
    const mineLocked = v.myWord != null || (v.me >= 0 && lockedSeats.includes(v.me));
    const waitFor = p.people.filter((i, k) => !p.locked[k] && i !== v.me).map((i) => names[i]);
    if (v.me < 0 || !p.people.includes(v.me)) { phase = "Watching"; say = `<div class="say"><div class="wait">Watching this room</div></div>`; }
    else if (mineLocked) { phase = "Locked in"; say = `<div class="say"><div class="wait"><span>You said <b>${esc(v.myWord || "…")}</b>${waitFor.length ? ` · waiting for ${esc(waitFor.slice(0, 3).join(", "))}${waitFor.length > 3 ? " +" + (waitFor.length - 3) : ""}` : ""}</span></div></div>`; }
    else { phase = last ? "Link the words" : "Any word"; say = input(last ? "A word that links them" : "Any word"); }
  } else {
    const next = p.people.filter((_, k) => !p.locked[k]);
    if (uncovered >= 0 && next.includes(uncovered)) { phase = names[uncovered] + "'s word"; say = input(esc(names[uncovered]) + ": " + (last ? "a linking word" : "any word")); }
    else { uncovered = -1; const nx = next[0]; phase = `${lockedSeats.length} of ${nP} in`; say = `<div class="cover"><button class="btn big primary" data-act="uncover" data-seat="${nx}">Pass to ${esc(names[nx])}<span class="sub">tap when only ${esc(names[nx])} can see</span></button></div>`; }
  }
  // keep what someone is typing across a redraw
  const old = $("#word"), keep = old ? { v: old.value, f: document.activeElement === old } : null;
  $("#v-play").innerHTML = `<div class="game">
    <div class="topbar"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><span class="rnd">Round<b>${shownRound(p, hold)}</b></span><span class="phase">${esc(phase)}</span>${v.code ? `<span class="code-tag">${esc(v.code)}</span>` : ""}<span class="need" title="How many must say the same word">${p.need} of ${nP} match</span><button class="q" data-act="rules" aria-label="How to play">?</button></div>
    <div class="stage" aria-live="polite">${stage}</div>
    <div class="who-row${nP > 4 ? " many" : ""}">${who}</div>
    ${say}
    <div class="say-err" role="alert">${esc(err)}</div>
    <div class="trail-wrap"><div class="row"><span class="label grow">Trail</span>${bestTxt && !won ? `<span class="muted small">${bestTxt}</span>` : ""}</div><div class="trail">${trailHTML(p, hold ? p.trail.length - 1 : upto)}</div></div>
  </div>`;
  const inp = $("#word");
  if (inp && keep && (keepInput || keep.v)) { inp.value = keep.v; if (keep.f) inp.focus(); }
  else if (inp && v.mode === "local") inp.focus();
}
function renderPlay() {
  if (netPlaying() || L) { if (netPlaying()) home = "home"; return renderGame(); }
  logSync(null);
  if (home === "online" || netOn()) renderOnlineHome(); else renderHome();
}

// ------------------------------------------------------------------ settings
function renderSettings() {
  const inGame = netPlaying() || netOn() || (L && !L.s.won) || L;
  $("#v-settings").innerHTML = `<div class="page settings">
    <span class="label">Sound and motion</span><div id="fxset"></div>
    <span class="label">More</span>
    <div class="row wrap"><button class="btn small" data-act="rules">How to play</button><button class="btn small pf-open" data-act="stats">${Profile ? Profile.avatarSVG(Profile.avatar, 22) : ""}My stats</button><a class="btn small" href="../">All games</a></div>
    ${netOn() ? `<button class="btn danger" data-act="netleave">Leave the room</button>` : inGame ? `<button class="btn danger" data-act="quit">Quit this game</button>` : ""}
    <span class="muted small">Build ${esc(BUILD)}</span>
  </div>`;
  if (FX && FX.renderSettings) FX.renderSettings($("#fxset"));
}

// ------------------------------------------------------------------ sheets, pop-ups, toast
function openSheet(html) {
  closeSheet();
  const b = document.createElement("div"); b.className = "sheet-back"; b.innerHTML = `<div class="bsheet" role="dialog" aria-modal="true">${html}</div>`;
  b.addEventListener("click", (e) => { if (e.target === b) closeSheet(); });
  document.body.appendChild(b);
}
function closeSheet() { const b = $(".sheet-back"); if (b) b.remove(); }
let popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
function openPop(btn, text) {
  closePop();
  popEl = document.createElement("div"); popEl.className = "pop"; popEl.textContent = text; document.body.appendChild(popEl);
  const r = btn.getBoundingClientRect(), w = popEl.offsetWidth, hh = popEl.offsetHeight;
  popEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  popEl.style.top = (r.bottom + hh + 12 > innerHeight ? Math.max(8, r.top - hh - 8) : r.bottom + 8) + "px";
}
let toastT = null;
function toast(msg) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }

function openRules() {
  openSheet(`<div class="row"><h3 class="grow">How to play</h3><button class="btn small" data-act="close">Close</button></div>
    <p>Everyone types one word in secret. When all are in, the words show at the same time.</p>
    <p>Next round, everyone types one word that links the words just shown. Keep going until enough of you say the same word. You all win together, in as few rounds as you can.</p>
    <h4>How many must match</h4><p>Everyone but one, and at least 2: 2 players both, 3 players 2, 4 players 3, and so on. You can change it before you start.</p>
    <h4>Rules</h4><ul><li>No word may be said twice in one game.</li><li>Capitals, spaces, punctuation, accents and simple plurals (cat, cats) don't matter.</li><li>Nothing else counts as the same: snowman and snowmen are different.</li></ul>
    <h4>Two ways to play</h4><p><b>Online: your own phones.</b> One player makes a room, friends join with Find players or its code. Words are typed and shown on every phone, so it works apart too. <b>Together: one phone.</b> Pass it round; each player types while the others look away.</p>`);
}

// ------------------------------------------------------------------ tabs + events
function setTab(t) {
  tab = t; closePop();
  document.querySelectorAll("#tabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + t));
  if (t === "play") renderPlay(); else renderSettings();
}
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-pop]");
  if (q) { e.stopPropagation(); if (popEl && popEl._for === q) { closePop(); return; } openPop(q, q.dataset.pop); popEl._for = q; return; }
  closePop();
  const tb = e.target.closest("#tabs [data-tab]"); if (tb) { setTab(tb.dataset.tab); return; }
  const st = e.target.closest("[data-step]");
  if (st) {
    const d = +st.dataset.d;
    if (st.dataset.step === "players") settings.players = clamp(settings.players + d, MIN_PLAYERS, MAX_PLAYERS, 4);
    else settings.need = clamp(needFor(settings.players, settings.need) + d, 2, settings.players, null);
    if (settings.need != null && settings.need === needFor(settings.players)) settings.need = null;   // back to the default
    saveSettings(); renderHome(); return;
  }
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === "rules") openRules();
  else if (a === "close") closeSheet();
  else if (a === "stats") Profile && Profile.openPanel();
  else if (a === "online") { home = "online"; NET.msg = ""; renderPlay(); }
  else if (a === "home") goHome();
  else if (a === "local") startLocal();
  else if (a === "netcreate") netGo("create");
  else if (a === "netjoin") netGo("join");
  else if (a === "netleave") netLeave();
  else if (a === "netstart") { NET.room.start().then((r) => { if (!r.ok) toast(r.message); }); }
  else if (a === "netneed") {
    const s = NET.snap, n = Math.max(2, s.seats.filter((x) => x.kind === "human").length), cur = needFor(n, (s.options || {}).need);
    NET.room.setOptions(Object.assign({}, s.options, { need: clamp(cur + +b.dataset.d, 2, n, null) })).then((r) => { if (!r.ok) toast(r.message); });
  }
  else if (a === "uncover") { uncovered = +b.dataset.seat; err = ""; renderGame(); }
  else if (a === "lock") lockWord();
  else if (a === "again") playAgain();
  else if (a === "share") shareWin();
  else if (a === "quit") quitLocal();
});
document.addEventListener("input", (e) => {
  const n = e.target.closest("[data-name]"); if (n) { settings.names[+n.dataset.name] = n.value.slice(0, 12); saveSettings(); return; }
  if (e.target.id === "word" && err) { err = ""; const el = $(".say-err"); if (el) el.textContent = ""; }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closePop(); closeSheet(); }
  if (e.key === "Enter" && e.target.id === "word") { e.preventDefault(); lockWord(); }
  if (e.key === "Enter" && e.target.id === "netCode") { e.preventDefault(); netGo("join"); }
});

// ------------------------------------------------------------------ the phone's Back button
function askLeave() {
  if (NET.joining) netLeave();                       // Back while joining: call it off
  else if (netOn()) openSheet(askHTML("Leave the room?", "Leave", "netleave"));
  else if (L.s.won) quitLocal();
  else openSheet(askHTML("Quit this game?", "Quit", "quit"));
}
function wireBack() {
  backButton([
    ...panels({ Profile, closeSheet, tab: () => tab, setTab }),
    [() => L || netOn(), askLeave],
    [() => !L && !netOn() && home !== "home", goHome],
  ]);
}

// ------------------------------------------------------------------ boot
function boot() {
  if (FX) FX.init({ game: "same-word", accent: "#f0b354" });
  if (Profile) {
    Profile.init({
      game: "same-word", log: LOG, elo: false, draws: false,
      modes: { friends: { name: "One phone" }, online: { name: "Online" } },
      achievements: [
        { id: "first", title: "In sync", desc: "Match a word for the first time", test: (c) => c.stats.games >= 1 },
        { id: "quick", title: "Mind meld", desc: "Match in 3 rounds or fewer", test: (c) => !!c.last && c.last.extra.rounds <= 3 },
        { id: "crowd", title: "Crowd", desc: "Match with 6 or more players", test: (c) => !!c.last && c.last.extra.players >= 6 },
      ],
    });
  }
  const saved = store.get("sameword:game", null);
  if (saved && saved.s && saved.s.v === 1 && Array.isArray(saved.s.people)) L = saved; else store.del("sameword:game");
  if (Profile) { try { Profile.settle(!!L, "g"); } catch (e) { /* ignore */ } }
  setTab("play"); wireBack();
  // back into the room after a reload (loads the kit only if this browser was in one)
  try { if (localStorage.getItem("online.same-word")) loadNet().then((o) => o.resume()).catch(() => {}); } catch (e) { /* no storage */ }
  if (window.PWA) PWA.safeToReload = () => !netOn() && !counting && Date.now() > revealEnd() + 1000 && !$(".sheet-back") && (!L || L.s.won) && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input"));
  window.SameWord = { get L() { return L; }, get snap() { return NET.snap; }, get counting() { return counting; }, settings };
}
boot();
