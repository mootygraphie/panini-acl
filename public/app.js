/* ACL Sticker Album — application V1
   Moteur des cartes, de l'album et des échanges repris de Happy Monday (copie, adaptée).
   Tout ce qui compte (tirage, quiz, échanges, comptes) est validé par les fonctions serveur. */
(() => {
"use strict";
const VERSION = "V1 · 01/12/2026";
firebase.initializeApp({
  apiKey: "AIzaSyAXsNxsRb8BWbEJ52exEPXke3vD_gqWvV4",
  authDomain: "panini-acl.firebaseapp.com",
  databaseURL: "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "panini-acl",
  storageBucket: "panini-acl.firebasestorage.app",
  messagingSenderId: "812661188927",
  appId: "1:812661188927:web:7624d5ae18d3752bfc4b8a",
});
const auth = firebase.auth(), db = firebase.database(), fns = firebase.app().functions("europe-west1");
const call = (name, data) => fns.httpsCallable(name)(data || {}).then(r => r.data);

/* ═════════ langue ═════════ */
const LANGS = ["fr", "en", "de"];
let LANG = (() => { try { const l = localStorage.getItem("acl_lang"); if (LANGS.includes(l)) return l; } catch (e) {} const n = (navigator.language || "fr").slice(0, 2); return LANGS.includes(n) ? n : "fr"; })();
const t = (k, ...a) => { const v = (I18N[LANG] && I18N[LANG][k]) ?? I18N.fr[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const loc = o => (o && typeof o === "object") ? (o[LANG] || o.fr || o.en || o.de || "") : (o || "");
function setLang(l) {
  if (!LANGS.includes(l)) return;
  LANG = l; document.documentElement.lang = l;
  try { localStorage.setItem("acl_lang", l); } catch (e) {}
  if (UID) db.ref(`accounts/${UID}/lang`).set(l).catch(() => {});
  build(); COVER = null; renderAll();
}

/* ═════════ outils ═════════ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ini = n => String(n || "?").split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let OFFSET = 0;
const now = () => Date.now() + OFFSET;
const TZ = "Europe/Luxembourg";
const dayNum = (ms = now()) => { const s = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); return Math.round(Date.parse(s + "T00:00:00Z") / 864e5); };
const dateDay = s => (s ? Math.round(Date.parse(s + "T00:00:00Z") / 864e5) : null);
const isWork = d => { const w = new Date(d * 864e5).getUTCDay(); return w !== 0 && w !== 6; };
const fmtDay = d => new Intl.DateTimeFormat(LANG, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d * 864e5));
const fmtDate = ms => new Intl.DateTimeFormat(LANG, { day: "2-digit", month: "2-digit" }).format(new Date(ms));
function toast(msg) {
  let el = $("#toast"); if (!el) return;
  el.textContent = msg; el.classList.add("on");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 3400);
}
const errMsg = e => { const k = "err_" + String((e && e.message) || "").replace(/[^\w-]/g, ""); const m = t(k); return m === k ? t("err_generic") : m; };

/* ═════════ données ═════════ */
const DEF = { packsPerDay: 2, packSize: 5, cap: 10, welcome: 5, weekends: false, weights: { C: 1, R: .84, E: .45, L: .17, M: .063 }, seniority: { R: 2, E: 5, L: 10, M: 20 }, start: "", end: "", tradeMax: 3, tradeTtlH: 72 };
let UID = null, USER = null, ACC = null, CFG = { ...DEF }, SECS = {}, CARDS = {}, QUIZ = {}, ALLCOL = {}, PLAYERS = {}, TRADES = {}, QS = {}, ACHS = {}, ACCOUNTS = {};
let LOADED = new Set();
const REFS = [];
const isAdmin = () => ACC && (ACC.role === "admin" || ACC.role === "super");
const isSuper = () => ACC && ACC.role === "super";
const COL = () => (ALLCOL[UID] || {});
const myC = () => COL().c || {};

const RO = { M: -1, L: 0, E: 1, R: 2, C: 3 };
const RARS = ["M", "L", "E", "R", "C"];
const RL = r => t("rar_" + r);
let ALL = [], BYK = {}, SECLIST = [];
function rarOf(yr) {
  const s = { ...DEF.seniority, ...(CFG.seniority || {}) }, y = new Date().getFullYear() - (+yr || new Date().getFullYear());
  return y >= s.M ? "M" : y >= s.L ? "L" : y >= s.E ? "E" : y >= s.R ? "R" : "C";
}
function build() {
  SECLIST = Object.entries(SECS).map(([id, s]) => ({ id, ...s })).sort((a, b) => (a.ord || 0) - (b.ord || 0) || a.id.localeCompare(b.id));
  const order = Object.fromEntries(SECLIST.map((s, i) => [s.id, i]));
  ALL = Object.entries(CARDS).filter(([, c]) => c && c.active !== false && c.r && SECS[c.sec])
    .map(([id, c]) => ({ ...c, k: id, n: c.name || "?", role: loc(c.role), fam: c.fam || (SECS[c.sec] || {}).fam || "e", col: (SECS[c.sec] || {}).col || "#FCD900" }))
    .sort((a, b) => order[a.sec] - order[b.sec] || (a.ord || 99) - (b.ord || 99) || RO[a.r] - RO[b.r] || a.n.localeCompare(b.n));
  BYK = {}; ALL.forEach((c, i) => { c.no = i + 1; BYK[c.k] = c; });
  SECLIST.forEach(s => { s.items = ALL.filter(c => c.sec === s.id); });
}
const ownedN = () => ALL.filter(c => myC()[c.k]).length;
const hasQuiz = k => !!(QUIZ[k] && QUIZ[k].s && (QUIZ[k].s.fr || QUIZ[k].s.en || QUIZ[k].s.de));
const quizPending = () => ALL.filter(c => myC()[c.k] && hasQuiz(c.k) && !QS[c.k] && ACC && ACC.card !== c.k);

/* Crédit des paquets (même calcul que le serveur, pour l'affichage) */
function credit(pk, cfg, today) {
  const start = dateDay(cfg.start), end = dateDay(cfg.end), open = start == null || today >= start;
  const p = Object.assign({ stock: 0, day: today, bonus: 0, opened: 0, welcome: false }, pk || {});
  if (!pk) p.day = today;
  if (open && !p.welcome) { p.stock += cfg.welcome; p.welcome = true; }
  const last = end != null ? Math.min(today, end) : today;
  let add = 0;
  for (let d = Math.max(p.day + 1, last - 40); d <= last; d++) { if (start != null && d < start) continue; if (cfg.weekends || isWork(d)) add += cfg.packsPerDay; }
  if (add) p.stock = Math.max(p.stock, Math.min(cfg.cap, p.stock + add));
  return p;
}
const packInfo = () => credit(COL().pk, CFG, dayNum());
function nextCreditDay() {
  const start = dateDay(CFG.start), end = dateDay(CFG.end); let d = dayNum() + 1;
  for (let i = 0; i < 10; i++, d++) { if (end != null && d > end) return null; if ((start == null || d >= start) && (CFG.weekends || isWork(d))) return d; }
  return null;
}

/* ═════════ photos (chargées à la demande, mises en cache) ═════════ */
const PH = new Map(), PH_LOADING = new Set();
function hydratePhotos(root = document) {
  root.querySelectorAll("img[data-ph]:not([src])").forEach(img => {
    const id = img.dataset.ph;
    if (PH.has(id)) { if (PH.get(id)) img.src = PH.get(id); return; }
    if (PH_LOADING.has(id)) return;
    PH_LOADING.add(id);
    db.ref(`cardPhotos/${id}`).once("value").then(s => {
      PH.set(id, s.val() || ""); PH_LOADING.delete(id);
      if (s.val()) document.querySelectorAll(`img[data-ph="${CSS.escape(id)}"]:not([src])`).forEach(x => { x.src = s.val(); });
    }).catch(() => PH_LOADING.delete(id));
  });
}
new MutationObserver(() => { cancelAnimationFrame(hydratePhotos._r); hydratePhotos._r = requestAnimationFrame(() => hydratePhotos()); }).observe(document.getElementById("app"), { childList: true, subtree: true });

/* ═════════ cartes (gabarit Happy Monday) ═════════ */
const twinkles = r => r === "L" || r === "M" ? `<div class="twinkle">${[[12, 18, 0], [78, 10, .7], [86, 58, 1.3], [16, 70, 1.8], [52, 40, 1]].map(([x, y, d]) => `<i style="left:${x}%;top:${y}%;animation-delay:${d}s"></i>`).join("")}</div>` : "";
const gem = c => `<div class="gem">${c.r === "L" || c.r === "M" ? "★ " : c.r === "E" ? "◆ " : ""}${RL(c.r)}</div>`;
const photo = c => c.ph ? `<img class="pf-img" data-ph="${esc(c.k)}" alt="" decoding="async">` : "";
function years(c) { const y = new Date().getFullYear() - (+c.yr || 0); return c.yr ? Math.max(0, y) : ""; }
function frontHTML(c) {
  const sec = SECS[c.sec] || {};
  if (c.fam === "x") {
    return `<div class="face-in"><div class="art logo">${c.ph ? photo(c) : `<div class="emb"><b>ACL</b><small>${esc(c.yr || "")}</small></div>`}</div><div class="ovr"><b>★</b><span>ACL</span></div>
      <div class="strip" data-sub="${esc(c.role)}"><div class="nm"><i></i>${esc(c.n)}</div><div class="gsub">${esc(c.role)}</div></div>
      <div class="holo"></div>${twinkles(c.r)}</div>${gem(c)}`;
  }
  if (c.fam === "v") {
    return `<div class="face-in"><div class="art pf"><div class="gen"><span>🚗</span><small>${t("photo_soon")}</small></div>${photo(c)}</div><div class="ovr yr"><b>${esc(String(c.yr || "").slice(-2) ? "’" + String(c.yr).slice(-2) : "—")}</b><span>${t("model_year")}</span></div>
      <div class="strip" data-sub="${esc(c.role)}"><div class="nm"><i></i>${esc(c.n)}</div><div class="gsub">${esc(c.role)}</div></div>
      <div class="holo"></div>${twinkles(c.r)}</div>${gem(c)}`;
  }
  const y = years(c);
  return `<div class="face-in"><div class="art pf"><div class="gen"><span>${esc(ini(c.n))}</span><small>${esc(loc(sec.name))}</small></div>${photo(c)}</div>
    <div class="ovr${y === 0 ? " nw" : ""}"><b>${y === 0 ? t("new_short") : y}</b><span>${y === 0 ? t("arrived") : t("years_short")}</span></div>
    <div class="strip" data-sub="${esc(c.role)}"><div class="nm"><i></i>${esc(c.n)}</div><div class="gsub">${esc(c.role)}</div></div>
    <div class="holo"></div>${twinkles(c.r)}</div>${gem(c)}`;
}
function backHTML(c) {
  const sec = SECS[c.sec] || {}, mine = ACC && ACC.card === c.k;
  const q = mine ? t("quiz_own") : !hasQuiz(c.k) ? t("quiz_soon") : QS[c.k] ? (QS[c.k].ok ? "✓ " + t("quiz_right") : "✗ " + t("quiz_wrong")) : myC()[c.k] ? t("quiz_todo") : "—";
  const yl = c.fam === "e" ? t("since") : c.fam === "v" ? t("model_year") : t("year");
  return `<div class="face-in bk"><div class="bk-h"><b>${esc(c.n)}</b><span>${esc(sec.ic || "")} ${esc(loc(sec.name))}</span></div>
    <div class="bk-row"><span>${c.fam === "e" ? t("role") : t("about")}</span><b class="wrap">${esc(c.role) || "—"}</b></div>
    <div class="bk-row"><span>${yl}</span><b>${esc(c.yr || "—")}</b></div>
    ${c.fam === "e" ? `<div class="bk-row"><span>${t("quiz")}</span><b>${q}</b></div>` : ""}
    <div class="bk-row"><span>${t("in_album")}</span><b>${myC()[c.k] ? "×" + myC()[c.k] : "—"}</b></div>
    <div class="bk-f">${RL(c.r)} · N° ${String(c.no || 0).padStart(3, "0")}</div></div>`;
}
const cardHTML = c => `<div class="card r-${c.r} fam-${c.fam}" style="--tc:${esc(c.col)}" data-k="${esc(c.k)}"><div class="card-in">
  <div class="face front">${frontHTML(c)}</div><div class="face back">${backHTML(c)}</div></div></div>`;
const coverHTML = () => `<div class="face-in"><span class="ball"><img class="acl-logo cv" src="logo.png" alt="ACL"></span><b>Sticker <span>Album</span></b><small>${t("pack")}</small></div>`;

/* ═════════ coquille de l'appli ═════════ */
let TAB = "packs";
const TABS = [["packs", "🎁", "tab_packs"], ["album", "📒", "tab_album"], ["quiz", "❓", "tab_quiz"], ["trades", "🔄", "tab_trades"], ["rank", "🏆", "tab_rank"]];
const single = () => (($("#view") || {}).clientWidth || innerWidth) < 760;
function shell() {
  if ($("#view")) return;
  $("#app").innerHTML = `
    <header class="top"><button class="brand" data-go="packs" aria-label="ACL Sticker Album"><img class="acl-logo hd" src="logo.png" alt="ACL"><span>Sticker Album</span></button>
      <div class="top-r"><button class="ic-btn" data-go="ach" id="btn-ach" aria-label=""><span>🏅</span></button><button class="ic-btn" data-go="help" id="btn-help" aria-label=""><span>?</span></button>
      <button class="me-btn" id="me-btn" aria-haspopup="menu"><span class="av" id="me-av"></span></button></div>
      <div class="menu" id="me-menu" hidden role="menu"></div></header>
    <nav class="tabs" id="tabs"></nav>
    <main class="vg-app" id="view"></main>
    <div class="modal" id="vg-modal" hidden role="dialog" aria-modal="true"><button class="modal-close" id="vg-modal-close" aria-label="×">✕</button><div id="vg-modal-card"></div><div class="modal-tip" id="vg-modal-tip"></div></div>
    <div class="sheet-bg" id="sheet" hidden><div class="sheet" role="dialog" aria-modal="true"><button class="sheet-x" data-sheet-close aria-label="×">✕</button><div id="sheet-in"></div></div></div>
    <div id="toast" role="status" aria-live="polite"></div>`;
  $("#vg-modal-close").addEventListener("click", closeModal);
  $("#vg-modal").addEventListener("click", e => { if (e.target.id === "vg-modal") closeModal(); });
  $("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.closest("[data-sheet-close]")) closeSheet(); });
  $("#me-btn").addEventListener("click", e => { e.stopPropagation(); const m = $("#me-menu"); m.hidden = !m.hidden; });
  document.addEventListener("click", e => { const m = $("#me-menu"); if (m && !m.hidden && !e.target.closest("#me-menu")) m.hidden = true; });
}
function renderChrome() {
  const qn = quizPending().length, tn = trPending().length, pk = packInfo(), pn = (pk.stock || 0) + (pk.bonus || 0);
  const bd = { packs: pn, quiz: qn, trades: tn };
  $("#tabs").innerHTML = TABS.map(([id, ic, k]) => `<button class="tab" data-go="${id}" aria-current="${TAB === id}"><span class="ti">${ic}</span><span class="tl">${t(k)}</span>${bd[id] ? `<span class="bd">${bd[id] > 99 ? "99+" : bd[id]}</span>` : ""}</button>`).join("");
  $("#btn-ach").setAttribute("aria-label", t("tab_ach")); $("#btn-ach").setAttribute("aria-current", TAB === "ach");
  $("#btn-help").setAttribute("aria-label", t("tab_help")); $("#btn-help").setAttribute("aria-current", TAB === "help");
  const ps = (ACC && ACC.pseudo) || "?";
  $("#me-av").textContent = ini(ps);
  $("#me-menu").innerHTML = `<div class="menu-h"><b>${esc(ps)}</b><small>${esc(USER && USER.email)}</small></div>
    <button role="menuitem" data-go="account">👤 ${t("tab_account")}</button>
    <button role="menuitem" data-go="ach">🏅 ${t("tab_ach")}</button>
    <button role="menuitem" data-go="help">❔ ${t("tab_help")}</button>
    ${isAdmin() ? `<button role="menuitem" data-go="admin">🛠️ ${t("tab_admin")}</button>` : ""}
    <div class="menu-langs">${LANGS.map(l => `<button data-lang="${l}" aria-pressed="${LANG === l}">${l.toUpperCase()}</button>`).join("")}</div>
    <button role="menuitem" data-act="logout">↩︎ ${t("logout")}</button>`;
}
let HOLD = false; // une animation ou un formulaire est en cours : pas de re-rendu automatique
function go(tab) {
  if (tab === "admin" && !isAdmin()) tab = "packs";
  TAB = tab; HOLD = false; COVER = null;
  const m = $("#me-menu"); if (m) m.hidden = true;
  try { localStorage.setItem("acl_tab", tab); } catch (e) {}
  renderAll(); scrollTo({ top: 0 });
}
function renderAll() {
  if (!UID) return;
  shell(); renderChrome();
  const v = $("#view");
  if (!["cards", "col", "acc", "secs", "cfg"].every(k => LOADED.has(k))) { v.innerHTML = `<p class="hint pad">${t("loading")}</p>`; return; }
  v.dataset.tab = TAB;
  ({ packs: renderPacks, album: renderAlbumView, quiz: renderQuiz, trades: renderTrades, rank: renderRank, ach: renderAch, account: renderAccount, help: renderHelp, admin: renderAdmin }[TAB] || renderPacks)();
}
let _rr = 0;
function refresh() { // données reçues
  if (!UID || !$("#view")) return;
  cancelAnimationFrame(_rr);
  _rr = requestAnimationFrame(() => {
    build(); renderChrome();
    if (HOLD) { refreshProg(); return; }
    if (TAB === "album" && turning) return;
    if (TAB === "trades") { const sx = [...document.querySelectorAll(".vt-scroll")].map(x => x.scrollLeft), q = document.activeElement && document.activeElement.id === "vt-q"; renderTrades(); document.querySelectorAll(".vt-scroll").forEach((x, j) => { x.scrollLeft = sx[j] || 0; }); if (q) { const el = $("#vt-q"); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (er) {} } } return; }
    if (TAB === "admin" || TAB === "account") { if (!document.activeElement || !document.activeElement.closest("#view form")) renderAll(); return; }
    renderAll();
  });
}
function progHTML() {
  const owned = ownedN();
  return `<div class="vg-prog"><div class="vg-prog-top"><span>${t("my_album")}</span><b>${owned} / ${ALL.length}</b></div><div class="vg-progbar"><i style="width:${ALL.length ? owned / ALL.length * 100 : 0}%"></i></div>
    <div class="vg-prog-r">${RARS.map(r => { const all = ALL.filter(c => c.r === r); return `<span class="${r}"><b>${all.filter(c => myC()[c.k]).length}/${all.length}</b>${RL(r)}</span>`; }).join("")}</div></div>`;
}
function refreshProg() { const box = document.querySelector("#view .vg-prog"); if (box) box.outerHTML = progHTML(); }

/* ═════════ effets (repris de Happy Monday) ═════════ */
const fxRoot = () => $("#app");
function sparks(x, y, cols, n = 28, dist = 120) {
  if (reduced()) return;
  for (let k = 0; k < n; k++) {
    const s = document.createElement("i"); s.className = "spark";
    const a = Math.random() * Math.PI * 2, d = dist * (.5 + Math.random());
    s.style.cssText = `left:${x}px;top:${y}px;background:${cols[k % cols.length]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 700 - 350}deg`;
    fxRoot().appendChild(s); setTimeout(() => s.remove(), 1300);
  }
}
const center = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
function legendary(c) {
  return new Promise(resolve => {
    const w = document.createElement("div");
    w.className = "wo"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", RL(c.r));
    w.innerHTML = `<div class="wo-rays"></div><div class="wo-flash"></div><div class="wo-ring"></div>
      <div class="wo-kicker">${esc(loc((SECS[c.sec] || {}).name))}</div><div class="wo-card">${cardHTML(c)}</div>
      <div class="wo-title">★ ${RL(c.r)} ★</div><div class="wo-sub">${t("tap_continue")}</div>`;
    fxRoot().appendChild(w);
    let rain;
    setTimeout(() => {
      const [x, y] = center(w.querySelector(".wo-card"));
      sparks(x, y, ["#ffd75a", "#fff3b0", "#FCD900", "#fff", "#e0a91c"], 60, 260);
      rain = setInterval(() => sparks(Math.random() * innerWidth, -10, ["#ffd75a", "#fff3b0"], 3, 140), 120);
    }, reduced() ? 0 : 2000);
    const ready = Date.now() + (reduced() ? 0 : 1800);
    const close = () => { clearInterval(rain); w.remove(); document.removeEventListener("keydown", key); resolve(); };
    const key = e => { if ((e.key === "Escape" || e.key === "Enter") && Date.now() >= ready) close(); };
    w.addEventListener("click", () => { if (Date.now() >= ready) close(); });
    document.addEventListener("keydown", key);
  });
}
/* Mythic : grande révélation (tension, explosion, fumée, confettis, carte vivante) — reprise de la séquence Panthéon */
function mythicReveal(c) {
  return new Promise(resolve => {
    const w = document.createElement("div"), T = [], at = (ms, f) => T.push(setTimeout(f, ms)), red = reduced();
    w.className = "pz"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", `${RL("M")} : ${c.n}`);
    w.innerHTML = `<div class="pz-bg"></div><div class="pz-rays"></div><div class="pz-glow"></div><canvas class="smk-b"></canvas>
      <div class="pz-stage"><div class="pz-card"><div class="pz-jit"><div class="pz-tilt">
        <div class="pz-back"><div class="in"><span class="em"><img class="acl-logo pz" src="logo.png" alt="ACL"></span><span class="bt">MYTHIC</span><span class="crk"></span></div></div>
        <div class="pz-front">${cardHTML(c)}<div class="pz-holo"></div><div class="pz-spec"></div></div></div></div></div></div>
      <canvas class="smk-f"></canvas><div class="pz-ring"></div><canvas class="cfx"></canvas>
      <div class="pz-txt"><div class="pz-kick">★ ${esc(loc((SECS[c.sec] || {}).name)).toUpperCase()}</div><div class="pz-name">${esc(c.n)}</div><div class="pz-sub">${esc(c.role)}</div><div class="pz-rar">★ ${RL("M")} ★</div></div>
      <div class="pz-flash"></div><div class="pz-tap">${t("tap_continue")}</div>`;
    fxRoot().appendChild(w);
    const W = innerWidth, H = innerHeight, CY = H * .42, dpr = Math.min(2, devicePixelRatio || 1), cvs = [".smk-b", ".smk-f", ".cfx"].map(s => w.querySelector(s));
    cvs.forEach(cv => { cv.width = W * dpr; cv.height = H * dpr; cv.getContext("2d").scale(dpr, dpr); });
    const [cb, cf, cc] = cvs.map(cv => cv.getContext("2d")), SM = [], CF = [], SP = [], t0 = performance.now();
    const tilt = w.querySelector(".pz-tilt"), jit = w.querySelector(".pz-jit"), holo = w.querySelector(".pz-holo"), spec = w.querySelector(".pz-spec");
    let idle = false, px = 0, py = 0, ptAt = 0, lastVib = 0, raf = 0;
    const puff = (x, y, vx, vy, front, sz, a) => SM.push({ x, y, vx, vy, front, r: sz * .4, g: sz, a, life: 0, max: 180 + Math.random() * 120, tint: Math.random() < .35 });
    const COLS = ["#FCD900", "#fff3a0", "#e30b0b", "#ff6a5a", "#ffffff", "#b30000"];
    const conf = (x, y, vx, vy) => CF.push({ x, y, vx, vy, rot: Math.random() * 6, vr: (Math.random() - .5) * .35, w: 4 + Math.random() * 5, h: 2 + Math.random() * 3, col: COLS[Math.floor(Math.random() * COLS.length)], flip: Math.random() * 6 });
    const spark = (x, y) => SP.push({ x, y, life: 0, max: 30 + Math.random() * 30, s: 1 + Math.random() * 2.5 });
    const smoke = (ctx, front) => { for (const p of SM) { if (p.front !== front) continue; const al = p.a * Math.sin(Math.PI * Math.min(1, p.life / p.max)) * (front ? .55 : 1);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r), col = p.tint ? "170,50,45" : "215,205,200"; g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); } };
    function step(nw) {
      const tt = (nw - t0) / 1000;
      if (Math.random() < (tt < 2.2 ? .5 : .22)) puff(W * (.1 + Math.random() * .8), H * (.7 + Math.random() * .35), (Math.random() - .5) * .5, -(.4 + Math.random() * .7), false, 80 + Math.random() * 70, .42);
      if (tt > 2.4 && Math.random() < .12) { const l = Math.random() < .5; puff(l ? -30 : W + 30, CY + (Math.random() - .2) * H * .35, l ? .7 + Math.random() * .5 : -.7 - Math.random() * .5, -.1, true, 70 + Math.random() * 60, .3); }
      if (tt > 2.6 && Math.random() < .35) conf(Math.random() * W, -10, (Math.random() - .5) * .8, 1 + Math.random() * 1.6);
      for (let i = SM.length - 1; i >= 0; i--) { const p = SM[i]; p.life++; p.x += p.vx; p.y += p.vy; p.vx *= .985; p.vy *= .985; p.r += (p.g - p.r) * .02 + .15; if (p.life > p.max) SM.splice(i, 1); }
      cb.clearRect(0, 0, W, H); cf.clearRect(0, 0, W, H); cc.clearRect(0, 0, W, H); smoke(cb, false); smoke(cf, true);
      for (let i = CF.length - 1; i >= 0; i--) { const p = CF[i]; p.x += p.vx; p.y += p.vy; p.vy = Math.min(p.vy + .09, 3.2); p.vx *= .99; p.rot += p.vr; p.flip += .15;
        cc.save(); cc.translate(p.x, p.y); cc.rotate(p.rot); cc.scale(1, Math.cos(p.flip)); cc.fillStyle = p.col; cc.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cc.restore(); if (p.y > H + 20) CF.splice(i, 1); }
      for (let i = SP.length - 1; i >= 0; i--) { const p = SP[i]; p.life++; const a = 1 - p.life / p.max, s = p.s * (1 + Math.sin(p.life * .5) * .4); cc.fillStyle = `rgba(255,240,170,${a})`;
        cc.beginPath(); cc.moveTo(p.x, p.y - s * 3); cc.lineTo(p.x + s * .6, p.y); cc.lineTo(p.x, p.y + s * 3); cc.lineTo(p.x - s * .6, p.y); cc.closePath(); cc.fill();
        cc.beginPath(); cc.moveTo(p.x - s * 3, p.y); cc.lineTo(p.x, p.y + s * .6); cc.lineTo(p.x + s * 3, p.y); cc.lineTo(p.x, p.y - s * .6); cc.closePath(); cc.fill(); if (p.life > p.max) SP.splice(i, 1); }
      if (idle) {
        const user = nw - ptAt < 1500, rx = user ? -py * 28 : Math.sin(tt * 1.3) * 7, ry = user ? px * 34 : Math.sin(tt * .9) * 12, ty = Math.sin(tt * 1.6) * 5;
        tilt.style.transform = `translateY(${ty}px) rotateX(${rx}deg) rotateY(${ry}deg)`;
        spec.style.setProperty("--sx", (50 + ry * 2.2) + "%"); spec.style.setProperty("--sy", (35 - rx * 2.2) + "%");
        holo.style.setProperty("--hp", (50 + ry * 3) + "%"); holo.style.setProperty("--ha", (115 + rx * 3) + "deg");
        if (tt - lastVib > 3.2) { lastVib = tt; jit.classList.remove("vib"); void jit.offsetWidth; jit.classList.add("vib"); for (let i = 0; i < 12; i++) spark(W * .5 + (Math.random() - .5) * W * .5, CY + (Math.random() - .5) * H * .32); }
        if (Math.random() < .08) spark(W * .5 + (Math.random() - .5) * W * .48, CY + (Math.random() - .5) * H * .3);
      }
      raf = requestAnimationFrame(step);
    }
    const burst = () => {
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3.5; puff(W / 2, CY, Math.cos(a) * v, Math.sin(a) * v * .7, Math.random() < .5, 60 + Math.random() * 50, .5); }
      for (let i = 0; i < 140; i++) { const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 7; conf(W / 2, CY, Math.cos(a) * v, Math.sin(a) * v - 3); }
      for (let i = 0; i < 30; i++) spark(W / 2 + (Math.random() - .5) * 60, CY + (Math.random() - .5) * 80);
    };
    let ready;
    if (red) { w.className = "pz on burst faced txt done"; ready = Date.now() + 600; }
    else {
      raf = requestAnimationFrame(step);
      requestAnimationFrame(() => w.classList.add("on"));
      at(400, () => w.classList.add("charge"));
      at(1400, () => w.classList.add("charge2"));
      at(2200, () => { w.classList.remove("charge", "charge2"); w.classList.add("burst"); burst(); at(260, () => w.classList.add("faced")); });
      at(3000, () => w.classList.add("txt"));
      at(3900, () => { w.classList.add("done"); idle = true; });
      ready = Date.now() + 3200;
    }
    w.addEventListener("pointermove", e => { px = e.clientX / W - .5; py = e.clientY / H - .4; ptAt = performance.now(); });
    const close = () => { T.forEach(clearTimeout); cancelAnimationFrame(raf); w.remove(); document.removeEventListener("keydown", key); resolve(); };
    const key = e => { if ((e.key === "Escape" || e.key === "Enter") && Date.now() >= ready) close(); };
    w.addEventListener("click", () => { if (Date.now() >= ready) close(); });
    document.addEventListener("keydown", key);
  });
}
async function revealCard(s, c, nw) {
  if (!nw) { s.classList.add("shown"); return; }
  if (c.r === "M") { await mythicReveal(c); s.classList.add("shown"); return; }
  if (c.r === "L") { await legendary(c); s.classList.add("shown"); return; }
  s.classList.add("shown");
  if (c.r === "E") setTimeout(() => {
    const [x, y] = center(s); const f = document.createElement("div"); f.className = "flash";
    f.style.setProperty("--fx", x + "px"); f.style.setProperty("--fy", y + "px");
    fxRoot().appendChild(f); setTimeout(() => f.remove(), 800);
    sparks(x, y, ["#c3a2ff", "#e9dcff", "#8a5cf0", "#fff"], 34, 140);
  }, 300);
  if (c.r === "R") setTimeout(() => { const [x, y] = center(s); sparks(x, y, ["#4fc3f7", "#bfeaff", "#fff"], 14, 80); }, 300);
}

/* ═════════ PAQUETS ═════════ */
function stockLine(pk) {
  const st = pk.stock || 0, bn = pk.bonus || 0, nd = nextCreditDay();
  const next = st >= CFG.cap ? t("reserve_full", CFG.cap) : nd != null ? t("next_packs", CFG.packsPerDay, nd === dayNum() + 1 ? t("tomorrow") : fmtDay(nd)) : t("game_over");
  return `<div class="vg-stock"><span class="vg-stock-n">${"🎁".repeat(Math.min(st, 12)) || "—"}${bn ? ` <span class="bonus-n">✨×${bn}</span>` : ""}</span>
    <span><b>${t("packs_available", st)}</b>${bn ? ` · <b class="y">${t("bonus_packs", bn)}</b>` : ""}</span><span class="small">${next}</span></div>`;
}
function renderPacks() {
  HOLD = false;
  const v = $("#view"), pk = packInfo(), start = dateDay(CFG.start), n = (pk.stock || 0) + (pk.bonus || 0);
  if (start != null && dayNum() < start) {
    v.innerHTML = `<div class="vg-bar">${progHTML()}</div><div class="vg-pause"><span>⏳</span><b>${t("soon_title")}</b><p>${t("soon_text", fmtDay(start))}</p></div>`; return;
  }
  if (!ALL.length) { v.innerHTML = `<div class="vg-pause"><span>🧰</span><b>${t("no_cards_title")}</b><p>${t("no_cards_text")}</p></div>`; return; }
  const useBonus = !(pk.stock > 0) && pk.bonus > 0;
  v.innerHTML = `<div class="vg-bar">${progHTML()}</div>
    <section class="stage" id="vg-stage">${stockLine(pk)}<div class="pack-msg" id="vg-packmsg"></div>
    <button class="pack${useBonus ? " bonus" : ""}" id="vg-pack" aria-label="${t("open_pack")}"${n < 1 ? " disabled" : ""}>
      <div class="pack-body"></div><div class="pack-top"></div>
      <div class="pack-label"><img class="acl-logo pk" src="logo.png" alt="ACL"><b>Sticker <span>Album</span></b><div class="kinds">${useBonus ? "✨ " + t("bonus_pack") : "👤 🚗 ★"}</div><small>${t("pack_n", CFG.packSize)}</small></div></button>
    <button class="cta" id="vg-open"${n < 1 ? " disabled" : ""}>${n < 1 ? t("no_pack_today") : useBonus ? t("open_bonus") : t("open_pack")}</button>
    <p class="odds">${t("odds_line", CFG.packSize)}</p></section>`;
  if (n >= 1) { $("#vg-pack").addEventListener("click", openPack); $("#vg-open").addEventListener("click", openPack); }
}
let opening = false;
async function openPack() {
  const pack = $("#vg-pack");
  if (!pack || opening) return;
  opening = true; HOLD = true; pack.disabled = true; $("#vg-open").disabled = true;
  pack.classList.add("shake");
  let res;
  try { res = await call("openPack"); }
  catch (e) { opening = false; HOLD = false; toast(errMsg(e)); renderPacks(); return; }
  const cards = [], isNew = [];
  res.cards.map(x => ({ c: BYK[x.id], nw: x.isNew })).filter(x => x.c).sort((a, b) => RO[b.c.r] - RO[a.c.r]).forEach(x => { cards.push(x.c); isNew.push(x.nw); });
  const hasL = !single() && cards.some((c, i) => (c.r === "L" || c.r === "M") && isNew[i]);
  pack.classList.remove("shake"); void pack.offsetWidth; pack.classList.add("shake");
  if (hasL) { pack.classList.add("big", "has-L"); $("#vg-packmsg").textContent = t("something_shines"); }
  const tm = hasL ? 1150 : 600;
  setTimeout(() => pack.classList.add("open"), tm);
  setTimeout(() => { opening = false; (single() ? showCarousel : showReveal)(cards, isNew); renderChrome(); refreshProg(); }, tm + 650);
  if (res.ach && res.ach.length) setTimeout(() => achToast(res.ach), tm + 1200);
}
function achToast(ids) {
  const defs = ids.map(id => ACH_DEFS.find(a => a.id === id)).filter(Boolean);
  if (!defs.length) return;
  const b = defs.reduce((s, a) => s + a.b, 0);
  toast(`🏅 ${defs.map(a => achLabel(a)).join(" · ")} — ${t("bonus_won", b)}`);
}
const againBtn = () => { const pk = packInfo(), n = (pk.stock || 0) + (pk.bonus || 0); return `<button class="cta" data-act="again">${n > 0 ? t("open_another", n) : t("back")}</button>`; };
const quizBtn = cards => { const n = cards.filter(c => hasQuiz(c.k) && !QS[c.k] && ACC.card !== c.k).length; return n ? `<button class="cta ghost" data-go="quiz">❓ ${t("quiz_unlocked", quizPending().length)}</button>` : ""; };
function showReveal(cards, isNew) {
  const st = $("#vg-stage");
  st.innerHTML = `<p class="hint">${t("flip_hint")}</p>
    <div class="reveal">${cards.map((c, i) => `<div class="slot${isNew[i] ? ` hint-${c.r === "M" ? "L" : c.r} is-new` : " dup"}" data-i="${i}" style="animation-delay:${i * .1}s" tabindex="0" role="button" aria-label="${t("flip_card", i + 1)}">
      <div class="card r-${c.r} fam-${c.fam}" style="--tc:${esc(c.col)}"><div class="card-in"><div class="face front">${frontHTML(c)}</div><div class="face back cover-face">${coverHTML()}</div></div></div>
      <span class="badge ${isNew[i] ? "new" : "dup"}">${isNew[i] ? t("new") : t("double")}</span><span class="type-tag">${esc(loc((SECS[c.sec] || {}).name))}</span></div>`).join("")}</div>
    <div class="reveal-actions"><button class="cta ghost" id="vg-flipall">${t("flip_all")}</button>${quizBtn(cards)}${againBtn()}</div>`;
  const slots = [...st.querySelectorAll(".slot")];
  let busy = false;
  const flip = async s => {
    const c = cards[+s.dataset.i];
    if (s.classList.contains("shown")) { openModal(c.k); return; }
    await revealCard(s, c, isNew[+s.dataset.i]);
    if (slots.every(x => x.classList.contains("shown"))) $("#vg-flipall").disabled = true;
  };
  slots.forEach(s => {
    s.addEventListener("click", () => { if (!busy) flip(s); });
    s.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); flip(s); } });
  });
  $("#vg-flipall").addEventListener("click", async () => {
    busy = true;
    for (const s of slots) { if (!s.classList.contains("shown")) { await flip(s); await new Promise(r => setTimeout(r, 260)); } }
    busy = false;
  });
}
function showCarousel(cards, isNew) {
  const st = $("#vg-stage");
  st.innerHTML = `<p class="hint">${t("swipe_hint")}</p>
    <div class="carousel" id="vg-car"><button class="car-arrow l" id="vg-carL" aria-label="‹">‹</button><button class="car-arrow r" id="vg-carR" aria-label="›">›</button><div class="car-track" id="vg-track">${cards.map((c, i) => `<div class="car-slot"><div class="slot${isNew[i] ? "" : " dup"}" data-i="${i}">
      <div class="card r-${c.r} fam-${c.fam}" style="--tc:${esc(c.col)}"><div class="card-in"><div class="face front">${frontHTML(c)}</div><div class="face back cover-face">${coverHTML()}</div></div></div>
      <span class="badge ${isNew[i] ? "new" : "dup"}">${isNew[i] ? t("new") : t("double")}</span><span class="type-tag">${esc(loc((SECS[c.sec] || {}).name))}</span></div></div>`).join("")}</div></div>
    <div class="car-dots" id="vg-dots">${cards.map(() => "<i></i>").join("")}</div>
    <div class="reveal-actions"><button class="cta ghost" id="vg-carPrev" aria-label="‹">‹</button><button class="cta" id="vg-carNext">${t("next_card")}</button></div><div class="reveal-actions" id="vg-after" hidden>${quizBtn(cards)}</div>`;
  const track = $("#vg-track"), slots = [...st.querySelectorAll(".car-slot .slot")], dots = [...st.querySelectorAll("#vg-dots i")];
  const seen = new Set(); let idx = -1, busy = false; const last = cards.length - 1;
  const btns = () => {
    $("#vg-carPrev").disabled = idx <= 0 || busy; $("#vg-carL").disabled = idx <= 0 || busy; $("#vg-carR").disabled = idx >= last || busy;
    const nb = $("#vg-carNext"); nb.disabled = busy;
    if (idx === last) { const pk = packInfo(), n = (pk.stock || 0) + (pk.bonus || 0); nb.textContent = n > 0 ? t("open_another", n) : t("finish"); $("#vg-after").hidden = false; }
    else nb.textContent = t("next_card");
    dots.forEach((d, i) => { d.className = i === idx ? "on" : seen.has(i) ? "seen" : ""; });
  };
  const goI = async i => {
    if (busy || i < 0 || i > last || i === idx) return;
    idx = i; busy = true; btns();
    track.style.transform = `translateX(-${idx * 100}%)`;
    await new Promise(r => setTimeout(r, reduced() ? 0 : 450));
    if (!seen.has(idx)) { seen.add(idx); await revealCard(slots[idx], cards[idx], isNew[idx]); }
    busy = false; btns();
  };
  $("#vg-carPrev").addEventListener("click", () => goI(idx - 1));
  $("#vg-carL").addEventListener("click", e => { e.stopPropagation(); goI(idx - 1); });
  $("#vg-carR").addEventListener("click", e => { e.stopPropagation(); goI(idx + 1); });
  $("#vg-carNext").addEventListener("click", () => { if (idx === last && !busy) renderPacks(); else goI(idx + 1); });
  const car = $("#vg-car");
  let x0 = null, dx = 0, moved = false;
  car.addEventListener("pointerdown", e => { if (busy || e.target.closest(".car-arrow")) return; x0 = e.clientX; dx = 0; moved = false; track.style.transition = "none"; });
  car.addEventListener("pointermove", e => { if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) > 6) moved = true; const d = (idx === 0 && dx > 0) || (idx === last && dx < 0) ? dx * .3 : dx; track.style.transform = `translateX(calc(-${idx * 100}% + ${d}px))`; });
  const endDrag = () => { if (x0 === null) return; x0 = null; track.style.transition = ""; const ni = idx + (dx < 0 ? 1 : -1); if (Math.abs(dx) > Math.min(70, car.clientWidth * .18) && ni >= 0 && ni <= last) { goI(ni); return; } track.style.transform = `translateX(-${idx * 100}%)`; };
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => car.addEventListener(ev, endDrag));
  car.addEventListener("click", e => { if (moved) { moved = false; return; } const s = e.target.closest(".slot.shown"); if (s && !busy) openModal(cards[+s.dataset.i].k); });
  btns(); setTimeout(() => goI(0), reduced() ? 0 : 350);
}

/* ═════════ ALBUM (livre à pages qui tournent, repris de Happy Monday) ═════════ */
const visSecs = () => SECLIST.filter(s => s.items && s.items.length); // un service vide n'apparaît pas
const per = () => single() ? 4 : 6;
let PAGES = [], pg = 0, turning = false, hideNew = false, COVER = null, PASTED = new Set();
function buildPages() {
  const P = [{ kind: "cover" }, { kind: "toc" }], PER = per();
  visSecs().forEach(s => { s.page = P.length; for (let i = 0; i < s.items.length; i += PER) P.push({ kind: "sec", s, items: s.items.slice(i, i + PER), first: i === 0 }); });
  if (P.length % 2) P.push({ kind: "blank" });
  return P;
}
const shufArr = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function coverInner() {
  if (COVER) return COVER;
  const meC = ACC && ACC.card && BYK[ACC.card];
  const leg = shufArr(ALL.filter(c => (c.r === "L" || c.r === "M") && c !== meC)).slice(0, 6);
  let pool = shufArr(ALL.filter(c => myC()[c.k]));
  if (pool.length < 30) pool = pool.concat(shufArr(ALL.filter(c => !pool.includes(c))));
  const bg = []; for (let i = 0; pool.length && bg.length < 30; i++) bg.push(pool[i % pool.length]);
  const k = leg.length, W = 20, RX = 30, RY = 25;
  const fan = leg.map((c, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / k, cx = RX * Math.cos(a), bottom = k % 2 === 0 && i === k / 2, cy = RY * Math.sin(a) + (bottom ? 12 : 0);
    return `<div class="${bottom ? "fade" : ""}" style="width:${W}cqw;left:${(cx - W / 2).toFixed(1)}cqw;top:${(cy - W * .7).toFixed(1)}cqw;transform:rotate(${(cx / RX * 12).toFixed(1)}deg);z-index:${cy < 0 ? 2 : 3}">${cardHTML(c)}</div>`; }).join("");
  const center = meC ? cardHTML({ ...meC, r: "M" }) : `<div class="cv-emb"><img class="acl-logo ce" src="logo.png" alt="ACL"></div>`;
  COVER = `<div class="cv-bg">${bg.map(cardHTML).join("")}</div><div class="cv-shade"></div><div class="cv-in"><div class="cv-glow"></div>
    <div class="cv-kick">Automobile Club du Luxembourg</div>
    <div class="cv-fan">${fan}<div class="me">${center}</div></div>
    <div class="cv-tt"><small>${t("the_album")}</small><b>Sticker Album</b></div>
    <div class="cv-cnt"><b>${ownedN()}</b> / ${ALL.length} ${t("stuck")}</div></div>`;
  return COVER;
}
const spreadStart = i => single() ? i : i - (i % 2);
function pageHTML(p, i, side) {
  const cls = `page ${side}`, foot = label => `<div class="pg-num"><span>${esc(label)}</span><b>${i + 1}</b></div>`;
  if (!p) return `<div class="${cls} blank-pg"></div>`;
  if (p.kind === "cover") return `<div class="${cls} cover-pg">${coverInner()}</div>`;
  if (p.kind === "toc") return `<div class="${cls} toc"><h3>${t("toc")}</h3><p>${t("toc_hint")}</p>
    ${visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<button class="toc-row" data-pg="${s.page}" style="--sc:${esc(s.col)}"><span class="i">${esc(s.ic || "")}</span><span><b>${esc(loc(s.name))}</b><small>${esc(loc(s.sub))} · p. ${s.page + 1}</small></span><span class="pr">${got} / ${s.items.length}<i><u style="width:${got / s.items.length * 100}%"></u></i></span></button>`; }).join("")}${foot(t("toc"))}</div>`;
  if (p.kind === "blank") return `<div class="${cls} blank-pg">${foot("")}</div>`;
  const s = p.s, C = myC();
  const head = `<div class="sec-head"><small>${p.first ? t("section") : t("section_more")}</small><h2>${esc(s.ic || "")} ${esc(loc(s.name))}</h2><p>${esc(loc(s.sub))}</p></div>`;
  const slots = p.items.map(c => C[c.k] && (PASTED.has(c.k) || !hideNew)
    ? `<button class="stk${PASTED.has(c.k) ? "" : " new"}" data-k="${esc(c.k)}" aria-label="${t("sticker")} ${c.no} : ${esc(c.n)}">${cardHTML(c)}${C[c.k] > 1 ? `<span class="count">×${C[c.k]}</span>` : ""}</button>`
    : `<div class="stk-empty" style="--rc:var(--r${c.r})"><span class="wm">${c.fam === "v" ? "🚗" : c.fam === "x" ? "★" : "👤"}</span><span class="no">N° ${String(c.no).padStart(3, "0")}</span><span class="nm2">${esc(c.n)}</span><span class="rt">${RL(c.r)}</span></div>`).join("");
  const fill = Array.from({ length: per() - p.items.length }, () => `<div class="stk-blank"></div>`).join("");
  return `<div class="${cls}" style="--sc:${esc(s.col)}">${head}<div class="stk-grid">${slots}${fill}</div>${foot(loc(s.name))}</div>`;
}
let _pgH = { key: "", h: 0 };
function fixBookHeight(b) {
  const cur = b.querySelector(":scope > .page"); if (!cur) return;
  const w = cur.offsetWidth; if (!w) return;
  const side = single() ? "S" : "L", key = w + "|" + side + "|" + PAGES.length + "|" + LANG;
  if (_pgH.key !== key) {
    const m = document.createElement("div");
    m.style.cssText = `position:absolute;left:0;top:0;width:${w}px;visibility:hidden;pointer-events:none;z-index:-1;`;
    b.appendChild(m);
    let h = 0;
    PAGES.forEach((p, i) => { m.innerHTML = pageHTML(p, i, side); const el = m.firstElementChild; if (el) h = Math.max(h, el.offsetHeight); });
    m.remove(); _pgH = { key, h };
  }
  b.style.setProperty("--pg-h", _pgH.h + "px"); b.style.minHeight = _pgH.h + "px";
}
function renderAlbumView() {
  PASTED = new Set(Object.keys(COL().pasted || {}));
  $("#view").innerHTML = `<div class="vg-bar">${progHTML()}</div>
    <div class="secs" id="vg-secs"></div>
    <div class="drops-top"><div class="sel"><select id="vg-secsel" aria-label="${t("go_section")}"></select></div></div>
    <div class="book-wrap"><button class="nav-btn prev" id="vg-prev" aria-label="‹">‹</button><div class="book" id="vg-book"></div><button class="nav-btn next" id="vg-next" aria-label="›">›</button></div>
    <div class="vg-foot"><span id="vg-pginfo"></span><span class="swipe">${t("turn_hint")}</span></div>`;
  renderBook();
}
function renderBook(opts = {}) {
  const b = $("#vg-book"); if (!b) return;
  PAGES = buildPages(); hideNew = !!opts.hideNew;
  b.classList.toggle("single", single());
  pg = spreadStart(Math.max(0, Math.min(pg, PAGES.length - 1)));
  b.innerHTML = single() ? pageHTML(PAGES[pg], pg, "S") : pageHTML(PAGES[pg], pg, "L") + pageHTML(PAGES[pg + 1], pg + 1, "R");
  fixBookHeight(b); hideNew = false;
  if (!opts.hideNew) {
    const fresh = [...b.querySelectorAll(".stk.new")].map(x => x.dataset.k);
    if (fresh.length) { fresh.forEach(k => PASTED.add(k)); db.ref(`col/${UID}/pasted`).update(Object.fromEntries(fresh.map(k => [k, true]))).catch(() => {}); }
  }
  updateNav();
}
function updateNav() {
  const step = single() ? 1 : 2;
  $("#vg-prev").disabled = pg <= 0; $("#vg-next").disabled = pg + step >= PAGES.length;
  const vis = [PAGES[pg], single() ? null : PAGES[pg + 1]].find(p => p && p.kind === "sec");
  $("#vg-secs").innerHTML = visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<button class="sec-chip" data-pg="${s.page}" style="--sc:${esc(s.col)}" aria-current="${!!vis && vis.s === s}">${esc(s.ic || "")} ${esc(loc(s.name))} <b>${got}/${s.items.length}</b></button>`; }).join("");
  $("#vg-secsel").innerHTML = `<option value="0"${vis ? "" : " selected"}>📖 ${t("cover_toc")}</option>` + visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<option value="${s.page}"${vis && vis.s === s ? " selected" : ""}>${esc(s.ic || "")} ${esc(loc(s.name))} · ${got}/${s.items.length}</option>`; }).join("");
  $("#vg-pginfo").textContent = single() ? t("page_of", pg + 1, PAGES.length) : t("pages_of", pg + 1, pg + 2, PAGES.length);
}
function turn(dir) {
  if (turning) return;
  const step = single() ? 1 : 2, target = pg + dir * step;
  if (target < 0 || target >= PAGES.length) return;
  if (reduced()) { pg = target; renderBook(); return; }
  turning = true;
  const b = $("#vg-book"), leaf = document.createElement("div");
  hideNew = true;
  const back = html => html.replace(/^<div class="page (\w)/, '<div class="page $1 bk-side');
  if (single()) {
    if (dir > 0) { b.innerHTML = pageHTML(PAGES[target], target, "S"); leaf.className = "leaf go-next"; leaf.innerHTML = pageHTML(PAGES[pg], pg, "S") + `<div class="page S bk-side blank-pg"></div>`; }
    else { b.innerHTML = pageHTML(PAGES[pg], pg, "S"); leaf.className = "leaf go-back1"; leaf.innerHTML = pageHTML(PAGES[target], target, "S") + `<div class="page S bk-side blank-pg"></div>`; }
  } else if (dir > 0) {
    b.innerHTML = pageHTML(PAGES[pg], pg, "L") + pageHTML(PAGES[target + 1], target + 1, "R");
    leaf.className = "leaf go-next"; leaf.innerHTML = pageHTML(PAGES[pg + 1], pg + 1, "R") + back(pageHTML(PAGES[target], target, "L"));
  } else {
    b.innerHTML = pageHTML(PAGES[target], target, "L") + pageHTML(PAGES[pg + 1], pg + 1, "R");
    leaf.className = "leaf back-turn go-prev"; leaf.innerHTML = pageHTML(PAGES[pg], pg, "L") + back(pageHTML(PAGES[target + 1], target + 1, "R"));
  }
  hideNew = false;
  b.appendChild(leaf);
  leaf.addEventListener("animationend", e => { if (e.target !== leaf) return; pg = target; turning = false; renderBook(); });
}
function goPage(i) {
  if (turning) return;
  const step = single() ? 1 : 2, tg = spreadStart(i);
  if (tg === pg) return;
  const dir = tg > pg ? 1 : -1;
  pg = tg - dir * step; renderBook({ hideNew: true }); turn(dir);
}

/* ═════════ carte en grand ═════════ */
function tilt(card) {
  let x0 = 0, y0 = 0, moved = false;
  card.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; moved = false; if (e.pointerType !== "mouse") { try { card.setPointerCapture(e.pointerId); } catch (er) {} } });
  card.addEventListener("pointermove", e => { if (Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) > 10) moved = true; }, true);
  card.addEventListener("click", e => { if (moved) { e.stopImmediatePropagation(); moved = false; } }, true);
  const rest = () => { card.classList.remove("tilting"); card.querySelector(".card-in").style.transform = ""; };
  card.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") rest(); });
  card.addEventListener("pointercancel", rest);
  card.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    card.classList.add("tilting");
    card.querySelector(".card-in").style.transform = `rotateY(${(card.classList.contains("flipped") ? 180 : 0) + (x - .5) * 24}deg) rotateX(${(.5 - y) * 18}deg)`;
    card.style.setProperty("--hx", `${x * 100}%`); card.style.setProperty("--hy", `${y * 100}%`);
  });
  card.addEventListener("pointerleave", rest);
}
function openModal(k) {
  const c = BYK[k]; if (!c) return;
  $("#vg-modal-card").innerHTML = cardHTML(c);
  $("#vg-modal-tip").textContent = t("modal_tip");
  const card = $("#vg-modal-card .card");
  card.addEventListener("click", () => { card.classList.toggle("flipped"); card.querySelector(".card-in").style.transform = ""; });
  tilt(card);
  $("#vg-modal").hidden = false; $("#vg-modal-close").focus();
}
function closeModal() { const m = $("#vg-modal"); if (m) m.hidden = true; }
function openSheet(html) { $("#sheet-in").innerHTML = html; $("#sheet").hidden = false; }
function closeSheet() { const s = $("#sheet"); if (s) { s.hidden = true; $("#sheet-in").innerHTML = ""; } if (TAB === "quiz") renderQuiz(); }

/* ═════════ QUIZ « 2 vérités, 1 mensonge » ═════════ */
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const qOrder = k => [0, 1, 2].sort((a, b) => hashStr(UID + k + a) - hashStr(UID + k + b)); // ordre propre à chaque joueur
const qLines = k => { const s = QUIZ[k].s; return (s[LANG] && s[LANG].filter(Boolean).length === 3) ? s[LANG] : (s.fr || s.en || s.de || []); };
let QF = "todo";
function renderQuiz() {
  const pend = quizPending(), done = ALL.filter(c => QS[c.k]), soon = ALL.filter(c => myC()[c.k] && c.fam === "e" && !hasQuiz(c.k) && ACC.card !== c.k);
  const P = PLAYERS[UID] || {}, ok = done.filter(c => QS[c.k].ok).length;
  const item = c => { const r = QS[c.k]; return `<button class="q-item" data-quiz="${esc(c.k)}"><div class="q-card">${cardHTML(c)}</div><span class="q-n"><b>${esc(c.n)}</b><small>${esc(c.role)}</small></span>${r ? `<span class="q-st ${r.ok ? "ok" : "ko"}">${r.ok ? "✓ +1" : "✗ 0"}</span>` : `<span class="q-go">${t("answer")} ›</span>`}</button>`; };
  $("#view").innerHTML = `<div class="page-h"><h1>❓ ${t("tab_quiz")}</h1><p>${t("quiz_intro")}</p></div>
    <div class="q-score"><div><b>${P.qp || 0}</b><small>${t("points")}</small></div><div><b>${done.length ? Math.round(ok / done.length * 100) : 0}%</b><small>${t("success_rate")}</small></div><div><b>${P.qs || 0}</b><small>${t("streak")}</small></div><div><b>${pend.length}</b><small>${t("to_answer")}</small></div></div>
    <div class="seg" role="tablist"><button role="tab" data-qf="todo" aria-selected="${QF === "todo"}">${t("to_answer")} <span class="cnt">${pend.length}</span></button><button role="tab" data-qf="done" aria-selected="${QF === "done"}">${t("answered")} <span class="cnt">${done.length}</span></button></div>
    ${QF === "todo"
      ? (pend.length ? `<div class="q-list">${pend.map(item).join("")}</div>` : `<div class="empty">${t("quiz_none")}</div>`) + (soon.length ? `<p class="hint left">${t("quiz_soon_n", soon.length)}</p>` : "")
      : (done.length ? `<div class="q-list">${done.slice().sort((a, b) => QS[b.k].at - QS[a.k].at).map(item).join("")}</div>` : `<div class="empty">${t("quiz_none_done")}</div>`)}`;
}
function openQuiz(k) {
  const c = BYK[k]; if (!c || !hasQuiz(k)) return;
  const lines = qLines(k), r = QS[k], ord = qOrder(k);
  const body = r ? quizResultHTML(c, r.a, r.ok, null) : `<p class="q-ask">${t("quiz_ask")}</p><div class="q-opts">${ord.map(i => `<button class="q-opt" data-qa="${i}" data-qk="${esc(k)}"><span class="q-l">${"ABC"[ord.indexOf(i)]}</span><span>${esc(lines[i])}</span></button>`).join("")}</div><p class="hint">${t("quiz_once")}</p>`;
  openSheet(`<div class="q-sheet"><div class="q-big">${cardHTML(c)}</div><div class="q-body"><h3>${esc(c.n)}</h3><p class="muted">${esc(c.role)}</p><div id="q-zone">${body}</div></div></div>`);
}
function quizResultHTML(c, a, ok, lie) {
  const lines = qLines(c.k), ord = qOrder(c.k);
  return `<div class="q-res ${ok ? "ok" : "ko"}"><b>${ok ? "🎉 " + t("quiz_good") : "😅 " + t("quiz_bad")}</b><span>${ok ? t("plus_one") : t("zero")}</span></div>
    <div class="q-opts">${ord.map(i => { const isLie = lie != null ? i === lie : (ok ? i === a : null), mine = i === a;
      return `<div class="q-opt done${isLie ? " lie" : isLie === false ? " truth" : ""}${mine ? " mine" : ""}"><span class="q-l">${"ABC"[ord.indexOf(i)]}</span><span>${esc(lines[i])}</span>${isLie ? `<em>${t("the_lie")}</em>` : ""}${mine ? `<em class="me">${t("your_answer")}</em>` : ""}</div>`; }).join("")}</div>
    <div class="reveal-actions"><button class="cta" data-sheet-close>${t("ok")}</button></div>`;
}
async function answerQuiz(k, a, btn) {
  document.querySelectorAll(".q-opt").forEach(b => { b.disabled = true; });
  btn.classList.add("picked");
  try {
    const r = await call("answerQuiz", { id: k, a });
    QS[k] = { a, ok: r.ok, at: now() };
    $("#q-zone").innerHTML = quizResultHTML(BYK[k], a, r.ok, r.lie);
    if (r.ok) { const [x, y] = center(btn); sparks(x, y, ["#FCD900", "#fff", "#34d399"], 30, 120); }
    if (r.ach && r.ach.length) achToast(r.ach);
    renderChrome();
  } catch (e) { toast(errMsg(e)); document.querySelectorAll(".q-opt").forEach(b => { b.disabled = false; }); btn.classList.remove("picked"); }
}

/* ═════════ ÉCHANGES (modèle Happy Monday : doubles, 3 max de chaque côté, dons, expiration) ═════════ */
const TR = { sub: "swap", q: "", partner: null, gSel: [], rSel: [], busy: false, told: new Set() };
const ttl = () => (CFG.tradeTtlH || 72) * 36e5;
const pseudo = u => (PLAYERS[u] && PLAYERS[u].p) || "—";
const byRar = (a, b) => RO[BYK[a].r] - RO[BYK[b].r] || BYK[a].n.localeCompare(BYK[b].n);
const cardsOf = u => (ALLCOL[u] && ALLCOL[u].c) || {};
const nOf = (u, k) => cardsOf(u)[k] || 0;
const dupsOf = u => Object.keys(cardsOf(u)).filter(k => BYK[k] && nOf(u, k) >= 2);
const trList = () => Object.entries(TRADES).map(([id, x]) => ({ id, ...x, give: x.give || [], get: x.get || [] }));
const trExpired = x => now() > (x.at || 0) + ttl();
const resv = (u, k) => trList().filter(x => x.status === "wait" && !trExpired(x)).reduce((a, x) => a + (x.from === u && x.give.includes(k) ? 1 : 0) + (x.to === u && x.get.includes(k) ? 1 : 0), 0);
const avail = (u, k) => Math.max(0, nOf(u, k) - 1 - resv(u, k));
const trGive = x => dupsOf(UID).filter(k => !nOf(x, k) && avail(UID, k) > 0).sort(byRar);
const trGet = x => dupsOf(x).filter(k => !nOf(UID, k) && avail(x, k) > 0).sort(byRar);
const ownedOf = u => Object.keys(cardsOf(u)).filter(k => BYK[k] && cardsOf(u)[k] > 0).length;
const trNorm = x => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const trPartners = () => Object.keys(PLAYERS).filter(u => u !== UID && PLAYERS[u].p && ownedOf(u)).sort((a, b) => pseudo(a).localeCompare(pseudo(b)));
const trValid = x => x.give.every(k => nOf(x.from, k) >= 2) && x.get.every(k => nOf(x.to, k) >= 2);
const trPending = () => UID ? trList().filter(x => x.to === UID && x.status === "wait" && !trExpired(x) && trValid(x)) : [];
const trLeft = x => { const ms = (x.at || 0) + ttl() - now(), h = Math.ceil(ms / 36e5); return h > 24 ? t("expires_d", Math.ceil(h / 24)) : t("expires_h", Math.max(1, h)); };
const trAv = u => `<span class="vt-av">${esc(ini(pseudo(u)))}</span>`;
const trMini = k => `<div class="vt-c" data-vt="zoom" data-k="${esc(k)}">${cardHTML(BYK[k])}</div>`;
const trLabel = k => BYK[k] ? BYK[k].n : "?";
function trSide(label, keys, empty) { return `<div class="vt-side"><small>${label}</small>${keys.filter(k => BYK[k]).length ? `<div class="vt-cards">${keys.filter(k => BYK[k]).map(trMini).join("")}</div>` : `<div class="vt-gift">${empty}</div>`}</div>`; }
function trPlRow(u) { const g = trGive(u).length, r = trGet(u).length; return `<button class="vt-pl" data-vt="partner" data-n="${esc(u)}">${trAv(u)}<span><b>${esc(pseudo(u))}</b><small>${t("tr_row", r, g)}</small></span><span class="go">›</span></button>`; }
function trSwapHTML() {
  const search = `<input class="vt-search" id="vt-q" value="${esc(TR.q)}" placeholder="🔎 ${t("tr_search")}" autocomplete="off">`;
  const all = trPartners();
  if (!TR.partner) {
    if (!all.length) return `<p class="vt-intro">${t("tr_nobody")}</p>`;
    const q = trNorm(TR.q.trim());
    if (q) { const res = all.filter(u => trNorm(pseudo(u)).includes(q)); return search + (res.map(trPlRow).join("") || `<div class="vt-none">${t("tr_notfound")}</div>`); }
    const best = all.map(u => ({ u, sc: Math.min(trGive(u).length, trGet(u).length), r: trGet(u).length })).filter(x => x.r).sort((a, b) => b.sc - a.sc || b.r - a.r).slice(0, 5);
    return search + (best.length ? `<div class="vt-sub">${t("tr_suggest")}</div>${best.map(x => trPlRow(x.u)).join("")}` : `<p class="vt-intro">${t("tr_search_hint")}</p>`);
  }
  const u = TR.partner, g = trGive(u), r = trGet(u), MAX = CFG.tradeMax || 3;
  TR.gSel = TR.gSel.filter(k => g.includes(k)); TR.rSel = TR.rSel.filter(k => r.includes(k));
  const opt = (k, sel, side) => `<button class="vt-opt" data-vt="tog" data-side="${side}" data-k="${esc(k)}" aria-pressed="${sel.includes(k)}"><span class="chk">✓</span>${cardHTML(BYK[k])}<span class="cnt">${(w => t("tr_dbl", avail(w, k), resv(w, k)))(side === "g" ? UID : u)}</span></button>`;
  const gift = TR.gSel.length && !TR.rSel.length;
  const btn = !TR.gSel.length ? `<button class="vt-btn" disabled>${t("tr_pick_one")}</button>`
    : gift ? `<button class="vt-btn" data-vt="send">🎁 ${t("tr_gift_btn", TR.gSel.length, pseudo(u))}</button>` : `<button class="vt-btn" data-vt="send">${t("tr_send")}</button>`;
  return `<div class="vt-partner">${trAv(u)}<span><b>${esc(pseudo(u))}</b><small>${t("tr_partner_info", ownedOf(u), ALL.length, dupsOf(u).reduce((a, k) => a + avail(u, k), 0))}</small></span><button class="x" data-vt="clear" aria-label="×">✕</button></div>
    <div class="vt-pick-h"><b>${t("tr_my_dups")}</b><small class="${TR.gSel.length === MAX ? "full" : ""}">${t("tr_they_miss")} · ${TR.gSel.length} / ${MAX}</small></div>
    ${g.length ? `<div class="vt-scroll">${g.map(k => opt(k, TR.gSel, "g")).join("")}</div>` : `<div class="vt-none">${t("tr_none_give")}</div>`}
    <div class="vt-pick-h"><b>${t("tr_my_missing")}</b><small class="${TR.rSel.length === MAX ? "full" : ""}">${t("tr_they_have")} · ${TR.rSel.length} / ${MAX}</small></div>
    ${r.length ? `<div class="vt-scroll">${r.map(k => opt(k, TR.rSel, "r")).join("")}</div>` : `<div class="vt-none">${t("tr_none_get", pseudo(u))}</div>`}
    <div class="vt-sum"><p>${TR.gSel.length ? t("tr_sum", TR.gSel.length, TR.rSel.length, gift, Math.round(ttl() / 864e5)) : t("tr_tap")}</p>${btn}</div>`;
}
function trRecvHTML() {
  const L = trList().filter(x => x.to === UID && x.status === "wait" && !trExpired(x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!L.length) return `<div class="vt-none">${t("tr_no_recv")}</div>`;
  return `<p class="vt-intro">${t("tr_recv_intro", Math.round(ttl() / 864e5))}</p>` + L.map(x => {
    const ok = trValid(x), gift = !x.get.length, left = (x.at || 0) + ttl() - now();
    return `<div class="vt-box${ok ? "" : " dim"}"><div class="vt-who">${trAv(x.from)}<span><b>${esc(pseudo(x.from))}</b><small>${gift ? t("tr_offers") : t("tr_proposes")}</small></span><span class="exp${left < 12 * 36e5 ? " soon" : ""}">${ok ? trLeft(x) : t("tr_void")}</span></div>
      <div class="vt-swap">${trSide(t("you_get"), x.give, "")}<span class="arrow">${gift ? "🎁" : "⇄"}</span>${trSide(t("you_give"), x.get, t("nothing"))}</div>
      ${ok ? `<div class="vt-acts"><button class="vt-btn ghost" data-vt="refuse" data-id="${x.id}">${t("refuse")}</button><button class="vt-btn" data-vt="accept" data-id="${x.id}">${gift ? t("accept_gift") : t("accept")}</button></div>`
        : `<div class="vt-warn">⚠️ ${t("tr_stale")}</div><div class="vt-acts one"><button class="vt-btn ghost" data-vt="refuse" data-id="${x.id}">${t("remove")}</button></div>`}</div>`;
  }).join("");
}
function trSentHTML() {
  const L = trList().filter(x => x.from === UID && x.status === "wait" && !trExpired(x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!L.length) return `<div class="vt-none">${t("tr_no_sent")}</div>`;
  return L.map(x => {
    const gift = !x.get.length, stale = !trValid(x);
    return `<div class="vt-box${stale ? " dim" : ""}"><div class="vt-who">${trAv(x.to)}<span><b>${t("for_x", pseudo(x.to))}</b><small>${gift ? t("gift") : t("trade")}${stale ? "" : " · " + trLeft(x)}</small></span><span class="vt-st ${stale ? "ko" : "wait"}">${stale ? t("tr_void") : t("waiting")}</span></div>
      <div class="vt-swap">${trSide(t("you_give"), x.give, "")}<span class="arrow">${gift ? "🎁" : "⇄"}</span>${trSide(t("you_get"), x.get, t("nothing_gift"))}</div>
      <div class="vt-acts one"><button class="vt-btn ghost" data-vt="cancel" data-id="${x.id}">${stale ? t("remove") : t("cancel_offer")}</button></div></div>`;
  }).join("");
}
function trDoneHTML() {
  const when = x => x.status === "wait" ? (x.at || 0) + ttl() : (x.doneAt || x.at || 0);
  const L = trList().filter(x => (x.from === UID || x.to === UID) && (x.status !== "wait" || trExpired(x)) && x.status !== "busy").sort((a, b) => when(b) - when(a)).slice(0, 60);
  if (!L.length) return `<div class="vt-none">${t("tr_no_done")}</div>`;
  const names = ks => ks.length ? ks.map(trLabel).map(esc).join(", ") : t("nothing_l");
  return `<div class="vt-done">${L.map(x => {
    const mine = x.from === UID, other = mine ? x.to : x.from, gift = !x.get.length;
    const [cls, lab] = x.status === "ok" ? ["ok", t("st_ok")] : x.status === "ko" ? ["ko", mine ? t("st_ko_by", pseudo(other)) : t("st_ko")] : x.status === "cancel" ? ["ko", t("st_cancel")] : x.status === "void" ? ["ko", t("tr_void")] : ["ko", t("st_exp")];
    return `<div class="vt-drow"><div class="h"><b>${gift ? "🎁" : "⇄"} ${esc(pseudo(other))}</b><span class="vt-st ${cls}">${lab}</span><small>${fmtDate(when(x))}</small></div>
      <div class="l">${mine ? t("you_give") : t("you_get")} : <span>${names(x.give)}</span></div>${gift ? "" : `<div class="l">${mine ? t("you_get") : t("you_give")} : <span>${names(x.get)}</span></div>`}</div>`;
  }).join("")}</div>`;
}
function renderTrades() {
  const n = trPending().length;
  $("#view").innerHTML = `<div class="page-h"><h1>🔄 ${t("tab_trades")}</h1><p>${t("tr_rules", CFG.tradeMax || 3, Math.round(ttl() / 864e5))}</p></div><div class="vt-wrap"><div class="vt-seg" role="tablist">${[["swap", t("tr_swap")], ["recu", t("tr_recv")], ["env", t("tr_sent")], ["done", t("tr_done")]].map(([id, l]) =>
    `<button role="tab" aria-selected="${TR.sub === id}" data-vt="sub" data-t="${id}">${l}${id === "recu" && n ? `<span class="vt-bd">${n}</span>` : ""}</button>`).join("")}</div>
    <p class="vt-intro">${t("tr_my", ownedOf(UID), ALL.length, dupsOf(UID).reduce((a, k) => a + avail(UID, k), 0))}</p>
    ${TR.sub === "swap" ? trSwapHTML() : TR.sub === "recu" ? trRecvHTML() : TR.sub === "env" ? trSentHTML() : trDoneHTML()}</div>`;
}
function trGot(title, sub, got) {
  const o = document.createElement("div"); o.className = "vt-got"; o.setAttribute("role", "dialog");
  const own = ownedN();
  o.innerHTML = `<h4>${title}</h4><p>${sub}</p>
    <div class="row">${got.filter(([k]) => BYK[k]).map(([k, isNew], i) => `<div class="it${isNew ? "" : " dup"}" style="animation-delay:${.15 + i * .25}s">${cardHTML(BYK[k])}<em>${isNew ? "✓ " + t("new") : t("double")}</em></div>`).join("")}</div>
    <div class="vt-prog"><div><span>${t("my_album")}</span><b>${own} / ${ALL.length}</b></div><u><i style="width:${ALL.length ? own / ALL.length * 100 : 0}%"></i></u></div>
    <button class="vt-btn" data-vt="gotok">${t("great")}</button>`;
  $("#app").appendChild(o);
}
async function trSend() {
  const u = TR.partner, give = [...TR.gSel], get = [...TR.rSel];
  if (!u || !give.length) return;
  TR.busy = true;
  try { await call("proposeTrade", { to: u, give, get }); toast(get.length ? t("tr_sent_ok", pseudo(u)) : t("tr_gift_ok", pseudo(u))); Object.assign(TR, { sub: "env", partner: null, q: "", gSel: [], rSel: [] }); }
  catch (e) { toast(errMsg(e)); }
  TR.busy = false; renderTrades();
}
async function trRespond(id, action) {
  TR.busy = true;
  try {
    const r = await call("respondTrade", { id, action });
    if (action === "accept" && r.got) {
      const gift = !(TRADES[id] && TRADES[id].get && TRADES[id].get.length);
      trGot(gift ? t("gift_received") : t("trade_done"), t("tr_got_sub", pseudo(r.from), r.got.length, gift), r.got);
      if (r.ach && r.ach.length) achToast(r.ach);
    }
  } catch (e) { toast(errMsg(e)); }
  TR.busy = false; renderTrades(); renderChrome();
}
function trClick(el) {
  const a = el.dataset.vt;
  if (TR.busy && a !== "gotok") return;
  if (a === "sub") Object.assign(TR, { sub: el.dataset.t, partner: null, q: "", gSel: [], rSel: [] });
  else if (a === "partner") Object.assign(TR, { partner: el.dataset.n, q: "", gSel: [], rSel: [] });
  else if (a === "clear") Object.assign(TR, { partner: null, q: "", gSel: [], rSel: [] });
  else if (a === "zoom") { openModal(el.dataset.k); return; }
  else if (a === "tog") {
    const arr = el.dataset.side === "g" ? TR.gSel : TR.rSel, k = el.dataset.k, i = arr.indexOf(k);
    if (i >= 0) arr.splice(i, 1); else if (arr.length >= (CFG.tradeMax || 3)) { toast(t("tr_max", CFG.tradeMax || 3)); return; } else arr.push(k);
    const sx = [...document.querySelectorAll(".vt-scroll")].map(x => x.scrollLeft);
    renderTrades(); document.querySelectorAll(".vt-scroll").forEach((x, j) => { x.scrollLeft = sx[j] || 0; });
    return;
  }
  else if (a === "send") { trSend(); return; }
  else if (a === "accept") { trRespond(el.dataset.id, "accept"); return; }
  else if (a === "refuse") { trRespond(el.dataset.id, "refuse"); return; }
  else if (a === "cancel") { trRespond(el.dataset.id, "cancel"); return; }
  else if (a === "gotok") { document.querySelectorAll(".vt-got").forEach(x => x.remove()); return; }
  renderTrades();
}
function watchTradeNews() { // mes propositions acceptées depuis l'ouverture
  trList().forEach(x => {
    if (x.from === UID && x.status === "ok" && (x.doneAt || 0) > SINCE && !TR.told.has(x.id)) { TR.told.add(x.id); toast(`🔄 ${t("tr_accepted_by", pseudo(x.to), !x.get.length)}`); }
  });
}

/* ═════════ CLASSEMENTS ═════════ */
let RK = "col";
function renderRank() {
  const L = Object.entries(PLAYERS).filter(([, p]) => p && p.p).map(([u, p]) => ({ u, ...p }));
  const tot = ALL.length || 1;
  const conf = {
    col: { sort: (a, b) => (b.own || 0) - (a.own || 0) || (b.lg || 0) - (a.lg || 0), main: p => `${Math.round((p.own || 0) / tot * 100)}%`, sub: p => t("rk_col_sub", p.own || 0, tot, p.lg || 0), on: p => p.own },
    tr: { sort: (a, b) => (b.tr || 0) - (a.tr || 0) || (b.pa || 0) - (a.pa || 0), main: p => p.tr || 0, sub: p => t("rk_tr_sub", p.pa || 0), on: p => p.tr },
    quiz: { sort: (a, b) => (b.qp || 0) - (a.qp || 0) || ((b.qp || 0) / (b.qn || 1)) - ((a.qp || 0) / (a.qn || 1)), main: p => `${p.qp || 0} pt${(p.qp || 0) > 1 ? "s" : ""}`, sub: p => t("rk_q_sub", p.qn || 0, p.qn ? Math.round((p.qp || 0) / p.qn * 100) : 0), on: p => p.qn },
  }[RK];
  const list = L.filter(conf.on).sort(conf.sort), meI = list.findIndex(p => p.u === UID);
  const row = (p, i) => `<div class="rk-row${p.u === UID ? " me" : ""}"><span class="rk-pos ${i < 3 ? "p" + (i + 1) : ""}">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span><span class="vt-av">${esc(ini(p.p))}</span><span class="rk-n"><b>${esc(p.p)}</b><small>${conf.sub(p)}</small></span><span class="rk-v">${conf.main(p)}</span></div>`;
  $("#view").innerHTML = `<div class="page-h"><h1>🏆 ${t("tab_rank")}</h1><p>${t("rk_intro")}</p></div>
    <div class="seg three" role="tablist">${[["col", "📒 " + t("rk_col")], ["tr", "🔄 " + t("rk_tr")], ["quiz", "❓ " + t("rk_quiz")]].map(([id, l]) => `<button role="tab" data-rk="${id}" aria-selected="${RK === id}">${l}</button>`).join("")}</div>
    ${RK === "tr" ? `<p class="hint left">${t("rk_tr_rule")}</p>` : ""}
    ${list.length ? `<div class="rk-list">${list.slice(0, 50).map(row).join("")}${meI >= 50 ? `<div class="rk-gap">⋯</div>${row(list[meI], meI)}` : ""}</div>` : `<div class="empty">${t("rk_empty")}</div>`}`;
}

/* ═════════ HAUTS FAITS ═════════ */
const ACH_DEFS = [
  { id: "pk10", k: "pk", n: 10, b: 1, ic: "🎁" }, { id: "pk25", k: "pk", n: 25, b: 1, ic: "🎁" }, { id: "pk50", k: "pk", n: 50, b: 2, ic: "🎁" }, { id: "pk100", k: "pk", n: 100, b: 3, ic: "🎁" },
  { id: "al25", k: "pct", n: 25, b: 1, ic: "📒" }, { id: "al50", k: "pct", n: 50, b: 2, ic: "📒" }, { id: "al75", k: "pct", n: 75, b: 2, ic: "📒" }, { id: "al90", k: "pct", n: 90, b: 3, ic: "📒" }, { id: "al100", k: "pct", n: 100, b: 3, ic: "🏁" },
  { id: "lg1", k: "lg", n: 1, b: 1, ic: "★" }, { id: "lg5", k: "lg", n: 5, b: 2, ic: "★" }, { id: "lg10", k: "lg", n: 10, b: 3, ic: "★" },
  { id: "q10", k: "qp", n: 10, b: 1, ic: "❓" }, { id: "q50", k: "qp", n: 50, b: 1, ic: "❓" }, { id: "q100", k: "qp", n: 100, b: 2, ic: "🧠" }, { id: "qs10", k: "qbest", n: 10, b: 1, ic: "🔥" },
  { id: "tr1", k: "tr", n: 1, b: 1, ic: "🔄" }, { id: "tr10", k: "tr", n: 10, b: 1, ic: "🔄" }, { id: "pa10", k: "pa", n: 10, b: 1, ic: "🤝" },
  { id: "svc1", k: "svc", n: 1, b: 1, ic: "🧩" },
];
const ACH_GROUPS = [["pk", "ach_g_pk"], ["pct", "ach_g_al"], ["lg", "ach_g_lg"], ["qp", "ach_g_q"], ["tr", "ach_g_tr"], ["svc", "ach_g_svc"]];
const achLabel = a => t("ach_" + a.k, a.n);
function achVal(k) {
  const P = PLAYERS[UID] || {};
  if (k === "pct") return ALL.length ? Math.floor(ownedN() / ALL.length * 100) : 0;
  if (k === "svc") return visSecs().filter(s => s.items.every(c => myC()[c.k])).length;
  if (k === "pk") return (COL().pk || {}).opened || 0;
  if (k === "lg") return ALL.filter(c => (c.r === "L" || c.r === "M") && myC()[c.k]).length;
  return P[k] || 0;
}
function renderAch() {
  const got = ACH_DEFS.filter(a => ACHS[a.id]).length, earned = ACH_DEFS.filter(a => ACHS[a.id]).reduce((s, a) => s + a.b, 0);
  const groupOf = k => k === "qbest" ? "qp" : k === "pa" ? "tr" : k;
  $("#view").innerHTML = `<div class="page-h"><h1>🏅 ${t("tab_ach")}</h1><p>${t("ach_intro")}</p></div>
    <div class="q-score"><div><b>${got} / ${ACH_DEFS.length}</b><small>${t("ach_unlocked")}</small></div><div><b>${earned}</b><small>${t("ach_bonus_earned")}</small></div><div><b>${(packInfo().bonus || 0)}</b><small>${t("ach_bonus_left")}</small></div></div>
    ${ACH_GROUPS.map(([g, lk]) => `<h3 class="grp">${t(lk)}</h3><div class="ach-grid">${ACH_DEFS.filter(a => groupOf(a.k) === g).map(a => {
      const v = achVal(a.k), done = !!ACHS[a.id], pct = Math.min(100, v / a.n * 100);
      return `<div class="ach${done ? " done" : ""}"><span class="ach-ic">${a.ic}</span><span class="ach-t"><b>${achLabel(a)}</b><small>${done ? t("ach_done_on", fmtDate(ACHS[a.id])) : `${Math.min(v, a.n)} / ${a.n}`}</small><i><u style="width:${done ? 100 : pct}%"></u></i></span><span class="ach-b">✨ +${a.b}</span></div>`;
    }).join("")}</div>`).join("")}`;
}

/* ═════════ MON COMPTE ═════════ */
function renderAccount() {
  HOLD = false;
  const myCard = ACC.card && BYK[ACC.card];
  $("#view").innerHTML = `<div class="page-h"><h1>👤 ${t("tab_account")}</h1></div>
    <div class="acc-grid">
      <div class="panel">${myCard ? `<div class="acc-card">${cardHTML(myCard)}</div><p class="hint">${t("my_card_hint")}</p>` : `<div class="empty">${t("no_my_card")}</div>`}</div>
      <div class="panel">
        <form id="f-pseudo" class="form"><label>${t("pseudo")}<input name="pseudo" maxlength="24" minlength="2" required value="${esc(ACC.pseudo || "")}"></label><p class="hint left">${t("pseudo_hint")}</p><button class="cta">${t("save")}</button></form>
        <div class="form"><label>${t("language")}</label><div class="lang-pick">${LANGS.map(l => `<button type="button" data-lang="${l}" aria-pressed="${LANG === l}">${{ fr: "Français", en: "English", de: "Deutsch" }[l]}</button>`).join("")}</div></div>
        <form id="f-pw" class="form"><label>${t("current_pw")}<input type="password" name="cur" autocomplete="current-password" required></label><label>${t("new_pw")}<input type="password" name="pw" minlength="6" autocomplete="new-password" required></label><button class="cta ghost">${t("change_pw")}</button></form>
        <p class="hint left">${t("email")} : <b>${esc(USER.email)}</b></p>
        <button class="cta ghost" data-act="logout">↩︎ ${t("logout")}</button>
        <p class="ver">ACL Sticker Album · ${VERSION}</p>
      </div></div>`;
  $("#f-pseudo").addEventListener("submit", async e => {
    e.preventDefault(); const p = e.target.pseudo.value.trim();
    if (p.length < 2) return;
    try { await db.ref().update({ [`accounts/${UID}/pseudo`]: p, [`players/${UID}/p`]: p }); toast(t("saved")); } catch (er) { toast(t("err_generic")); }
  });
  $("#f-pw").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    try { await USER.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(USER.email, f.cur.value)); await USER.updatePassword(f.pw.value); f.reset(); toast(t("pw_changed")); }
    catch (er) { toast(/wrong-password|invalid-credential|invalid-login/.test(er.code || "") ? t("err_bad_pw") : t("err_generic")); }
  });
}

/* ═════════ AIDE ═════════ */
function renderHelp() {
  const W = CFG.weights || DEF.weights, tw = RARS.reduce((s, r) => s + (W[r] || 0) * ALL.filter(c => c.r === r).length, 0) || 1;
  const odds = RARS.map(r => { const n = ALL.filter(c => c.r === r).length; return `<div class="odd r-${r}"><span class="dot"></span><b>${RL(r)}</b><small>${t("rar_desc_" + r)}</small><em>${n ? (n * (W[r] || 0) / tw * 100).toFixed(1).replace(".", LANG === "en" ? "." : ",") + " %" : "—"}</em></div>`; }).join("");
  $("#view").innerHTML = `<div class="page-h"><h1>❔ ${t("tab_help")}</h1><p>${t("help_intro")}</p></div>
    <div class="help">${t("help_html", CFG)}
      <details class="hq" open><summary>💎 ${t("help_rar_t")}</summary><p>${t("help_rar_p")}</p><div class="odds-grid">${odds}</div></details>
      <details class="hq"><summary>📱 ${t("help_install_t")}</summary>${t("help_install_p")}</details>
    </div>`;
}

/* ═════════ ADMINISTRATION ═════════ */
let AD = "users", EDIT = null;
function renderAdmin() {
  if (!isAdmin()) { go("packs"); return; }
  if (!REFS.some(r => r.key === "accounts")) watch("accounts", "accounts", v => { ACCOUNTS = v || {}; });
  $("#view").innerHTML = `<div class="page-h"><h1>🛠️ ${t("tab_admin")}</h1></div>
    <div class="seg four" role="tablist">${[["users", "👥 " + t("ad_users")], ["cards", "🎴 " + t("ad_cards")], ["secs", "🗂️ " + t("ad_secs")], ["cfg", "⚙️ " + t("ad_cfg")]].map(([id, l]) => `<button role="tab" data-ad="${id}" aria-selected="${AD === id}">${l}</button>`).join("")}</div>
    <div id="ad-body"></div>`;
  ({ users: adUsers, cards: adCards, secs: adSecs, cfg: adCfg }[AD])();
}
const cardOpts = sel => `<option value="">—</option>` + ALL.filter(c => c.fam === "e").map(c => `<option value="${esc(c.k)}"${sel === c.k ? " selected" : ""}>${esc(c.n)}</option>`).join("");
function adUsers() {
  const L = Object.entries(ACCOUNTS).map(([u, a]) => ({ u, ...a })).sort((a, b) => (a.pseudo || "").localeCompare(b.pseudo || ""));
  $("#ad-body").innerHTML = `<form id="f-new-user" class="panel form inline"><h3>${t("ad_new_user")}</h3>
      <label>${t("email")}<input name="email" type="email" required></label><label>${t("pseudo")}<input name="pseudo" maxlength="24"></label>
      <label>${t("ad_role")}<select name="urole"><option value="player">${t("role_player")}</option>${isSuper() ? `<option value="admin">${t("role_admin")}</option><option value="super">${t("role_super")}</option>` : ""}</select></label>
      <label>${t("ad_linked_card")}<select name="card">${cardOpts("")}</select></label>
      <label>${t("ad_pw_opt")}<input name="password" type="text" minlength="6" autocomplete="off" placeholder="${t("ad_pw_ph")}"></label>
      <button class="cta">${t("ad_create")}</button><p class="hint left">${t("ad_create_hint")}</p></form>
    <div class="panel"><h3>${t("ad_users")} · ${L.length}</h3><input class="vt-search" id="ad-q" placeholder="🔎 ${t("search")}">
    <div class="tbl" id="ad-users">${L.map(a => `<div class="tr-u" data-u="${esc(a.u)}" data-s="${esc(trNorm((a.pseudo || "") + " " + (a.email || "")))}">
      <span class="vt-av">${esc(ini(a.pseudo))}</span><span class="u-n"><b>${esc(a.pseudo || "—")}${a.disabled ? ` <em class="off">${t("disabled")}</em>` : ""}</b><small>${esc(a.email || "")} · ${t("role_" + (a.role || "player"))}${a.card && BYK[a.card] ? " · 🎴 " + esc(BYK[a.card].n) : ""}</small></span>
      <span class="u-a"><button class="mini-btn" data-au="edit">${t("edit")}</button></span></div>`).join("")}</div></div>`;
  $("#f-new-user").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector("button"); b.disabled = true;
    const d = { email: f.email.value.trim(), pseudo: f.pseudo.value.trim(), role: f.urole.value, card: f.card.value || null, password: f.password.value || null };
    try {
      await call("adminCreateUser", d);
      if (!d.password) { await auth.sendPasswordResetEmail(d.email).catch(() => {}); toast(t("ad_created_mail")); } else toast(t("ad_created"));
      f.reset();
    } catch (er) { toast(errMsg(er)); }
    b.disabled = false;
  });
  $("#ad-q").addEventListener("input", e => { const q = trNorm(e.target.value); document.querySelectorAll("#ad-users .tr-u").forEach(r => { r.hidden = q && !r.dataset.s.includes(q); }); });
}
function adUserSheet(u) {
  const a = ACCOUNTS[u]; if (!a) return;
  openSheet(`<form id="f-user" class="form"><h3>${esc(a.pseudo || a.email)}</h3><p class="muted">${esc(a.email)}</p>
    <label>${t("pseudo")}<input name="pseudo" maxlength="24" value="${esc(a.pseudo || "")}"></label>
    <label>${t("ad_linked_card")}<select name="card">${cardOpts(a.card)}</select></label>
    ${isSuper() ? `<label>${t("ad_role")}<select name="urole">${["player", "admin", "super"].map(r => `<option value="${r}"${(a.role || "player") === r ? " selected" : ""}>${t("role_" + r)}</option>`).join("")}</select></label>` : ""}
    <button class="cta">${t("save")}</button></form>
    <form id="f-upw" class="form"><label>${t("ad_set_pw")}<input name="pw" type="text" minlength="6" autocomplete="off" required></label><button class="cta ghost">${t("ad_set_pw_btn")}</button></form>
    <div class="form row"><button class="cta ghost" data-au2="reset">✉️ ${t("ad_send_reset")}</button><button class="cta ghost" data-au2="toggle">${a.disabled ? t("ad_enable") : t("ad_disable")}</button>${isSuper() && u !== UID ? `<button class="cta danger" data-au2="del">🗑️ ${t("delete")}</button>` : ""}</div>`);
  const sheet = $("#sheet-in");
  sheet.querySelector("#f-user").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, d = { uid: u, pseudo: f.pseudo.value.trim(), card: f.card.value || null };
    if (f.urole && f.urole.value !== (a.role || "player")) d.role = f.urole.value;
    try { await call("adminUpdateUser", d); toast(t("saved")); closeSheet(); } catch (er) { toast(errMsg(er)); }
  });
  sheet.querySelector("#f-upw").addEventListener("submit", async e => {
    e.preventDefault();
    try { await call("adminSetPassword", { uid: u, password: e.target.pw.value }); toast(t("pw_changed")); e.target.reset(); } catch (er) { toast(errMsg(er)); }
  });
  sheet.addEventListener("click", async e => {
    const b = e.target.closest("[data-au2]"); if (!b) return;
    if (b.dataset.au2 === "reset") { try { await auth.sendPasswordResetEmail(a.email); toast(t("ad_reset_sent")); } catch (er) { toast(t("err_generic")); } }
    if (b.dataset.au2 === "toggle") { try { await call("adminUpdateUser", { uid: u, disabled: !a.disabled }); toast(t("saved")); closeSheet(); } catch (er) { toast(errMsg(er)); } }
    if (b.dataset.au2 === "del" && confirm(t("ad_confirm_del", a.pseudo || a.email))) { try { await call("adminDeleteUser", { uid: u }); toast(t("deleted")); closeSheet(); } catch (er) { toast(errMsg(er)); } }
  });
}
function adCards() {
  const all = Object.entries(CARDS).map(([k, c]) => ({ k, ...c }));
  $("#ad-body").innerHTML = `<div class="panel"><div class="row-h"><h3>${t("ad_cards")} · ${all.length}</h3><span class="row"><button class="cta ghost small" data-adc="rar">↻ ${t("ad_recalc_rar")}</button><button class="cta ghost small" data-adc="stats">↻ ${t("ad_recalc_stats")}</button><button class="cta small" data-adc="new">＋ ${t("ad_new_card")}</button></span></div>
    ${SECLIST.map(s => { const cs = all.filter(c => c.sec === s.id).sort((a, b) => (a.ord || 99) - (b.ord || 99) || (a.name || "").localeCompare(b.name || "")); return `<h4 class="grp">${esc(s.ic || "")} ${esc(loc(s.name))} · ${cs.length}</h4>
      ${cs.length ? `<div class="ad-cards">${cs.map(c => `<button class="ad-card${c.active === false ? " off" : ""}" data-adc="edit" data-k="${esc(c.k)}">${BYK[c.k] ? cardHTML(BYK[c.k]) : `<div class="stk-empty"><span class="nm2">${esc(c.name)}</span><span class="rt">${t("inactive")}</span></div>`}<small>${hasQuiz(c.k) ? "❓✓" : "❓—"} ${c.rf ? "· 🔒" : ""}</small></button>`).join("")}</div>` : `<p class="hint left">${t("ad_sec_empty")}</p>`}`; }).join("")}
    ${all.filter(c => !SECS[c.sec]).length ? `<h4 class="grp">⚠️ ${t("ad_no_sec")}</h4><div class="ad-cards">${all.filter(c => !SECS[c.sec]).map(c => `<button class="ad-card" data-adc="edit" data-k="${esc(c.k)}"><div class="stk-empty"><span class="nm2">${esc(c.name)}</span></div></button>`).join("")}</div>` : ""}</div>`;
}
const slug = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
async function adCardSheet(k) {
  const c = k ? { k, ...CARDS[k] } : { sec: (SECLIST[0] || {}).id, fam: (SECLIST[0] || {}).fam || "e", yr: new Date().getFullYear(), active: true, rf: false, role: {} };
  const q = (k && QUIZ[k] && QUIZ[k].s) || {};
  let key = null;
  if (k) { try { key = (await db.ref(`quizKey/${k}`).once("value")).val(); } catch (e) {} }
  const ql = l => [0, 1, 2].map(i => `<input name="q_${l}_${i}" value="${esc((q[l] || [])[i] || "")}" placeholder="${t("statement")} ${"ABC"[i]}${l === "fr" ? "" : ` (${l.toUpperCase()})`}">`).join("");
  const curPh = k && CARDS[k].ph ? await db.ref(`cardPhotos/${k}`).once("value").then(s => s.val()).catch(() => null) : null;
  openSheet(`<form id="f-card" class="form wide"><h3>${k ? esc(c.name) : t("ad_new_card")}</h3>
    <div class="cols"><div>
      <label>${t("ad_name")}<input name="cname" required maxlength="40" value="${esc(c.name || "")}"></label>
      <label>${t("ad_section")}<select name="sec">${SECLIST.map(s => `<option value="${esc(s.id)}" data-fam="${esc(s.fam || "e")}"${c.sec === s.id ? " selected" : ""}>${esc(s.ic || "")} ${esc(loc(s.name))}</option>`).join("")}</select></label>
      <label>${t("ad_role_fr")}<input name="role_fr" maxlength="60" value="${esc((c.role || {}).fr || "")}"></label>
      <label>${t("ad_role_en")}<input name="role_en" maxlength="60" value="${esc((c.role || {}).en || "")}"></label>
      <label>${t("ad_role_de")}<input name="role_de" maxlength="60" value="${esc((c.role || {}).de || "")}"></label>
      <div class="row"><label>${t("ad_year")}<input name="yr" type="number" min="1900" max="2100" value="${esc(c.yr || "")}"></label><label>${t("ad_order")}<input name="ord" type="number" value="${esc(c.ord || "")}"></label></div>
      <label>${t("ad_rarity")}<select name="rar"><option value="">${t("ad_rar_auto")}</option>${RARS.map(r => `<option value="${r}"${c.rf && c.r === r ? " selected" : ""}>${t("ad_rar_forced")} : ${RL(r)}</option>`).join("")}</select></label>
      <p class="hint left" id="rar-prev"></p>
      <label class="chk"><input type="checkbox" name="active"${c.active !== false ? " checked" : ""}> ${t("ad_active")}</label>
    </div><div>
      <label>${t("ad_photo")}</label><div class="ph-box"><img id="ph-prev" alt=""${curPh ? ` src="${curPh}"` : " hidden"}><input type="file" accept="image/*" id="ph-file"><button type="button" class="mini-btn" id="ph-del"${curPh ? "" : " hidden"}>${t("ad_photo_del")}</button></div>
      <p class="hint left">${t("ad_photo_hint")}</p>
      <label>${t("ad_quiz")}</label><p class="hint left">${t("ad_quiz_hint")}</p>
      <div class="qz">${ql("fr")}</div>
      <label>${t("ad_lie")}</label><div class="row lie">${[0, 1, 2].map(i => `<label class="chk"><input type="radio" name="lie" value="${i}"${key === i ? " checked" : ""}> ${"ABC"[i]}</label>`).join("")}</div>
      <details><summary>${t("ad_quiz_tr")}</summary><div class="qz">${ql("en")}</div><div class="qz">${ql("de")}</div></details>
    </div></div>
    <div class="row"><button class="cta">${t("save")}</button>${k ? `<button type="button" class="cta danger" id="card-del">🗑️ ${t("delete")}</button>` : ""}</div></form>`);
  const f = $("#f-card");
  let newPh; // undefined = inchangée, null = supprimée, string = nouvelle
  const prev = () => { const fam = f.sec.selectedOptions[0] ? f.sec.selectedOptions[0].dataset.fam : "e"; $("#rar-prev").textContent = f.rar.value ? "" : fam === "e" ? t("ad_rar_auto_is", RL(rarOf(f.yr.value))) : t("ad_rar_auto_c"); };
  f.addEventListener("input", prev); prev();
  $("#ph-file").addEventListener("change", async e => {
    const file = e.target.files[0]; if (!file) return;
    const fam = f.sec.selectedOptions[0] ? f.sec.selectedOptions[0].dataset.fam : "e";
    newPh = await resizeImage(file, fam === "x" ? 640 : 720, fam === "x");
    $("#ph-prev").src = newPh; $("#ph-prev").hidden = false; $("#ph-del").hidden = false;
  });
  $("#ph-del").addEventListener("click", () => { newPh = null; $("#ph-prev").hidden = true; $("#ph-prev").removeAttribute("src"); $("#ph-del").hidden = true; $("#ph-file").value = ""; });
  if (k) $("#card-del").addEventListener("click", async () => {
    if (!confirm(t("ad_confirm_del", c.name))) return;
    try { await db.ref().update({ [`cards/${k}`]: null, [`cardPhotos/${k}`]: null, [`quiz/${k}`]: null, [`quizKey/${k}`]: null }); PH.delete(k); toast(t("deleted")); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const fam = f.sec.selectedOptions[0].dataset.fam || "e", name = f.cname.value.trim();
    let id = k || slug(name) || "card";
    if (!k) { let n = 1, base = id; while (CARDS[id]) id = `${base}-${++n}`; }
    const forced = f.rar.value || null, r = forced || (fam === "e" ? rarOf(f.yr.value) : "C");
    const card = { sec: f.sec.value, fam, name, role: { fr: f.role_fr.value.trim(), en: f.role_en.value.trim(), de: f.role_de.value.trim() }, yr: +f.yr.value || null, ord: +f.ord.value || null, r, rf: !!forced, active: f.active.checked,
      ph: newPh === undefined ? !!(k && CARDS[k].ph) : !!newPh };
    const lines = l => [0, 1, 2].map(i => f[`q_${l}_${i}`].value.trim());
    const fr = lines("fr"), en = lines("en"), de = lines("de"), lie = f.lie.value;
    const upd = { [`cards/${id}`]: card };
    if (fr.every(Boolean)) {
      if (lie === "") { toast(t("ad_need_lie")); return; }
      upd[`quiz/${id}`] = { s: { fr, ...(en.every(Boolean) ? { en } : {}), ...(de.every(Boolean) ? { de } : {}) } };
      upd[`quizKey/${id}`] = +lie;
    } else if (fr.some(Boolean)) { toast(t("ad_need_3")); return; }
    else { upd[`quiz/${id}`] = null; upd[`quizKey/${id}`] = null; }
    if (newPh !== undefined) { upd[`cardPhotos/${id}`] = newPh; PH.delete(id); }
    try { await db.ref().update(upd); toast(t("saved")); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
}
function resizeImage(file, max, png) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement("canvas");
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      res(png ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", .82));
    };
    img.onerror = rej; img.src = url;
  });
}
function adSecs() {
  $("#ad-body").innerHTML = `<div class="panel"><div class="row-h"><h3>${t("ad_secs")}</h3><button class="cta small" data-ads="new">＋ ${t("ad_new_sec")}</button></div>
    <p class="hint left">${t("ad_secs_hint")}</p>
    <div class="tbl">${SECLIST.map(s => `<div class="tr-u"><span class="vt-av" style="background:${esc(s.col)};color:#111">${esc(s.ic || "")}</span><span class="u-n"><b>${esc(loc(s.name))}</b><small>${t("fam_" + (s.fam || "e"))} · ${t("ad_order")} ${s.ord || 0} · ${(s.items || []).length} ${t("cards_n")}</small></span><span class="u-a"><button class="mini-btn" data-ads="edit" data-id="${esc(s.id)}">${t("edit")}</button></span></div>`).join("")}</div></div>`;
}
function adSecSheet(id) {
  const s = id ? SECS[id] : { fam: "e", ord: SECLIST.length + 1, ic: "🏢", col: "#8fd3ff", name: {}, sub: {} };
  openSheet(`<form id="f-sec" class="form"><h3>${id ? esc(loc(s.name)) : t("ad_new_sec")}</h3>
    <label>${t("ad_fam")}<select name="fam">${["e", "v", "x"].map(f => `<option value="${f}"${s.fam === f ? " selected" : ""}>${t("fam_" + f)}</option>`).join("")}</select></label>
    ${LANGS.map(l => `<label>${t("ad_sec_name")} (${l.toUpperCase()})<input name="name_${l}" maxlength="40" value="${esc((s.name || {})[l] || "")}"${l === "fr" ? " required" : ""}></label><label>${t("ad_sec_sub")} (${l.toUpperCase()})<input name="sub_${l}" maxlength="80" value="${esc((s.sub || {})[l] || "")}"></label>`).join("")}
    <div class="row"><label>${t("ad_icon")}<input name="ic" maxlength="4" value="${esc(s.ic || "")}"></label><label>${t("ad_color")}<input name="col" type="color" value="${esc(s.col || "#8fd3ff")}"></label><label>${t("ad_order")}<input name="ord" type="number" value="${esc(s.ord || 0)}"></label></div>
    <div class="row"><button class="cta">${t("save")}</button>${id ? `<button type="button" class="cta danger" id="sec-del">🗑️ ${t("delete")}</button>` : ""}</div></form>`);
  const f = $("#f-sec");
  f.addEventListener("submit", async e => {
    e.preventDefault();
    let sid = id || slug(f.name_fr.value) || "section"; if (!id) { let n = 1, b = sid; while (SECS[sid]) sid = `${b}-${++n}`; }
    const v = { fam: f.fam.value, ord: +f.ord.value || 0, ic: f.ic.value.trim(), col: f.col.value, name: Object.fromEntries(LANGS.map(l => [l, f["name_" + l].value.trim()])), sub: Object.fromEntries(LANGS.map(l => [l, f["sub_" + l].value.trim()])) };
    try { await db.ref(`sections/${sid}`).set(v); toast(t("saved")); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
  if (id) $("#sec-del").addEventListener("click", async () => {
    if (Object.values(CARDS).some(c => c.sec === id)) { toast(t("ad_sec_not_empty")); return; }
    if (!confirm(t("ad_confirm_del", loc(s.name)))) return;
    try { await db.ref(`sections/${id}`).remove(); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
}
function adCfg() {
  const c = { ...DEF, ...CFG }, W = { ...DEF.weights, ...(c.weights || {}) }, S = { ...DEF.seniority, ...(c.seniority || {}) };
  $("#ad-body").innerHTML = `<form id="f-cfg" class="panel form"><h3>${t("ad_cfg")}</h3>
    <div class="row wrap">
      <label>${t("cfg_ppd")}<input name="packsPerDay" type="number" min="0" max="20" value="${c.packsPerDay}"></label>
      <label>${t("cfg_size")}<input name="packSize" type="number" min="1" max="10" value="${c.packSize}"></label>
      <label>${t("cfg_cap")}<input name="cap" type="number" min="1" max="100" value="${c.cap}"></label>
      <label>${t("cfg_welcome")}<input name="welcome" type="number" min="0" max="50" value="${c.welcome}"></label>
      <label class="chk"><input type="checkbox" name="weekends"${c.weekends ? " checked" : ""}> ${t("cfg_weekends")}</label></div>
    <div class="row wrap"><label>${t("cfg_start")}<input name="start" type="date" value="${esc(c.start || "")}"></label><label>${t("cfg_end")}<input name="end" type="date" value="${esc(c.end || "")}"></label>
      <label>${t("cfg_tmax")}<input name="tradeMax" type="number" min="1" max="10" value="${c.tradeMax}"></label><label>${t("cfg_ttl")}<input name="tradeTtlH" type="number" min="1" max="720" value="${c.tradeTtlH}"></label></div>
    <h4 class="grp">${t("cfg_weights")}</h4><p class="hint left">${t("cfg_weights_hint")}</p>
    <div class="row wrap">${RARS.slice().reverse().map(r => `<label>${RL(r)}<input name="w_${r}" type="number" step="0.001" min="0" value="${W[r]}"></label>`).join("")}</div>
    <h4 class="grp">${t("cfg_sen")}</h4><p class="hint left">${t("cfg_sen_hint")}</p>
    <div class="row wrap">${["R", "E", "L", "M"].map(r => `<label>${RL(r)} ≥ <input name="s_${r}" type="number" min="0" max="60" value="${S[r]}"></label>`).join("")}</div>
    <button class="cta">${t("save")}</button></form>`;
  $("#f-cfg").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, n = x => +f[x].value;
    const v = { packsPerDay: n("packsPerDay"), packSize: n("packSize"), cap: n("cap"), welcome: n("welcome"), weekends: f.weekends.checked, start: f.start.value, end: f.end.value, tradeMax: n("tradeMax"), tradeTtlH: n("tradeTtlH"),
      weights: Object.fromEntries(RARS.map(r => [r, +f["w_" + r].value])), seniority: Object.fromEntries(["R", "E", "L", "M"].map(r => [r, n("s_" + r)])) };
    try { await db.ref("config/game").set(v); toast(t("saved")); } catch (er) { toast(t("err_generic")); }
  });
}
async function recalcRarities() {
  const upd = {}; let n = 0;
  Object.entries(CARDS).forEach(([k, c]) => { if (c.fam === "e" && !c.rf && c.yr) { const r = rarOf(c.yr); if (r !== c.r) { upd[`cards/${k}/r`] = r; n++; } } });
  try { if (n) await db.ref().update(upd); toast(t("ad_recalc_done", n)); } catch (e) { toast(t("err_generic")); }
}

/* ═════════ événements ═════════ */
document.addEventListener("click", e => {
  const vt = e.target.closest("[data-vt]"); if (vt && TAB === "trades" || vt && vt.dataset.vt === "gotok") { trClick(vt); return; }
  if (vt && vt.dataset.vt === "zoom") { openModal(vt.dataset.k); return; }
  const g = e.target.closest("[data-go]"); if (g) { closeSheet(); go(g.dataset.go); return; }
  const l = e.target.closest("[data-lang]"); if (l) { setLang(l.dataset.lang); return; }
  const a = e.target.closest("[data-act]");
  if (a) { if (a.dataset.act === "logout") auth.signOut(); else if (a.dataset.act === "again") renderPacks(); return; }
  if (e.target.closest("#vg-prev")) { turn(-1); return; }
  if (e.target.closest("#vg-next")) { turn(1); return; }
  const p = e.target.closest("[data-pg]"); if (p) { goPage(+p.dataset.pg); return; }
  const s = e.target.closest("#vg-book .stk"); if (s && !swiped) { openModal(s.dataset.k); return; }
  const qf = e.target.closest("[data-qf]"); if (qf) { QF = qf.dataset.qf; renderQuiz(); return; }
  const qz = e.target.closest("[data-quiz]"); if (qz) { openQuiz(qz.dataset.quiz); return; }
  const qa = e.target.closest("[data-qa]"); if (qa && !qa.disabled) { answerQuiz(qa.dataset.qk, +qa.dataset.qa, qa); return; }
  const rk = e.target.closest("[data-rk]"); if (rk) { RK = rk.dataset.rk; renderRank(); return; }
  const ad = e.target.closest("[data-ad]"); if (ad) { AD = ad.dataset.ad; renderAdmin(); return; }
  const au = e.target.closest("[data-au]"); if (au) { adUserSheet(au.closest("[data-u]").dataset.u); return; }
  const adc = e.target.closest("[data-adc]");
  if (adc) { const x = adc.dataset.adc; if (x === "new") adCardSheet(null); else if (x === "edit") adCardSheet(adc.dataset.k); else if (x === "rar") recalcRarities(); else if (x === "stats") call("adminRefreshAll").then(r => toast(t("ad_stats_done", r.n))).catch(er => toast(errMsg(er))); return; }
  const ads = e.target.closest("[data-ads]"); if (ads) { adSecSheet(ads.dataset.ads === "edit" ? ads.dataset.id : null); return; }
  if (swiped) swiped = false;
});
document.addEventListener("change", e => { if (e.target.id === "vg-secsel") goPage(+e.target.value); });
document.addEventListener("input", e => {
  if (e.target.id !== "vt-q") return;
  TR.q = e.target.value; const c = e.target.selectionStart;
  renderTrades();
  const el = $("#vt-q"); if (el) { el.focus(); try { el.setSelectionRange(c, c); } catch (er) {} }
});
let sx = null, swiped = false;
document.addEventListener("pointerdown", e => { if (e.target.closest("#vg-book")) { sx = e.clientX; swiped = false; } });
document.addEventListener("pointerup", e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) { swiped = true; turn(dx < 0 ? 1 : -1); } });
document.addEventListener("keydown", e => {
  const m = $("#vg-modal");
  if (e.key === "Escape") { if (m && !m.hidden) { closeModal(); return; } if (!$("#sheet")?.hidden) { closeSheet(); return; } }
  if (TAB !== "album" || (m && !m.hidden) || document.querySelector(".wo, .pz") || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return;
  if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1);
});
let wasSingle = null;
addEventListener("resize", () => { if (TAB !== "album") return; const s = single(); if (s !== wasSingle) { wasSingle = s; if (!turning) renderBook(); } else if (!turning) { const b = $("#vg-book"); if (b) fixBookHeight(b); } });

/* ═════════ connexion ═════════ */
function renderLogin(msg) {
  document.documentElement.lang = LANG;
  $("#app").innerHTML = `<div class="login">
    <div class="login-fan">${["C", "L", "R"].map((r, i) => `<div class="lf lf${i}"><div class="card r-${r}"><div class="card-in"><div class="face front cover-face">${coverHTML()}</div></div></div></div>`).join("")}</div>
    <div class="brand big"><img class="acl-logo lg" src="logo.png" alt="ACL"><span>Sticker Album</span></div>
    <p class="login-sub">${t("login_sub")}</p>
    <form id="f-login" class="form login-form"><label>${t("email")}<input name="email" type="email" autocomplete="username" required></label>
      <label>${t("password")}<input name="pw" type="password" autocomplete="current-password" required></label>
      ${msg ? `<p class="err">${msg}</p>` : ""}<button class="cta">${t("login")}</button>
      <button type="button" class="link" id="forgot">${t("forgot")}</button></form>
    <p class="hint">${t("login_help")}</p>
    <div class="menu-langs center">${LANGS.map(l => `<button data-lang-login="${l}" aria-pressed="${LANG === l}">${l.toUpperCase()}</button>`).join("")}</div></div>`;
  $("#f-login").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector(".cta"); b.disabled = true;
    try { await auth.signInWithEmailAndPassword(f.email.value.trim(), f.pw.value); }
    catch (er) { renderLogin(/too-many/.test(er.code || "") ? t("err_too_many") : t("err_login")); }
  });
  $("#forgot").addEventListener("click", async () => {
    const em = $("#f-login").email.value.trim();
    if (!em) { toastLogin(t("forgot_need_email")); return; }
    try { await auth.sendPasswordResetEmail(em); } catch (er) {}
    toastLogin(t("forgot_sent"));
  });
  document.querySelectorAll("[data-lang-login]").forEach(b => b.addEventListener("click", () => { LANG = b.dataset.langLogin; try { localStorage.setItem("acl_lang", LANG); } catch (e) {} renderLogin(); }));
}
function toastLogin(m) { let p = $(".login .err"); if (!p) { p = document.createElement("p"); p.className = "err"; $("#f-login .cta").before(p); } p.textContent = m; }

function watch(key, path, fn) {
  const ref = db.ref(path), cb = s => { fn(s.val()); LOADED.add(key); refresh(); };
  ref.on("value", cb, err => console.warn(path, err));
  REFS.push({ key, ref, cb });
}
let SINCE = 0;
auth.onAuthStateChanged(async u => {
  REFS.forEach(r => r.ref.off("value", r.cb)); REFS.length = 0; LOADED = new Set();
  USER = u; UID = u ? u.uid : null;
  ALLCOL = {}; PLAYERS = {}; TRADES = {}; QS = {}; ACHS = {}; ACCOUNTS = {}; ACC = null; COVER = null;
  if (!u) { renderLogin(); return; }
  SINCE = Date.now();
  try { TAB = localStorage.getItem("acl_tab") || "packs"; } catch (e) {}
  db.ref(".info/serverTimeOffset").on("value", s => { OFFSET = s.val() || 0; });
  watch("acc", `accounts/${UID}`, v => {
    const first = !ACC; ACC = v || { pseudo: (u.email || "").split("@")[0], role: "player" };
    if (first && ACC.lang && LANGS.includes(ACC.lang) && ACC.lang !== LANG) { LANG = ACC.lang; try { localStorage.setItem("acl_lang", LANG); } catch (e) {} }
  });
  watch("cfg", "config/game", v => { CFG = { ...DEF, ...(v || {}), weights: { ...DEF.weights, ...((v || {}).weights || {}) } }; });
  watch("secs", "sections", v => { SECS = v || {}; });
  watch("cards", "cards", v => { CARDS = v || {}; COVER = null; });
  watch("quiz", "quiz", v => { QUIZ = v || {}; });
  watch("col", "col", v => { ALLCOL = v || {}; });
  watch("players", "players", v => { PLAYERS = v || {}; });
  watch("trades", "trades", v => { TRADES = v || {}; watchTradeNews(); });
  watch("qs", `qs/${UID}`, v => { QS = v || {}; });
  watch("ach", `ach/${UID}`, v => { ACHS = v || {}; });
  shell(); renderAll();
  try { if (!localStorage.getItem("acl_welcome")) { localStorage.setItem("acl_welcome", "1"); setTimeout(() => openSheet(`<div class="welcome">${t("welcome_html")}<div class="reveal-actions"><button class="cta" data-sheet-close>${t("lets_go")}</button><button class="cta ghost" data-go="help">${t("tab_help")}</button></div></div>`), 600); } } catch (e) {}
});
})();
