/* ACL Sticker Album — application V1
   Moteur des cartes, de l'album et des échanges repris de Happy Monday (copie, adaptée).
   Tout ce qui compte (tirage, quiz, échanges, comptes) est validé par les fonctions serveur. */
(() => {
"use strict";
const VERSION = "V4.73 · 30/12/2026";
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
let MSG = null; try { if (firebase.messaging && firebase.messaging.isSupported()) MSG = firebase.messaging(); } catch (e) {}
/* chargement visible : bouton touché en attente + pastille « Envoi en cours… » si l'action dure */
let BUSY_N = 0, BUSY_T = 0, LAST_BTN = null;
document.addEventListener("click", e => { LAST_BTN = e.target.closest && e.target.closest("button, .cta, [data-act]"); }, true);
document.addEventListener("submit", e => { LAST_BTN = e.submitter || (e.target && e.target.querySelector("button[type=submit], button:not([type])")); }, true);
function withBusy(p) {
  const b = LAST_BTN && document.contains(LAST_BTN) ? LAST_BTN : null; LAST_BTN = null;
  if (b) { b.classList.add("is-busy"); b.setAttribute("aria-busy", "true"); }
  if (!BUSY_N++) BUSY_T = setTimeout(() => { let el = document.getElementById("busy-pill"); if (!el) { el = document.createElement("div"); el.id = "busy-pill"; el.setAttribute("role", "status"); document.body.appendChild(el); } el.innerHTML = `<i class="spin"></i>${typeof t === "function" ? t("busy_send") : "…"}`; el.classList.add("on"); }, 250);
  const done = () => { if (b) { b.classList.remove("is-busy"); b.removeAttribute("aria-busy"); } if (!--BUSY_N) { clearTimeout(BUSY_T); const el = document.getElementById("busy-pill"); if (el) el.classList.remove("on"); } };
  return Promise.resolve(p).then(v => { done(); return v; }, e => { done(); throw e; });
}
const call = (name, data) => { const p = fns.httpsCallable(name)(data || {}).then(r => r.data); return (data && data.warm) || name === "openPack" ? p : withBusy(p); };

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

/* ═════════ mode sombre ═════════ */
let THEME = (() => { try { return localStorage.getItem("acl_theme") === "dark" ? "dark" : "light"; } catch (e) { return "light"; } })();
let SKIN_DARK = false; // l'habillage du Nouvel An passe l'appli en fond sombre
function applyTheme() {
  const dk = THEME === "dark" || SKIN_DARK; document.documentElement.dataset.theme = dk ? "dark" : "light";
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dk ? "#111111" : "#E9EBF3";
}
function setTheme(th) { THEME = th === "dark" ? "dark" : "light"; try { localStorage.setItem("acl_theme", THEME); } catch (e) {} applyTheme(); if (UID) renderChrome(); if (TAB === "account") renderAll(); }
applyTheme();
const FLAGS = {
  fr: '<svg class="flag" viewBox="0 0 3 2" aria-hidden="true"><path fill="#002395" d="M0 0h1v2H0z"/><path fill="#fff" d="M1 0h1v2H1z"/><path fill="#ED2939" d="M2 0h1v2H2z"/></svg>',
  en: '<svg class="flag" viewBox="0 0 60 40" aria-hidden="true"><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#C8102E" stroke-width="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="12" d="M30 0v40M0 20h60"/><path stroke="#C8102E" stroke-width="7" d="M30 0v40M0 20h60"/></svg>',
  de: '<svg class="flag" viewBox="0 0 5 3" aria-hidden="true"><path fill="#000" d="M0 0h5v1H0z"/><path fill="#DD0000" d="M0 1h5v1H0z"/><path fill="#FFCE00" d="M0 2h5v1H0z"/></svg>',
};
/* langues parlées : drapeaux ronds stylisés */
const SPOKEN = ["lb", "fr", "de", "en", "pt", "it", "es", "nl", "kea", "pl", "ro", "el", "hr", "sr", "sq", "tr", "ru", "uk", "cs", "hu", "sv", "da", "fi", "ar", "zh", "ja"];
const LG_NAT = { lb: "Lëtzebuergesch", fr: "Français", de: "Deutsch", en: "English", pt: "Português", it: "Italiano", es: "Español", nl: "Nederlands", kea: "Kriolu", pl: "Polski", ro: "Română", el: "Ελληνικά", hr: "Hrvatski", sr: "Srpski", sq: "Shqip", tr: "Türkçe", ru: "Русский", uk: "Українська", cs: "Čeština", hu: "Magyar", sv: "Svenska", da: "Dansk", fi: "Suomi", ar: "العربية", zh: "中文", ja: "日本語" };
const lgLoc = l => { try { return new Intl.DisplayNames([LANG], { type: "language" }).of(l) || ""; } catch (e) { return ""; } }; // pour la recherche (« allemand » trouve Deutsch)
const LFLAG = (() => { const h = c => c.map((x, i) => `<rect y="${i * 20 / c.length}" width="20" height="${20 / c.length + .1}" fill="${x}"/>`).join(""), v = c => c.map((x, i) => `<rect x="${i * 20 / c.length}" width="${20 / c.length + .1}" height="20" fill="${x}"/>`).join("");
  const nord = (bg, cr, inn) => `<rect width="20" height="20" fill="${bg}"/><path stroke="${cr}" stroke-width="${inn ? 5 : 3.4}" d="M7.5 0v20M0 10h20"/>${inn ? `<path stroke="${inn}" stroke-width="2.4" d="M7.5 0v20M0 10h20"/>` : ""}`;
  return { lb: h(["#EF3340", "#fff", "#00A3E0"]), fr: v(["#002395", "#fff", "#ED2939"]), de: h(["#000", "#DD0000", "#FFCE00"]), it: v(["#009246", "#fff", "#CE2B37"]), nl: h(["#AE1C28", "#fff", "#21468B"]), pl: h(["#fff", "#DC143C"]), ro: v(["#002B7F", "#FCD116", "#CE1126"]),
    ru: h(["#fff", "#0039A6", "#D52B1E"]), uk: h(["#0057B7", "#FFD700"]), hu: h(["#CE2939", "#fff", "#477050"]), sr: h(["#C6363C", "#0C4076", "#fff"]),
    hr: h(["#FF0000", "#fff", "#171796"]) + '<rect x="7.4" y="6" width="5.2" height="6.4" rx="1" fill="#fff" stroke="#FF0000" stroke-width=".6"/><path fill="#FF0000" d="M7.4 6h1.7v1.6H7.4zM10.9 6h1.7v1.6h-1.7zM9.1 7.6h1.8v1.6H9.1zM7.4 9.2h1.7v1.6H7.4zM10.9 9.2h1.7v1.6h-1.7z"/>',
    es: '<rect width="20" height="20" fill="#AA151B"/><rect y="5" width="20" height="10" fill="#F1BF00"/>',
    pt: '<rect width="20" height="20" fill="#DA291C"/><rect width="8" height="20" fill="#046A38"/><circle cx="8" cy="10" r="3.2" fill="#FFE900" stroke="#DA291C" stroke-width=".8"/>',
    en: '<rect width="20" height="20" fill="#012169"/><path stroke="#fff" stroke-width="4" d="M0 0l20 20M20 0L0 20"/><path stroke="#C8102E" stroke-width="1.4" d="M0 0l20 20M20 0L0 20"/><path stroke="#fff" stroke-width="6" d="M10 0v20M0 10h20"/><path stroke="#C8102E" stroke-width="3.4" d="M10 0v20M0 10h20"/>',
    kea: '<rect width="20" height="20" fill="#003893"/><rect y="11" width="20" height="4" fill="#fff"/><rect y="12.3" width="20" height="1.4" fill="#CF2027"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<circle cx="${(7.5 + 4 * Math.cos(i * .628)).toFixed(2)}" cy="${(13 + 4 * Math.sin(i * .628)).toFixed(2)}" r=".75" fill="#F7D116"/>`).join(""),
    el: '<rect width="20" height="20" fill="#0D5EAF"/>' + [1, 3, 5, 7].map(i => `<rect y="${i * 2.22}" width="20" height="2.22" fill="#fff"/>`).join("") + '<rect width="11.1" height="11.1" fill="#0D5EAF"/><path stroke="#fff" stroke-width="2.22" d="M5.55 0v11.1M0 5.55h11.1"/>',
    sq: '<rect width="20" height="20" fill="#E41E20"/><path fill="#000" d="M10 4.5l1.6 2.2 2.8-1.4-.6 3 2.4 1.2-2.6 1.3.8 2.8-2.9-.8L10 15.5l-1.5-2.7-2.9.8.8-2.8L3.8 9.5l2.4-1.2-.6-3 2.8 1.4z"/>',
    tr: '<rect width="20" height="20" fill="#E30A17"/><circle cx="8.2" cy="10" r="4.6" fill="#fff"/><circle cx="9.3" cy="10" r="3.7" fill="#E30A17"/><path fill="#fff" d="M13.6 10l-2.2.7 1.4-1.9v2.4l-1.4-1.9z"/>',
    cs: h(["#fff", "#D7141A"]) + '<path fill="#11457E" d="M0 0l10 10L0 20z"/>',
    sv: nord("#006AA7", "#FECC00"), da: nord("#C8102E", "#fff"), fi: nord("#fff", "#003580"),
    ar: '<rect width="20" height="20" fill="#0F7A4A"/><text x="10" y="14.3" font-size="10" text-anchor="middle" fill="#fff" font-family="serif" font-weight="700">ع</text>',
    zh: '<rect width="20" height="20" fill="#DE2910"/><path fill="#FFDE00" d="M6 3.5l1 3 3.1.1-2.5 1.9.9 3-2.5-1.8-2.6 1.8.9-3-2.5-1.9 3.1-.1z"/>',
    ja: '<rect width="20" height="20" fill="#fff"/><circle cx="10" cy="10" r="4.6" fill="#BC002D"/>' }; })();
const lflag = l => LFLAG[l] ? `<span class="lfl" title="${esc(LG_NAT[l] || l)}"><svg viewBox="0 0 20 20" aria-hidden="true">${LFLAG[l]}</svg></span>` : "";
const LANG_NAMES = { fr: "Français", en: "English", de: "Deutsch" };
const pushOn = () => { try { return localStorage.getItem("acl_push") === "1" && "Notification" in window && Notification.permission === "granted"; } catch (e) { return false; } };
const pushSwitch = () => `<button class="tgl" data-push-tgl role="switch" aria-checked="${pushOn()}"><span>${t("notif_push")}</span><i><b></b></i></button>`;
const themeSwitch = () => `<button class="tgl" data-theme-tgl role="switch" aria-checked="${THEME === "dark"}"><span>${t("dark_mode")}</span><i><b></b></i></button>`;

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
/* Rencontres activables (config/meet) : ouvertes à tous pendant les périodes, et pour l'intégration des nouveaux */
let MEETC = null;
const meetC = () => ({ on: true, integ: true, days: 30, ...(MEETC || {}) });
const meetPer = c => Object.values(c.per || {}).filter(p => p && p.from);
const meetAll = (c = meetC(), d = dayNum()) => c.on !== false && (!meetPer(c).length || meetPer(c).some(p => evOn(p, d)));
const meetIsNew = (k, c = meetC(), d = dayNum()) => { const x = k && CARDS[k]; if (c.integ === false || !x || !okSince(x.since)) return false; const n = d - dateDay(x.since); return n >= 0 && n < (+c.days || 30); };
const meetNewbies = (c = meetC()) => Object.keys(CARDS).filter(k => (CARDS[k].fam || "e") === "e" && CARDS[k].active !== false && meetIsNew(k, c));
const meetOpenNow = () => meetAll() || meetNewbies().length > 0;
const errMsg = e => { const k = "err_" + String((e && e.message) || "").replace(/[^\w-]/g, ""); const m = t(k); return m === k ? t("err_generic") : m; };

/* ═════════ données ═════════ */
const DEF = { packsPerDay: 2, packSize: 5, cap: 10, welcome: 5, weekends: false, plAll: true, weights: { C: 1, R: .84, E: .45, L: .17, M: .063 }, seniority: { R: 2, E: 5, L: 10, M: 20 }, garage: { R: 4, E: 2, L: 1 }, start: "", end: "", tradeMax: 3, tradeTtlH: 72 };
let MSGS = {}; // petits mots reçus avec les dons et échanges (tradeMsg/{uid}, privé)
let UID = null, USER = null, ACC = null, CFG = { ...DEF }, SECS = {}, CARDS = {}, QUIZ = {}, ALLCOL = {}, PLAYERS = {}, TRADES = {}, QS = {}, ACHS = {}, ALLACH = {}, ACCOUNTS = {};
let LOADED = new Set();
const REFS = [];
const isAdmin = () => ACC && (ACC.role === "admin" || ACC.role === "super");
const isSuper = () => ACC && ACC.role === "super";
const COL = () => (ALLCOL[UID] || {});
/* poisson d'avril (eggs.js) : mes données sont masquées À L'AFFICHAGE seulement (rien n'est écrit ni effacé sur le serveur) */
let LOST = false; const RAWD = {};
function applyLost() {
  if (RAWD.col) { ALLCOL = RAWD.col; const m = ALLCOL[UID]; if (LOST && m) ALLCOL = { ...ALLCOL, [UID]: { ...m, c: {}, pasted: {}, pk: { ...(m.pk || {}), opened: 0, sn: 0 } } }; }
  if (RAWD.pl) { PLAYERS = RAWD.pl; const m = PLAYERS[UID]; if (LOST && m) PLAYERS = { ...PLAYERS, [UID]: { p: m.p, sec: m.sec } }; }
  if (RAWD.ach) { ALLACH = LOST ? { ...RAWD.ach, [UID]: {} } : RAWD.ach; ACHS = ALLACH[UID] || {}; }
}
const myC = () => COL().c || {};
/* V3.31 : brillantes, liste de recherche, événements, heure dorée, question du jour, coupe des services */
let GOLD = null, CUP = {}, EVENTS = {}, FETES = {}, DQ = null, DQ_BUSY = 0;
const evList = () => Object.entries(EVENTS || {}).filter(([, e]) => e && typeof e === "object").map(([id, e]) => ({ id, ...e }));
const evOn = (e, d) => { d = d == null ? dayNum() : d; return !!e && (!e.from || d >= dateDay(e.from)) && (!e.to || d <= dateDay(e.to)); };
/* fêtes de chaque année : habillage de from à to, paquets offerts le jour J (gift). Réglables dans Admin › Réglages (config/fetes/{k} = { off, from "MM-JJ", to "MM-JJ", packs } ; Pâques : from/to = jours avant/après) */
function easterUTC(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1); }
const FETE_DEF = [
  ["noel", "12-23", "12-27", 3, () => ({ fr: "Joyeux Noël à l'ACL !", en: "Merry Christmas at ACL!", de: "Frohe Weihnachten beim ACL!" }), "12-25"],
  ["nyear", "12-30", "01-03", 3, y => ({ fr: `Bonne année ${y} !`, en: `Happy New Year ${y}!`, de: `Frohes neues Jahr ${y}!` }), "01-01"],
  ["paques", -2, 2, 2, () => ({ fr: "Joyeuses Pâques !", en: "Happy Easter!", de: "Frohe Ostern!" }), 0],
  ["ete", "06-19", "06-22", 3, () => ({ fr: "C'est l'été !", en: "Summer is here!", de: "Es ist Sommer!" }), "06-21"],
  ["fetenat", "06-23", "06-23", 3, () => ({ fr: "Bonne Fête nationale !", en: "Happy National Day!", de: "Schönen Nationalfeiertag!" }), "06-23"]
];
const okMD = s => typeof s === "string" && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
function feteEvents(today, F) {
  F = F || {};
  const y0 = new Date(today * 864e5).getUTCFullYear(), out = {}, iso = ms => new Date(ms).toISOString().slice(0, 10), MD = (y, s) => Date.UTC(y, +s.slice(0, 2) - 1, +s.slice(3));
  for (const y of [y0 - 1, y0, y0 + 1]) {
    FETE_DEF.forEach(([k, f0, t0, p0, nm, g0]) => {
      const o = F[k] || {}; if (o.off) return;
      let f, t, g;
      if (k === "paques") { const e = easterUTC(y), b = Number.isFinite(+o.from) && o.from !== "" && o.from != null ? Math.max(0, Math.min(14, +o.from)) : -f0, a = Number.isFinite(+o.to) && o.to !== "" && o.to != null ? Math.max(0, Math.min(14, +o.to)) : t0; f = e - b * 864e5; t = e + a * 864e5; g = e; }
      else { const fs = okMD(o.from) ? o.from : f0, ts = okMD(o.to) ? o.to : t0; t = MD(y, ts); f = MD(fs > ts ? y - 1 : y, fs); const gs = okMD(o.gift) ? o.gift : g0; g = MD(y, gs); if (g > t) g = MD(y - 1, gs); }
      out[`fete-${k}-${y}${y >= 2027 ? "-j" : ""}`] = { // « -j » : paquets le jour J (ceux déjà reçus le 30/12/2026 pour le Nouvel An sont redonnés le 01/01)
       name: nm(y), from: iso(f), to: iso(t), packs: o.packs == null ? p0 : Math.max(0, Math.min(10, o.packs | 0)), theme: k, auto: true, gift: iso(g) }; // gift : jour où les paquets sont offerts (le look dure de from à to)
    });
  }
  return out;
}
const evAll = () => Object.entries(Object.assign(feteEvents(dayNum(), FETES), EVENTS || {})).filter(([, e]) => e && typeof e === "object").map(([id, e]) => ({ id, ...e })); // fêtes automatiques + événements de l'admin
const evActive = () => evAll().filter(e => evOn(e)).sort((a, b) => String(a.from || "").localeCompare(String(b.from || "")));
const evGift = (e, d) => { d = d == null ? dayNum() : d; return !!e && (e.gift ? d === dateDay(e.gift) : evOn(e, d)); }; // fêtes : paquets le jour J seulement
const evPendingN = col => evAll().filter(e => evGift(e) && (e.packs | 0) > 0 && !((col && col.ev) || {})[e.id]).reduce((s, e) => s + (e.packs | 0), 0);
const evTheme = () => { const e = evActive().find(x => x.theme && x.auto); return e ? e.theme : ""; }; // habillage de l'appli : seulement pendant les fêtes de chaque année
/* habillages saisonniers : activés tout seuls selon la date (J-2 → J+2), ou par un événement admin ; ?skin=xxx pour prévisualiser */
const SK_K = 'stroke="#000" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', SK_LU = ["#EF3340", "#fff", "#00A3E0"];
const skYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); }; // l'année qui commence
const SK_ACC = {
  hat: `<path d="M8 40C14 18 30 6 50 8c-6 6-8 14-6 24z" fill="#E5252A" ${SK_K}/><circle cx="57" cy="29" r="6" fill="#fff" ${SK_K}/><path d="M50 8c6 4 9 10 8 18" fill="none" ${SK_K}/><rect x="2" y="36" width="50" height="13" rx="6.5" fill="#fff" ${SK_K} transform="rotate(-8 27 42)"/>`,
  sparkler: `<path d="M10 50L40 18" stroke="#777" stroke-width="4" stroke-linecap="round"/><g class="sk-tw" stroke="#FCD900" stroke-width="3" stroke-linecap="round" style="transform-origin:42px 16px"><path d="M44 14l8-8M46 18l12-2M40 10l2-10M48 22l8 6M36 8l-6-6"/></g><circle cx="42" cy="16" r="5" fill="#fff" ${SK_K}/>`,
  ears: `<path d="M20 46C8 30 8 4 18 4s12 26 10 42z" fill="#fff" ${SK_K}/><path d="M19 38c-5-10-5-24 0-26s5 16 3 26" fill="#E4EBFE"/><path d="M40 46c-2-16 0-42 10-42s10 26-2 42z" fill="#fff" ${SK_K}/><path d="M43 38c-2-10-2-24 3-26s3 16-1 26" fill="#E4EBFE"/>`,
  sun: `<g class="sk-spin" style="transform-origin:32px 26px">${Array.from({ length: 12 }, (_, i) => `<path d="M32 26L${(32 + 30 * Math.cos(i * Math.PI / 6)).toFixed(1)} ${(26 + 30 * Math.sin(i * Math.PI / 6)).toFixed(1)}" stroke="#FCD900" stroke-width="5" stroke-linecap="round"/>`).join("")}</g><circle cx="32" cy="26" r="14" fill="#FFB400" ${SK_K}/>`,
  get glasses() { const y = String(skYear()); return `<g ${SK_K}><rect x="2" y="16" width="27" height="20" rx="6" fill="#FCD900"/><rect x="35" y="16" width="27" height="20" rx="6" fill="#FCD900"/><path d="M29 24h6" fill="none"/></g><text x="15.5" y="31" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-size="12">${y.slice(0, 2)}</text><text x="48.5" y="31" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-size="12">${y.slice(2)}</text>`; },
  flag: `<path d="M8 50V4" stroke="#000" stroke-width="4" stroke-linecap="round"/><g class="sk-sway"><path d="M10 6h40v8H10z" fill="#EF3340"/><path d="M10 14h40v8H10z" fill="#fff"/><path d="M10 22h40v8H10z" fill="#00A3E0"/><path d="M10 6h40v24H10z" fill="none" ${SK_K}/></g>`
};
const skFlake = (x, y, r, c) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2" stroke-linecap="round"><path d="M0 -${r}V${r}M-${r * .87} -${r / 2}L${r * .87} ${r / 2}M-${r * .87} ${r / 2}L${r * .87} -${r / 2}"/></g>`;
const skBurst = (x, y, r, c) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="2.4" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${(Math.cos(a) * r * .35).toFixed(1)} ${(Math.sin(a) * r * .35).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}"/>`; }).join("")}</g>`;
const skEgg = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-14c7 0 11 10 11 17S6 12 0 12-11 10-11 3-7-14 0-14z" fill="${c}" stroke="#000" stroke-width="2"/><path d="M-10 0l5-4 5 4 5-4 5 4" fill="none" stroke="#000" stroke-width="2"/></g>`;
/* pk : paquet (dégradé, décor, accessoire [nom, x, y, largeur, rotation], lettres blanches…) ; hd : accessoire de l'en-tête [nom, largeur, x, y, rotation] ; fx : effet de fond */
/* NOUVEAU THÈME : ajoute une entrée ici, par ex.
     halloween: { label: { fr: "Halloween", en: "Halloween", de: "Halloween" }, pk: { g: ["#FF7A00", "#FFB347", "#FF7A00"], deco: "", txt: "#fff", acc: ["hat", 35, 42, 52, 0] }, hd: ["hat", 30, -4, -18, -16], fx: "snow" },
   puis ajoute la fête dans FETE_DEF (plus haut, avec ses dates) et son icône dans FETE_IC : elle apparaît dans Admin › Réglages › Fêtes.
   pk.g = dégradé du paquet, pk.deco = SVG en plus (viewBox 200×300), pk.acc / hd = accessoire de SK_ACC (ou nouveau dessin dans SK_ACC, viewBox 64×52), fx = effet de fond ("snow", "bunting"… ou rien) */
const SKINS = {
  noel: { pk: { g: ["#E5252A", "#FF5A5E", "#E5252A", "#F2464A", "#C91C21"], deco: [[26, 52, 7], [170, 60, 6], [40, 196, 6], [168, 190, 8], [100, 262, 7], [22, 250, 5], [180, 252, 5], [140, 44, 5]].map(a => skFlake(...a, "#fff")).join(""), txt: "#fff", acc: ["hat", 35, 42, 52, 0] }, hd: ["hat", 30, -4, -18, -16], fx: "snow" },
  nyear: { get pk() { const y = skYear(); return { g: ["#FCD900", "#FFF3A6", "#FCD900"], deco: `<text x="100" y="292" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-style="italic" font-size="96" fill="none" stroke="#000" stroke-width="2" opacity=".35">${y}</text>`, acc: ["glasses", 58, 84, 80, 0] }; }, hd: ["sparkler", 34, 26, -22, 8], fx: "fireworks", dark: true },
  paques: { pk: { g: ["#E4EBFE", "#fff", "#E4EBFE"], deco: [[30, 40], [170, 36], [24, 200], [176, 200], [60, 270], [140, 272]].map(([x, y], i) => skEgg(x, y, 1.1, ["#FCD900", "#fff"][i % 2])).join(""), acc: ["ears", 12, 8, 56, -8] }, hd: ["ears", 34, 0, -19, -8], fx: "eggs" },
  ete: { pk: { g: ["#FFB400", "#FCD900", "#FFE14D"], deco: `<g opacity=".35">${Array.from({ length: 18 }, (_, i) => `<path d="M100 150L${(100 + 400 * Math.cos(i * Math.PI / 9)).toFixed(0)} ${(150 + 400 * Math.sin(i * Math.PI / 9)).toFixed(0)}" stroke="#fff" stroke-width="12"/>`).join("")}</g>`, acc: ["sun", 136, 30, 58, 0] }, hd: ["sun", 34, 42, -16, 0], fx: "heat" },
  fetenat: { pk: { g: ["#fff", "#fff"], deco: `<rect y="0" width="200" height="100" fill="#EF3340"/><rect y="200" width="200" height="100" fill="#00A3E0"/>`, acc: ["flag", 150, 34, 52, 6] }, hd: ["flag", 26, 44, -15, 6], fx: "bunting" }
};
function easterDay(y) { // dimanche de Pâques (calendrier grégorien)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
function skinOfDate(now) {
  const y = now.getFullYear(), md = (now.getMonth() + 1) * 100 + now.getDate(), d0 = new Date(y, now.getMonth(), now.getDate());
  if (md >= 1223 && md <= 1227) return "noel";
  if (md >= 1230 || md <= 103) return "nyear";
  if (Math.abs(Math.round((d0 - easterDay(y)) / 864e5)) <= 2) return "paques";
  if (md === 623) return "fetenat";
  if (md >= 619 && md <= 623) return "ete";
  return "";
}
const SKIN_PREV = (() => { try { const q = new URLSearchParams(location.search).get("skin"); if (q !== null) sessionStorage.setItem("acl_skin", q); return sessionStorage.getItem("acl_skin") || ""; } catch (e) { return ""; } })();
const skin = () => { const s = SKIN_PREV === "off" ? "" : SKIN_PREV || evTheme(); return SKINS[s] ? s : ""; };
const skinAcc = () => { const s = SKINS[skin()]; if (!s) return ""; const [n, w, x, y, r] = s.hd; return `<svg class="xacc" viewBox="0 0 64 52" style="width:${w}px;left:${x}px;top:${y}px;transform:rotate(${r}deg)" aria-hidden="true">${SK_ACC[n]}</svg>`; };
function skinFx(s) {
  const n = 30, sp = (i, inner) => `<i class="sk-fall" style="left:${(i * 37 % 100) + (i % 3) * .7}%;--d:${7 + (i * 13 % 9)}s;--w:${-(i * 1.7 % 12)}s;--s:${.6 + (i * 7 % 10) / 20};--x:${(i % 2 ? 1 : -1) * (14 + i * 5 % 30)}px">${inner}</i>`;
  if (s === "snow") return Array.from({ length: 34 }, (_, i) => sp(i, `<svg viewBox="-10 -10 20 20" width="14"><g stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M0-8V8M-6.9-4L6.9 4M-6.9 4L6.9-4"/></g></svg>`)).join("");
  if (s === "eggs") return Array.from({ length: 16 }, (_, i) => sp(i, `<svg viewBox="-12 -15 24 28" width="22">${skEgg(0, 0, .9, ["#FCD900", "#E4EBFE", "#fff"][i % 3])}</svg>`)).join("");
  if (s === "fireworks") return Array.from({ length: 6 }, (_, i) => `<i class="sk-boom" style="left:${4 + i * 16}%;top:${12 + (i * 29 % 60)}%;--w:${i * .55}s"><svg viewBox="-40 -40 80 80" width="${90 + i % 3 * 20}">${skBurst(0, 0, 36, ["#FCD900", "#fff", "#FCD900"][i % 3])}</svg></i>`).join("");
  if (s === "heat") return `<i class="sk-sun"><svg viewBox="-100 -100 200 200" width="230"><g class="sk-spin">${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return `<path d="M0 0L${(100 * Math.cos(a - .08)).toFixed(1)} ${(100 * Math.sin(a - .08)).toFixed(1)}L${(100 * Math.cos(a + .08)).toFixed(1)} ${(100 * Math.sin(a + .08)).toFixed(1)}z" fill="#FCD900" opacity=".55"/>`; }).join("")}</g><circle r="30" fill="#FFB400" stroke="#000" stroke-width="3"/></svg></i>`
    + Array.from({ length: 14 }, (_, i) => `<i class="sk-tw" style="left:${(i * 41 % 92) + 2}%;top:${14 + (i * 53 % 80)}%;--w:${-(i * .37 % 2)}s"><svg viewBox="-10 -10 20 20" width="${12 + i % 3 * 5}"><path d="M0-9L2.5-2.5L9 0L2.5 2.5L0 9L-2.5 2.5L-9 0L-2.5-2.5z" fill="#FFB400" stroke="#000" stroke-width="1.2"/></svg></i>`).join("");
  if (s === "bunting") return `<i class="sk-bunt"><svg width="100%" height="34" viewBox="0 0 300 40" preserveAspectRatio="none"><path d="M0 4Q150 26 300 4" fill="none" stroke="#000" stroke-width="2"/>${Array.from({ length: 12 }, (_, i) => { const x = i * 25 + 4, y = 4 + 21 * Math.sin(Math.PI * (x + 10) / 300); return `<path d="M${x} ${y.toFixed(1)}h20l-10 16z" fill="${SK_LU[i % 3]}" stroke="#000" stroke-width="1.5"/>`; }).join("")}</svg></i>`;
  return "";
}
let SKIN_ON = null;
function applySkin() {
  const s = skin(); if (s === SKIN_ON) return; SKIN_ON = s;
  Object.keys(SKINS).forEach(k => document.body.classList.toggle("sk-" + k, k === s));
  document.body.classList.toggle("th-noel", s === "noel");
  const a = $("#xacc-w"); if (a) a.innerHTML = skinAcc();
  const f = $("#skfx"); if (f) { f.className = "skfx" + (s ? " fx-" + SKINS[s].fx : ""); f.innerHTML = s ? skinFx(SKINS[s].fx) : ""; }
  SKIN_DARK = !!(s && SKINS[s].dark); applyTheme();
}
const goldLive = () => !!GOLD && now() >= GOLD.from && now() <= GOLD.to;
const goldGot = () => !!GOLD && !!ACC && ACC.gold === GOLD.wk;
const weekNo = () => Math.floor((dayNum() + 3) / 7);

const RO = { M: -1, L: 0, E: 1, R: 2, C: 3 };
const RARS = ["M", "L", "E", "R", "C"];
const RL = r => t("rar_" + r);
let ALL = [], BYK = {}, SECLIST = [], ARCH = [], BONUS = [], NCS = []; // NCS : cartes des sections « hors complétion »
/* cartes bonus : jubilés (jub = années chez ACL) et cartes événement — en plus de l'album, hors complétion.
   Lieux et bonus : jamais échangeables (ils se gagnent soi-même, sur place ou à la date). */
const isBonus = c => !!c && (!!c.jub || !!c.ev || !!c.egg || c.fam === "l"); // jubilés, événements et lieux : étagère bonus, hors paquets et hors complétion
const noTrade = c => !c || c.fam === "l" || isBonus(c);
const myYears = () => { const c = ACC && ACC.card && CARDS[ACC.card], s = c && c.since; if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const d = new Date(), td = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; return Math.max(0, +td.slice(0, 4) - +s.slice(0, 4) - (td.slice(5) < s.slice(5) ? 1 : 0)); }; // années révolues chez ACL
function rarOf(yr) {
  const s = { ...DEF.seniority, ...(CFG.seniority || {}) }, y = new Date().getFullYear() - (+yr || new Date().getFullYear());
  return y >= s.M ? "M" : y >= s.L ? "L" : y >= s.E ? "E" : y >= s.R ? "R" : "C";
}
// véhicules : le moins d'exemplaires au garage, le plus rare (seuils = nombre maximum)
function garRar(q) { q = +q; if (!q) return "C"; const s = { ...DEF.garage, ...(CFG.garage || {}) }; return q <= s.L ? "L" : q <= s.E ? "E" : q <= s.R ? "R" : "C"; }
const autoRar = (fam, yr, qty) => fam === "e" ? rarOf(yr) : fam === "v" ? garRar(qty) : "C";
// personnes : ordre alphabétique du nom de famille (tout ce qui suit le prénom)
// personnes : « Prénom NOM » d'office (prénom capitalisé, nom de famille en majuscules)
const normName = n => { const w = String(n || "").trim().split(/\s+/); if (w.length < 2) return String(n || "").trim(); const cap = x => x.split("-").map(y => y.charAt(0).toUpperCase() + y.slice(1).toLowerCase()).join("-"); return cap(w[0]) + " " + w.slice(1).join(" ").toUpperCase(); };
/* prénom / nom : champs séparés (fn, ln) ; sinon on devine (1er mot = prénom) */
const capFn = x => String(x || "").trim().split(/([\s-]+)/).map(y => /^[\s-]+$/.test(y) ? y.replace(/\s+/g, " ") : y.charAt(0).toUpperCase() + y.slice(1).toLowerCase()).join("");
const fullName = (fn, ln) => [capFn(fn), String(ln || "").trim().replace(/\s+/g, " ").toUpperCase()].filter(Boolean).join(" ");
const fnOf = c => c.ln ? capFn(c.fn) : capFn(String(c.n || c.name || "").trim().split(/\s+/)[0]);
const lnOf = c => c.ln ? String(c.ln).trim().toUpperCase() : String(c.n || c.name || "").trim().split(/\s+/).slice(1).join(" ").toUpperCase();
const byLast = (a, b) => lnOf(a).localeCompare(lnOf(b), "fr", { sensitivity: "base" }) || fnOf(a).localeCompare(fnOf(b), "fr", { sensitivity: "base" });
// Catégories : une personne peut être dans 2 ou 3 sections (sec = principale, sec2/sec3 = en plus)
const secsOf = c => [...new Set([c.sec, c.sec2, c.sec3].filter(x => x && SECS[x]))];
function build() {
  SECLIST = Object.entries(SECS).map(([id, s]) => ({ id, ...s })).sort((a, b) => (a.ord || 0) - (b.ord || 0) || a.id.localeCompare(b.id)); // ordre de l'album : glisser-déposer dans Admin > Sections
  const order = Object.fromEntries(SECLIST.map((s, i) => [s.id, i]));
  const mapC = ([id, c]) => ({ ...c, ph: phVis(c), k: id, n: (c.fam || (SECS[c.sec] || {}).fam || "e") === "e" ? (c.ln ? fullName(c.fn, c.ln) : normName(c.name || "?")) : (c.name || "?"), role: (c.fam || (SECS[c.sec] || {}).fam) === "v" ? "" : loc(c.role), fam: c.fam || (SECS[c.sec] || {}).fam || "e", col: (SECS[c.sec] || {}).col || "#FCD900" });
  const base = Object.entries(CARDS).filter(([, c]) => c && c.active !== false && c.r && SECS[c.sec] && !isBonus(c)).map(mapC)
    .sort((a, b) => order[a.sec] - order[b.sec] || (a.fam === "e" && b.fam === "e" ? byLast(a, b) : 0) || (a.ord || 99) - (b.ord || 99) || RO[a.r] - RO[b.r] || a.n.localeCompare(b.n));
  ALL = base.filter(c => SECS[c.sec].cnt !== false); NCS = base.filter(c => SECS[c.sec].cnt === false); // ALL = cartes qui comptent dans la complétion
  BYK = {}; ALL.concat(NCS).forEach((c, i) => { c.no = i + 1; BYK[c.k] = c; });
  BONUS = Object.entries(CARDS).filter(([, c]) => c && c.active !== false && c.r && !c.arch && isBonus(c)).map(([id, c]) => ({ ...mapC([id, c]), fam: c.fam || "x" }))
    .sort((a, b) => (a.jub ? 0 : 1) - (b.jub ? 0 : 1) || (a.jub || 0) - (b.jub || 0) || a.n.localeCompare(b.n));
  BONUS.forEach((c, i) => { c.no = c.jub ? "J" + String(c.jub).padStart(2, "0") : "B" + String(i + 1).padStart(2, "0"); BYK[c.k] = c; });
  // archives (départs) : hors album et hors paquets, visibles par les admins seulement
  ARCH = isAdmin() ? Object.entries(CARDS).filter(([, c]) => c && c.arch && c.r && SECS[c.sec]).map(mapC).map(c => ({ ...c, no: c.arch.no || 0 })).sort((a, b) => String(b.arch.d || "").localeCompare(String(a.arch.d || ""))) : [];
  ARCH.forEach(c => { BYK[c.k] = c; });
  const inSec = (a, b) => (a.fam === "e" && b.fam === "e" ? byLast(a, b) : 0) || (a.ord || 99) - (b.ord || 99) || RO[a.r] - RO[b.r] || a.n.localeCompare(b.n);
  SECLIST.forEach(s => { s.items = ALL.concat(NCS).filter(c => secsOf(c).includes(s.id)).sort(inSec); });
}
const ownedN = () => ALL.filter(c => myC()[c.k]).length;
const hasQuiz = k => !!(QUIZ[k] && QUIZ[k].s && (QUIZ[k].s.fr || QUIZ[k].s.en || QUIZ[k].s.de));
const quizPending = () => ALL.filter(c => myC()[c.k] && hasQuiz(c.k) && !QS[c.k] && ACC && ACC.card !== c.k);

/* Crédit des paquets (même calcul que le serveur) : packsPerDay par jour ouvré, étalés sur la journée (2 par jour = un à minuit, un à midi), plafonné à cap.
   « tp » = numéro du créneau (jour × paquets par jour + rang du paquet dans la journée). */
const hourNow = ms => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date(ms)));
const tpNow = (ppd, ms) => dayNum(ms) * ppd + Math.floor(hourNow(ms) * ppd / 24);
function credit(pk, cfg, today, ms) {
  const ppd = Math.max(1, cfg.packsPerDay | 0), start = dateDay(cfg.start), end = dateDay(cfg.end);
  const open = start == null || today >= start;
  const p = Object.assign({ stock: 0, day: today, bonus: 0, opened: 0, welcome: false }, pk || {});
  let cur = tpNow(ppd, ms); if (end != null && dayNum(ms) > end) cur = end * ppd + ppd - 1;
  if (!pk) { p.day = today; p.tp = cur; }
  if (p.tp == null || p.tpp !== ppd) p.tp = p.tp != null && p.tpp ? Math.floor(p.tp / p.tpp) * ppd + ppd - 1 : p.day * ppd + ppd - 1; // ancien format : la journée p.day est déjà créditée
  p.tpp = ppd;
  if (open && !p.welcome) { p.stock += cfg.welcome; p.welcome = true; }
  let add = 0;
  for (let x = Math.max(p.tp + 1, cur - 40 * ppd); x <= cur; x++) {
    const d = Math.floor(x / ppd);
    if (start != null && d < start) continue;
    if (cfg.weekends || isWork(d)) add++;
  }
  if (add) p.stock = Math.max(p.stock, Math.min(cfg.cap, p.stock + add));
  p.tp = Math.max(p.tp, cur); p.day = Math.max(p.day, today);
  return p;
}
const packInfo = () => { const p = credit(COL().pk, CFG, dayNum(), now()); p.bonus = (p.bonus || 0) + evPendingN(COL()); return p; }; // + paquets événement pas encore reçus
function nextPackAt() { // instant du prochain paquet (ms), ou null si le jeu est fini
  const ppd = Math.max(1, CFG.packsPerDay | 0), start = dateDay(CFG.start), end = dateDay(CFG.end);
  for (let x = tpNow(ppd, now()) + 1, i = 0; i < 20 * ppd; x++, i++) {
    const d = Math.floor(x / ppd), h = Math.floor((x % ppd) * 24 / ppd);
    if (end != null && d > end) return null;
    if ((start != null && d < start) || !(CFG.weekends || isWork(d))) continue;
    const g = d * 864e5 + h * 36e5, p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(g)).reduce((o, x) => (o[x.type] = x.value, o), {});
    return g - (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - g); // heure locale (fuseau du jeu) → instant
  }
  return null;
}
function cdTxt(at) { const m = Math.max(0, Math.ceil((at - now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mn = m % 60; return (d ? d + " j " : "") + String(h).padStart(2, "0") + "h " + String(mn).padStart(2, "0") + "min"; }
function nextPackTxt() { // « Prochain paquet dans 03h 12min », compte à rebours mis à jour tout seul
  const at = nextPackAt(); if (at == null) return t("game_over");
  return `<span data-cd="${at}">${t("cd_next", cdTxt(at))}</span>`;
}
setInterval(() => { let due = false; document.querySelectorAll("[data-cd]").forEach(e => { const at = +e.dataset.cd; if (at <= now()) due = true; e.textContent = t("cd_next", cdTxt(at)); }); if (due && typeof renderAll === "function") renderAll(); }, 20000);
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
/* verso : fondu + flèche quand la liste dépasse (disparaît dès qu'on défile, fondu retiré en bas) */
const bkState = l => { const w = l.parentElement; if (!w || !w.classList.contains("bk-sw")) return; const max = l.scrollHeight - l.clientHeight; w.classList.toggle("ovf", max > 4); w.classList.toggle("end", l.scrollTop >= max - 3); if (l.scrollTop > 6) w.classList.add("moved"); };
const bkCheck = () => document.querySelectorAll(".bk-sw > .bk-facts").forEach(bkState);
document.addEventListener("scroll", e => { if (e.target && e.target.classList && e.target.classList.contains("bk-facts")) bkState(e.target); }, true);
addEventListener("resize", () => { clearTimeout(bkCheck._t); bkCheck._t = setTimeout(bkCheck, 150); });
new MutationObserver(() => { cancelAnimationFrame(hydratePhotos._r); hydratePhotos._r = requestAnimationFrame(() => { hydratePhotos(); bkCheck(); }); }).observe(document.getElementById("app"), { childList: true, subtree: true });

/* ═════════ icônes au trait (design system ACL : trait 2px arrondi, pas d'emoji) ═════════ */
const ICONS = {
  eye: '<circle class="a" cx="12.8" cy="12.8" r="2.6"/><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M2.5 12s3.5-6.5 9.5-6.5c1.6 0 3 .5 4.2 1.1M21.5 12s-3.5 6.5-9.5 6.5c-1.6 0-3-.5-4.2-1.1"/><path d="M9.9 14.1a2.8 2.8 0 0 1 4.2-4.2"/><path d="M4 20L20 4"/>',
  pin: '<circle class="a" cx="12.8" cy="10.8" r="2.6"/><path d="M12 21.5s6.5-5.8 6.5-11.3a6.5 6.5 0 1 0-13 0c0 5.5 6.5 11.3 6.5 11.3z"/><circle cx="12" cy="10" r="2.4"/>',
  bell: '<path class="a" d="M10 19.5h5a2.5 2.5 0 0 1-5 0z"/><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  home: '<path class="a" d="M10.6 21.5v-5.2h4.6v5.2z"/><path d="M3.5 10.6L12 4l8.5 6.6V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M9.8 21v-5.6h4.4V21"/>',
  album: '<rect class="a" x="11.6" y="8" width="5" height="6.4" rx=".8"/><rect x="4" y="3" width="15.5" height="18" rx="2"/><path d="M8 3v18"/><rect x="10.8" y="7.2" width="5" height="6.4" rx=".8"/>',
  pack: '<path class="a" d="M10.9 9h3.6v12.5h-3.6z"/><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12.5h18"/><path d="M12 8c-1.5-3.5-6-4-6-1.2C6 8 9 8 12 8zm0 0c1.5-3.5 6-4 6-1.2C18 8 15 8 12 8z"/>',
  quiz: '<circle class="a" cx="13.6" cy="12.8" r="5.4"/><path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.2-4A8 8 0 1 1 20 11.5z"/><path d="M9.8 9.2a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.4v.4M12 15.6h.01"/>',
  trade: '<circle class="a" cx="12.8" cy="12.8" r="3.6"/><path d="M4 8.5h14.5L15 5M20 15.5H5.5L9 19"/>',
  rank: '<path class="a" d="M8.2 5h8.6v4.4a4.3 4.3 0 0 1-8.6 0z"/><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4.5v1A3 3 0 0 0 7.5 10M17 6h2.5v1a3 3 0 0 1-3 3M12 14v4M8.5 21h7"/>',
  ach: '<circle class="a" cx="12.9" cy="9.9" r="4.7"/><circle cx="12" cy="9" r="5.6"/><path d="M8.6 13.4L7 21.5l5-2.6 5 2.6-1.6-8.1"/>',
  help: '<circle class="a" cx="13.2" cy="13.2" r="5"/><circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1.1.8-1.1 1.5v.3M12 16.8h.01"/>',
  user: '<circle class="a" cx="12.9" cy="8.9" r="3.7"/><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.8-.7-.7-2.8z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M7 7l10 10M17 7L7 17"/>',
  mask: '<path d="M3 7c3-1 6-1.5 9-1.5S18 6 21 7c0 6-2.5 10-6 10-1.4 0-2.2-1.5-3-1.5S10.4 17 9 17c-3.5 0-6-4-6-10z"/><path d="M7 10.5c.8-.6 2-.6 2.8 0M14.2 10.5c.8-.6 2-.6 2.8 0"/>',
  star: '<path class="a" d="M12.8 4.6l2.3 4.8 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.7 5.2-.8z"/><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  gift: '<path class="a" d="M10.9 9h3.6v12.5h-3.6z"/><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12.5h18"/><path d="M12 8c-1.5-3.5-6-4-6-1.2C6 8 9 8 12 8zm0 0c1.5-3.5 6-4 6-1.2C18 8 15 8 12 8z"/>',
  car: '<path class="a" d="M8 8.2h8.6l1.5 4H6.5z"/><path d="M5 17h14v-5l-2-5H7l-2 5z"/><path d="M3 12h18M7.5 17v2M16.5 17v2"/><circle cx="7.5" cy="14.5" r=".8"/><circle cx="16.5" cy="14.5" r=".8"/>',
  clock: '<circle class="a" cx="13" cy="13" r="5"/><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  flame: '<path class="a" d="M12.8 12c.8 1.5 2.5 2.4 2.5 4.4a2.6 2.6 0 0 1-5.2 0c0-1.3.9-2 1.6-2.6 0 .8.4 1.3 1.1 1.3 0-1.2-.6-2-.0-3.1z"/><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/>',
  people: '<circle class="a" cx="9.8" cy="8.8" r="3.2"/><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c2.5 0 4.5 1.5 5.5 4.5"/>',
  puzzle: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4v-4a2 2 0 1 0 0-4z"/>', brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  qr: '<rect class="a" x="14" y="14" width="6" height="6" rx="1"/><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 18.5v2M18.5 14h2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', send: '<path d="M4 12 20 4l-6 16-3-7-7-1z"/>', camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', grip: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>', dl: '<path class="a" d="M6 19h12"/><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>', cake: '<path class="a" d="M4.5 12h15v3.5h-15z"/><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M4 15.5c2 1.5 4-1.5 6 0s4 1.5 6 0 3-1.5 4 0"/><path d="M8 11V8M12 11V8M16 11V8"/><path d="M8 4.5v1M12 4.5v1M16 4.5v1"/>', layers: '<path class="a" d="M12.8 4.8l7.6 4.2-7.6 4.2-7.6-4.2z"/><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
};
const mascot = () => ""; // personnages retirés
const ic = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

/* ═════════ cartes (gabarit Happy Monday) ═════════ */
const twinkles = r => r === "L" || r === "M" ? `<div class="twinkle">${[[12, 18, 0], [78, 10, .7], [86, 58, 1.3], [16, 70, 1.8], [52, 40, 1]].map(([x, y, d]) => `<i style="left:${x}%;top:${y}%;animation-delay:${d}s"></i>`).join("")}</div>` : "";
const gem = c => `<div class="gem">${c.r === "L" || c.r === "M" ? "★ " : c.r === "E" ? "◆ " : ""}${RL(c.r)}</div>`;
const photo = c => c.ph ? `<img class="pf-img" data-ph="${esc(c.k)}" alt="" decoding="async">` : "";
const seal = `<img class="seal" src="logo.png" alt="">`;
// « Prénom » puis « NOM » sur deux lignes
const pname = n => { const w = String(n || "").trim().split(/\s+/); if (w.length < 2) return esc(n);
  const fn = w[0].split("-").map(x => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase()).join("-");
  return `<span class="fn">${esc(fn)}</span><span class="ln">${esc(w.slice(1).join(" ").toUpperCase())}</span>`; };
function years(c) { const y = new Date().getFullYear() - (+c.yr || 0); return c.yr ? Math.max(0, y) : ""; }
/* Cartes « Plein cadre » (V3) : photo sur toute la carte, nom en surimpression, rareté dans la forme du logo */
const vbm = c => { // véhicules : marque puis modèle (plus de plaque)
  const fb = (c.facts || []).find(f => f && f.k === "brand"), brand = fb ? loc(fb.a) : "";
  if (brand) { const re = new RegExp("\\s*" + brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*", "i"); return { brand, model: c.n.replace(re, " ").trim() || c.n }; }
  const w = String(c.n).split(/\s+/); return w.length > 1 ? { brand: w[0], model: w.slice(1).join(" ") } : { brand: "", model: c.n };
};
const STARS = { C: 1, R: 2, E: 3, L: 4, M: 5 };
const starsHTML = (r, cls = "") => `<span class="pc-st ${cls}" aria-label="${RL(r)}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= STARS[r] ? "on" : ""}"></i>`).join("")}</span>`;
const pcSize = s => s.length > 13 ? " xl" : s.length > 10 ? " l" : "";
function pcName(c) {
  if (c.fam === "v") { const m = vbm(c); return `${m.brand ? `<em>${esc(m.brand)}</em>` : ""}<b class="${pcSize(m.model)}">${esc(m.model)}</b>`; }
  if (c.fam === "e") { const ln = lnOf(c); if (ln) return `<i>${esc(fnOf(c))}</i><b class="${pcSize(ln)}">${esc(ln)}</b>`; }
  if (c.fam === "l") { const ty = placeType(c); if (ty) return `<em>${esc(ty)}</em><b class="${pcSize(c.n)}">${esc(c.n)}</b>`; }
  return `<b class="${pcSize(c.n)}">${esc(c.n)}</b>`;
}
const placeType = c => { const fp = (c.facts || []).find(f => f && f.k === "place"), v = fp ? loc(fp.a) : ""; return v && v !== kindLbl("l", "other", "fr") && v !== t("kd_l_other") ? v : ""; }; // « Autre » sans précision : rien
const name2 = c => { if (c.fam === "v") { const m = vbm(c); return m.brand ? `${esc(m.brand)}<br>${esc(m.model)}` : esc(c.n); } if (c.fam === "e" && lnOf(c)) return `${esc(fnOf(c))}<br>${esc(lnOf(c))}`; return esc(c.n); };
const pcFlat = c => c.fam === "v" ? (m => `${m.brand} ${m.model}`.trim())(vbm(c)) : c.n;
/* cartes sans photo : lieux = grand pin blanc au trait épais ; véhicules = initiales + petite dépanneuse au trait */
const PIN_BIG = `<svg class="pin-big" viewBox="0 0 100 110" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="56" cy="42" r="12" fill="#FCD900"/><path d="M50 102S18 72 18 44a32 32 0 0 1 64 0c0 28-32 58-32 58z" stroke="#fff" stroke-width="5.5"/><circle cx="50" cy="42" r="11" stroke="#fff" stroke-width="5.5"/></svg>`;
const TRUCK_LN = `<svg class="truck-ln" viewBox="0 0 120 80" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M83 36h11l9 12H83z" fill="#FCD900"/><rect x="88" y="20" width="7" height="4" rx="1.5" fill="#FCD900"/><g stroke="#fff" stroke-width="4.4"><path d="M10 60V38h66v22M76 60V28h18l14 16v16M80 34h11l9 12H80zM86 28v-5h10v5M18 38 36 16M36 16v12M36 28a3.4 3.4 0 1 1-3.4 3.4M10 60h8M38 60h44M102 60h6"/><circle cx="28" cy="62" r="9"/><circle cx="92" cy="62" r="9"/></g></svg>`;
function frontHTML(c) {
  const art = c.jub ? `<div class="pc-art jub"><div class="jub-n"><b>${+c.jub}</b><small>${t(+c.jub > 1 ? "jub_yrs" : "jub_yr")}</small></div>${c.ph ? photo(c) : ""}</div>`
    : c.fam === "x" ? `<div class="pc-art lg${c.look === "y" ? " y" : ""}">${c.ph ? photo(c) : `<span class="emb">ACL</span>`}</div>`
    : `<div class="pc-art">${c.fam === "l" ? `<div class="gen g-pin">${PIN_BIG}</div>` : c.fam === "v" ? `<div class="gen g-veh">${TRUCK_LN}<span>${esc(ini(pcFlat(c)))}</span></div>` : `<div class="gen"><span>${esc(ini(c.n))}</span></div>`}${photo(c)}</div>`;
  return `<div class="face-in pcf">${art}${c.fam === "x" ? "" : `<img class="pc-seal" src="logo.png" alt="">`}<div class="pc-rb"><span class="pc-r">${RL(c.r)}</span>${starsHTML(c.r)}</div><div class="pc-nm">${pcName(c)}</div><div class="holo"></div>${twinkles(c.r)}</div>`;
}
const ME_KNOW = ["firstcar", "dreamcar", "song", "holiday", "dish", "talent", "hobby", "color", "pet", "sport", "movie", "season", "nickname"], ME_GIFT = ["drink", "sweet", "series", "artist", "collect", "club", "wish", "avoid"], ME_KEYS = ME_KNOW.concat(ME_GIFT);
const packN = () => (ACC && ACC.card && CARDS[ACC.card] && myFacts() < 3) ? Math.max(1, CFG.packSize - 2) : CFG.packSize; // 2 cartes de moins tant que la fiche n'a pas 3 infos
const myFacts = () => { const c = ACC && ACC.card && CARDS[ACC.card]; return ((c && c.facts) || []).filter(f => f && f.k && loc(f.a)).length; };
const FACT_KEYS = ["hobby", "drink", "sweet", "series", "artist", "collect", "club", "wish", "avoid", "color", "dreamcar", "pet", "firstcar", "holiday", "dish", "sport", "song", "talent", "movie", "season", "nickname", "brand", "plate", "type", "since"];
const isGiftK = k => ["drink", "sweet", "series", "artist", "collect", "club", "wish", "avoid"].includes(k);
const giftFacts = c => (c.facts || []).filter(x => x && x.k && isGiftK(x.k) && loc(x.a));
const factList = (c, part) => { const f = (c.facts || []).filter(x => x && x.k && x.k !== "plate"), done = f.filter(x => loc(x.a));
  if (part === "gift") return giftFacts(c);
  const know = done.filter(x => !isGiftK(x.k)); return know.length ? know : done.length ? [] : f.slice(0, 3); };
const factRows = (c, part) => factList(c, part).map(f => { const a = loc(f.a); return `<div class="bk-row fact"><span>${t("fact_" + f.k)}</span><b class="wrap${a ? "" : " soon"}">${a ? esc(a) : t("fact_soon")}</b></div>`; }).join("");
const quizOpen = c => hasQuiz(c.k) && !QS[c.k] && !!myC()[c.k] && !(ACC && ACC.card === c.k);
const qBadge = c => { if (!myC()[c.k]) return ""; const st = ACC && ACC.card === c.k ? "none" : !hasQuiz(c.k) ? "none" : QS[c.k] ? "ok" : "todo"; return `<span class="qdot ${st}" aria-label="${t("qd_" + st)}"></span>`; };
const qLegend = () => `<div class="qlegend"><span><i class="qdot todo"></i>${t("qd_todo")}</span><span><i class="qdot ok"></i>${t("qd_ok")}</span><span><i class="qdot none"></i>${t("qd_none")}</span></div>`;
const JUSTQ = {};
function quizBackHTML(c) {
  const L = qLines(c.k), O = qOrder(c.k);
  return `<div class="face-in pcb pcq"><div class="pcb-h"><b>${esc(pcFlat(c))}</b><span>${t("quiz")}</span></div>
    <p class="pcq-t">${t("mq_pick")}</p><div class="pcq-l">${O.map((i, j) => `<span class="pcq-b" role="button" tabindex="0" data-mq="${i}"><span>${"ABC"[j]}</span>${esc(L[i])}</span>`).join("")}</div>
    <div class="pcb-f"><span class="big">${String(c.no || 0).padStart(3, "0")}</span><span class="pcb-rr">${starsHTML(c.r, "sm")}<span class="pc-r">${RL(c.r)}</span></span></div></div>`;
}
function backHTML(c, part) {
  if (part === "gift") return giftBackHTML(c);
  if (part === "q" && quizOpen(c)) return quizBackHTML(c);
  if (c.jub) return jubBackHTML(c);
  const sec = { name: secsOf(c).map(x => loc(SECS[x].name)).join(" · ") }, mine = ACC && ACC.card === c.k;
  const q = mine ? t("quiz_own") : !hasQuiz(c.k) ? t("quiz_soon") : QS[c.k] ? (QS[c.k].ok ? "✓ " + t("quiz_right") : "✗ " + t("quiz_wrong")) : myC()[c.k] ? t("quiz_todo") : "—";
  const row = (a, b) => `<div class="bk-row"><span>${a}</span><b class="wrap">${b}</b></div>`;
  let rows = "";
  if (c.fam === "v") { const m = vbm(c); rows += (m.brand ? row(t("fact_brand"), esc(m.brand)) : "") + row(t("fact_model"), esc(m.model)); (c.facts || []).filter(f => f && f.k === "type" && loc(f.a)).forEach(f => { rows += row(t("fact_type"), esc(loc(f.a))); }); (c.facts || []).filter(f => f && f.k === "motor" && loc(f.a)).forEach(f => { rows += row(t("fact_motor"), esc(loc(f.a))); }); if (+c.qty > 0) rows += row(t("fact_qty"), t("garage_n", +c.qty)); }
  else { if (c.role && c.fam !== "e") rows += row(t("about"), esc(c.role)); if (c.fam === "l" && +c.yr) rows += row(t("fact_open"), esc(c.yr));
    if (c.fam === "e" && /^\d\d-\d\d$/.test(c.bd || "")) rows += row(t("bday"), fmtBd(c.bd, c.by));
    if (c.fam === "e" && Array.isArray(c.lg) && c.lg.length) rows += `<div class="bk-row"><span>${t("langs")}</span><b class="lfls${c.lg.length > 6 ? " many" : ""}">${c.lg.slice(0, c.lg.length > 9 ? 8 : 9).map(lflag).join("")}${c.lg.length > 9 ? `<span class="lfl more">+${c.lg.length - 8}</span>` : ""}</b></div>`;
    rows += factRows(c); }
  if (hasQuiz(c.k) || c.fam === "e") rows += row(t("quiz"), q);
  if (isBonus(c)) rows += row(t("bonus_t"), t("bonus_row"));
  if (noTrade(c)) rows += row(t("notrade_k"), t("notrade_row"));
  const jr = JUSTQ[c.k], banner = jr ? `<div class="pcq-r ${jr.ok ? "ok" : "ko"}">${jr.ok ? t("mq_ok") : t("mq_ko", esc(qLines(c.k)[jr.lie] || ""))}</div>` : "";
  return `<div class="face-in pcb"><div class="pcb-h"><b>${esc(pcFlat(c))}</b><span>${esc(loc(sec.name))}</span>${c.fam === "e" && c.role ? `<span class="pcb-po">${esc(c.role)}</span>` : ""}</div>${c.fam === "e" && okSince(c.since) ? `<div class="pcb-since"><span>${t("since_acl")}</span><b>${fmtLong(c.since)}</b></div>` : ""}${banner}
    <div class="bk-sw"><div class="bk-facts">${rows}</div><span class="bk-chev" aria-hidden="true">${ic("chev")}</span></div>${giftFacts(c).length ? `<div class="bk-more">${ic("gift")}${t("bk_more_gift")}</div>` : ""}
    <div class="pcb-f"><span class="big">${String(c.no || 0).padStart(3, "0")}</span><span class="pcb-rr">${starsHTML(c.r, "sm")}<span class="pc-r">${RL(c.r)}</span></span></div></div>`;
}
const jubConf = k => { // confettis du verso jubilé : tirage fixe par carte, en haut et en bas pour laisser le texte lisible
  let r = [...String(k)].reduce((a, ch) => a + ch.charCodeAt(0), 7), s = ""; const R = () => (r = (r * 9301 + 49297) % 233280) / 233280, C = ["#000", "#fff", "#d71920", "#1f3fa0", "#000"];
  for (let i = 0; i < 46; i++) { const x = R() * 100, y = R() < .55 ? R() * 24 : 100 + R() * 14, w = 1.2 + R() * 2.4, h = w * (R() > .5 ? 2.4 : 1); s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${C[i % 5]}" transform="rotate(${(R() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
  return `<svg class="jubb-cf" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`; };
function jubBackHTML(c) { // verso jubilé : « Félicitations · N années parmi nous ! » (N = vraie ancienneté si connue, sinon le palier)
  const y = myYears(), n = y != null && myC()[c.k] && y >= +c.jub ? y : +c.jub;
  return `<div class="face-in pcb jubb">${jubConf(c.k)}<div class="jubb-in"><b class="jubb-t">${t("jub_bravo")}</b><span class="jubb-n">${n}</span><span class="jubb-s">${t("jub_among", n)}</span>${(o => o ? `<span class="jubb-o">${t("jub_owners", o, Math.max(o, Object.values(PLAYERS || {}).filter(p => p && p.p).length))}</span>` : "")(Object.values(ALLCOL || {}).filter(x => x && x.c && x.c[c.k] > 0).length)}</div>
    <div class="pcb-f"><span class="big">${String(c.no || 0).padStart(3, "0")}</span><span class="pcb-rr">${starsHTML(c.r, "sm")}<span class="pc-r">${RL(c.r)}</span></span></div></div>`;
}
function giftBackHTML(c) {
  const foot = `<div class="pcb-f"><span class="big">${String(c.no || 0).padStart(3, "0")}</span><span class="pcb-rr">${starsHTML(c.r, "sm")}<span class="pc-r">${RL(c.r)}</span></span></div>`;
  return `<div class="face-in pcb gift gv1"><div class="gv1-rib"></div><div class="gv1-rib h"></div><div class="gv1-tag"><span class="gv1-hole"></span><div class="gv1-k">${ic("gift")}${t("gv_for")}</div><b class="gv1-n">${esc(pcFlat(c))}</b>
    <div class="gv1-l">${giftFacts(c).map(f => `<div class="gv1-r"><span>${t("fact_" + f.k)}</span><b>${esc(loc(f.a))}</b></div>`).join("")}</div></div>${foot}</div>`;
}
const cardHTML = c => `<div class="card r-${c.r} fam-${c.fam}${c.look ? " lk-" + esc(c.look) : ""}" style="--tc:${esc(c.col)}" data-k="${esc(c.k)}"><div class="card-in">
  <div class="face front">${frontHTML(c)}</div><div class="face back">${backHTML(c)}</div></div></div>`;
/* dédicaces : sig/{uid}/{carte} = { s: image (traits sur fond transparent), m: petit mot, at } */
let SIGS = {}, SHOWSIG = (() => { try { return localStorage.getItem("acl_sig") !== "0"; } catch (e) { return true; } })();
const sigOf = c => { const x = c && SIGS[c.k]; return x && typeof x.s === "string" && /^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(x.s) ? x : null; };
const sigInk = x => `<i style="--sig:url('${x.s}')"></i>`;
const sigOv = c => { const x = SHOWSIG && sigOf(c); return x ? `<div class="pc-sig" aria-hidden="true">${sigInk(x)}</div>` : ""; };
const withSig = (html, c) => { const o = sigOv(c); return o ? html.replace('<div class="holo">', o + '<div class="holo">') : html; };
const ownCard = c => withSig(cardHTML(c), c);
function sigBackHTML(c) {
  const x = sigOf(c), to = (pseudo(UID) || "").split(" ")[0];
  return `<div class="face-in pcb sigf"><div class="pcb-h"><b>${esc(pcFlat(c))}</b><span>${t("sig_face")}</span></div>
    <div class="sgf-paper">${to && to !== "—" ? `<p class="sgf-to">${t("sig_for", esc(to))}</p>` : ""}${x.m ? `<p class="sgf-msg">${esc(x.m)}</p>` : ""}<div class="sgf-ink">${sigInk(x)}</div><small class="sgf-d">${x.at ? fmtDate(x.at) : ""}</small></div></div>`;
}
const sigTog = () => { const n = ALL.filter(c => myC()[c.k] && sigOf(c)).length; return n ? `<label class="sigtog"><input type="checkbox" data-sigtog${SHOWSIG ? " checked" : ""}><span class="sw"></span>${t("sig_tog")} <b>${n}</b></label>` : ""; };
const coverHTML = () => `<div class="face-in"><img class="acl-logo cv" src="logo.png" alt="ACL"><small>d'Kollek'</small></div>`;

/* ═════════ V3 : illustrations d'en-tête, coloriage au feutre, paquet booster, progression ═════════ */
const HK = 'stroke="#000" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const hStar = (x, y, r, d = 0) => `<path class="tw" style="animation-delay:${d}s;transform-origin:${x}px ${y}px" d="M${x} ${y-r}L${x+r*.28} ${y-r*.28}L${x+r} ${y}L${x+r*.28} ${y+r*.28}L${x} ${y+r}L${x-r*.28} ${y+r*.28}L${x-r} ${y}L${x-r*.28} ${y-r*.28}z" fill="#FCD900" ${HK}/>`;
const hMini = (x, y, rot, fill, inner = "#E4EBFE") => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-13" y="-18" width="26" height="36" rx="4" fill="${fill}" ${HK}/><rect x="-9" y="-14" width="18" height="18" rx="2" fill="${inner}" stroke="#000" stroke-width="1.6"/><path d="M-8 9h16M-8 13h10" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></g>`;
const HD_ART = {
  home: () => `<g class="fl1">${hMini(44,30,-22,"#fff")}${hMini(62,24,0,"#fff","#FCD900")}${hMini(80,30,22,"#fff")}</g><g transform="translate(62 60) rotate(-6)"><rect x="-26" y="-14" width="52" height="34" rx="5" fill="#FCD900" ${HK}/><path d="M-26 -7h52" stroke="#000" stroke-width="2" stroke-dasharray="3 3"/><text x="0" y="12" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-style="italic" font-size="13">ACL</text></g><path d="M22 18l-6-4M20 32h-7M102 18l6-4M104 32h7" ${HK} fill="none"/>${hStar(16,52,6,.2)}${hStar(108,52,5,.9)}`,
  album: () => `<g class="fl1" transform="rotate(-6 62 46)"><path d="M14 22c16-6 32-6 48 2v52c-16-8-32-8-48-2z" fill="#fff" ${HK}/><path d="M110 22c-16-6-32-6-48 2v52c16-8 32-8 48-2z" fill="#fff" ${HK}/><rect x="22" y="30" width="14" height="18" rx="2" fill="#FCD900" ${HK}/><rect x="40" y="32" width="14" height="18" rx="2" fill="#E4EBFE" ${HK}/><rect x="70" y="32" width="14" height="18" rx="2" fill="#fff" stroke="#000" stroke-width="2" stroke-dasharray="3 3"/><rect x="88" y="30" width="14" height="18" rx="2" fill="#FCD900" ${HK}/></g>${hStar(104,14,6,.3)}${hStar(14,16,5,1)}`,
  quiz: () => `<g class="fl1">${hMini(48,44,-8,"#fff","#FCD900")}<text x="48" y="42" text-anchor="middle" transform="rotate(-8 48 44)" font-family="Albert Sans" font-weight="900" font-size="15">?</text><circle cx="78" cy="36" r="17" fill="#E4EBFE" fill-opacity=".9" ${HK}/><path d="M70 30a9 9 0 0 1 8-5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M90 49l14 14" stroke="#000" stroke-width="7" stroke-linecap="round"/></g>${hStar(108,18,6,.5)}${hStar(18,22,5,0)}`,
  trades: () => `<g class="fl1">${hMini(36,44,-10,"#fff","#FCD900")}${hMini(88,44,10,"#fff")}</g><path d="M44 14c10-8 26-8 36 0" fill="none" ${HK}/><path d="M74 8l7 6-9 3" fill="none" ${HK}/><path d="M80 76c-10 8-26 8-36 0" fill="none" ${HK}/><path d="M50 82l-7-6 9-3" fill="none" ${HK}/>${hStar(62,44,6,.4)}`,
  rank: () => `<g class="fl1"><path d="M44 16h36v16a18 18 0 0 1-36 0z" fill="#FCD900" ${HK}/><path d="M44 20H34v4a10 10 0 0 0 10 10M80 20h10v4a10 10 0 0 1-10 10" fill="none" ${HK}/><path d="M62 50v8" ${HK}/><rect x="50" y="58" width="24" height="8" rx="2" fill="#000"/><text x="62" y="35" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-size="15">1</text></g><rect x="20" y="70" width="24" height="14" fill="#E4EBFE" ${HK}/><rect x="80" y="74" width="24" height="10" fill="#fff" ${HK}/>${hStar(18,22,6,.2)}${hStar(106,24,5,.8)}`,
  ach: () => `<g class="fl1"><path d="M50 8l-10 26h14l8-20zM74 8l10 26H70l-8-20z" fill="#E4EBFE" ${HK}/><circle cx="62" cy="52" r="22" fill="#FCD900" ${HK}/><circle cx="62" cy="52" r="14" fill="#fff" ${HK}/>${hStar(62,52,8)}</g>${hStar(18,30,5,.4)}${hStar(106,64,6,1)}`,
  account: () => `<g class="fl1" transform="rotate(5 62 48)"><path d="M62 4v14" ${HK}/><rect x="30" y="18" width="64" height="58" rx="8" fill="#fff" ${HK}/><rect x="30" y="18" width="64" height="14" rx="6" fill="#FCD900" ${HK}/><circle cx="50" cy="52" r="10" fill="#E4EBFE" ${HK}/><path d="M66 46h18M66 54h14M66 62h18" stroke="#000" stroke-width="2.6" stroke-linecap="round"/></g>${hStar(16,30,6,.3)}${hStar(108,70,5,1)}`,
  help: () => `<g class="fl1"><circle cx="62" cy="44" r="26" fill="#FCD900" ${HK}/><text x="62" y="55" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-size="30">?</text></g>${hStar(20,24,6,.3)}${hStar(104,66,5,1)}`
};
const hdArt = p => HD_ART[p] ? `<div class="hdimg" aria-hidden="true"><svg viewBox="0 0 124 92">${HD_ART[p]()}</svg></div>` : "";
/* remplissage « colorié au feutre » */
let SEED = 7; const rnd = () => (SEED = SEED * 16807 % 2147483647) / 2147483647;
function scrib(pct, col) {
  const W = 340, H = 180, X = pct / 100 * W, sl = 42, k = col === "#000000";
  const zig = (step, off, j) => { let d = "", i = 0; for (let x = -60 + off; x < X + 6; x += step, i++) { const top = i % 2 === 0, xe = Math.min(x, X + (rnd() - .5) * 10); d += (i ? "L" : "M") + (top ? xe + sl + (rnd() - .5) * j : xe - sl + (rnd() - .5) * j).toFixed(1) + " " + (top ? -14 + rnd() * 10 : H + 4 + rnd() * 10).toFixed(1); } return d; };
  SEED = 7; if (pct <= 0) return "";
  const id = "rough" + (k ? "k" : "y");
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter></defs>
    <g filter="url(#${id})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="dr" pathLength="1" d="${zig(13, 0, 6)}" stroke="${col}" stroke-width="24" stroke-opacity="1"/><path class="dr d2" pathLength="1" d="${zig(15, 7, 8)}" stroke="${col}" stroke-width="18" stroke-opacity="1"/><path class="dr d3" pathLength="1" d="${zig(23, 4, 14)}" stroke="#fff" stroke-width="1.6" opacity="${k ? .08 : .12}"/></g></svg>`;
}
/* paquet booster aux couleurs de l'appli : alu jaune, gros ACL, bords sertis, se déchire */
function packSVG() {
  const W = 200, H = 300; let B = "M0 7"; for (let x = 0; x < W; x += 10) B += ` L${x+5} 0 L${x+10} 7`; B += ` L${W} ${H-7}`; for (let x = W; x > 0; x -= 10) B += ` L${x-5} ${H} L${x-10} ${H-7}`; B += "Z";
  const bands = `<g opacity=".22"><path d="${Array.from({length:50},(_,i)=>`M${i*4+1} 2V24M${i*4+1} ${H-24}V${H-2}`).join("")}" stroke="${(((SKINS[skin()] || {}).pk) || {}).band || "#000"}" stroke-width="1.6"/><path d="M0 24H${W}M0 ${H-24}H${W}" stroke="#000" stroke-width="1.5"/></g>`;
  const N = packN(), big = N > 3, back = i => { // autant de dos de cartes que de cartes dans le paquet (3 ou 5), en éventail
    const c = i - (N - 1) / 2, x = 60 + c * (big ? 22 : 30), rot = c * (big ? 6 : 8);
    return `<g class="cdk" style="--oy:${-140 + Math.abs(c) * (big ? 10 : 20)}px;--or:${c * (big ? 8 : 10)}deg;--ey:${-170 + Math.abs(c) * 5}vh;--er:${c * (big ? 13 : 24)}deg;--ed:${i * .06}s"><g transform="rotate(${rot} ${x+40} 140)"><rect x="${x}" y="40" width="80" height="112" rx="7" fill="#0c0c0c" stroke="#FCD900" stroke-width="2"/><image href="logo.png" x="${x+14}" y="84" width="52" height="23"/></g></g>`; };
  const SP = (SKINS[skin()] || {}).pk || {}, deco = SP.deco || "";
  const accOn = SP.acc ? (([n, x, y, w, r]) => `<svg x="${x}" y="${y}" width="${w}" height="${w * 52 / 64}" viewBox="0 0 64 52" overflow="visible"><g transform="rotate(${r} 32 26)">${SK_ACC[n]}</g></svg>`)(SP.acc) : "";
  const art = `<path d="${B}" fill="url(#pkY)"/><g clip-path="url(#pkC)">${deco}</g><g fill="none" stroke="#fff" stroke-width="1.4" opacity=".4"><path d="M30 60c20 30 10 80 30 120"/><path d="M150 40c-10 50 20 90 0 160"/><path d="M90 30c6 40-8 90 4 140"/></g>${bands}
    <image href="acl-logo.svg" x="14" y="70" width="172" height="64"${SP.white ? ' style="filter:invert(1)"' : ""}/>${accOn}<text x="100" y="168" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-style="italic" font-size="24" letter-spacing="1"${SP.txt ? ` fill="${SP.txt}"` : ""}>d'Kollek'</text>
    <g transform="rotate(-4 100 222)"><rect x="40" y="208" width="120" height="28" rx="14" fill="${SP.pill ? SP.pill[0] : "#000"}"/><text x="100" y="226.5" text-anchor="middle" font-family="Albert Sans" font-weight="900" font-style="italic" font-size="13" fill="${SP.pill ? SP.pill[1] : "#FCD900"}">${esc(t("pk_cards", packN())).toUpperCase()}</text></g>
    <path d="${B}" fill="none" stroke="#000" stroke-width="3.5" stroke-linejoin="round"/><path d="M${W} 32l-8 4 8 4" fill="#F1F2F4" stroke="#000" stroke-width="1.2"/><text x="${W-14}" y="38.5" text-anchor="end" font-size="6.5" font-weight="800" letter-spacing=".08em" font-family="Albert Sans">${esc(t("pk_open_here")).toUpperCase()}</text>
    <g clip-path="url(#pkC)"><rect class="sheen" x="-60" y="-40" width="60" height="400" fill="url(#pkS)" opacity=".55" transform="rotate(18 100 150)"/></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><clipPath id="pkC"><path d="${B}"/></clipPath><linearGradient id="pkS" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="pkY" x1="0" y1="0" x2="1" y2="1">${(SP.g || ["#FCD900", "#FFF3A6", "#FCD900", "#FFEB70", "#FCD900"]).map((c, i, a) => `<stop offset="${i / (a.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>
    <clipPath id="pkLow"><rect x="-20" y="34" width="240" height="300"/></clipPath><clipPath id="pkUp"><rect x="-20" y="-20" width="240" height="54"/></clipPath><g id="pkArt">${art}</g></defs>
    ${Array.from({ length: N }, (_, i) => back(i)).join("")}<use href="#pkArt" clip-path="url(#pkLow)"/><g class="tp"><use href="#pkArt" clip-path="url(#pkUp)"/></g><path d="M0 34H${W}" stroke="#000" stroke-width="1" stroke-dasharray="2 3" opacity=".35"/></svg>`;
}
/* progression : XP et niveau (calculés à partir des statistiques), série de jours, défis du jour */
const FIRE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.6.2 1.6 1 2.6 2 2.9C10.6 8.8 11 5.6 12 3z" fill="currentColor"/></svg>`;
const LVL_STEP = 150;
function xpOf(u) {
  const P = PLAYERS[u] || {}, col = ALLCOL[u] || {}, pk = col.pk || {}, C = col.c || {};
  const own = r => ALL.filter(c => c.r === r && C[c.k]).length, A = u === UID ? ACHS : (ALLACH[u] || {});
  return (pk.opened || 0) * 50 + (P.qn || 0) * 10 + (P.qp || 0) * 20 + (P.tr || 0) * 40 + Object.keys(A || {}).length * 50 + own("E") * 20 + own("L") * 50 + own("M") * 100 + (P.mt || 0) * 50 + (P.sg || 0) * 30 + (P.wx || 0) * 100;
}
const myXP = () => xpOf(UID);
function lvlOf(xp) { let l = 1; while (xp >= LVL_STEP * l * (l + 1) / 2) l++; const lo = LVL_STEP * (l - 1) * l / 2, hi = LVL_STEP * l * (l + 1) / 2; return { l, lo, hi, pct: Math.round((xp - lo) / (hi - lo) * 100) }; }
const prevWork = d => { let x = d - 1; while (!CFG.weekends && !isWork(x)) x--; return x; };
function streakInfo() { const pk = COL().pk || {}, td = dayNum(), alive = pk.sd === td || pk.sd === prevWork(td); return { n: alive ? (pk.sn || 0) : 0, today: pk.sd === td }; }
function questsToday() {
  const td = dayNum(), pk = COL().pk || {};
  return [
    { k: "pack", done: pk.sd === td, rw: "+50 XP", go: "packs" },
    { k: "quiz", done: Object.values(QS || {}).some(q => q && q.at && dayNum(q.at) === td), rw: t("qrw_quiz"), go: "quiz" },
    { k: "trade", done: trList().some(x => x.from === UID && x.at && dayNum(x.at) === td), rw: t("qrw_trade"), go: "trades" }
  ];
}
function xpFloat(el, txt) { if (!el || reduced()) return; const b = el.getBoundingClientRect(), d = document.createElement("div"); d.className = "v3-xpf"; d.textContent = txt; d.style.left = (b.left + b.width / 2) + "px"; d.style.top = (b.bottom + 6) + "px"; document.body.appendChild(d); setTimeout(() => d.remove(), 1400); }

/* ═════════ déplacer une carte : appui long dans l'album (admins) ═════════ */
let LP = { t: 0, fired: false };
function moveSheet(k) {
  const c = BYK[k] || (CARDS[k] && { k, n: CARDS[k].name, sec: CARDS[k].sec }); if (!c) return;
  openSheet(`<h3 class="mv-h">${t("mv_title", esc(c.n))}</h3><div class="mv-l">${secAZ().map(s => `<button class="mv-b" data-mvsec="${esc(s.id)}" data-mvk="${esc(k)}" aria-current="${c.sec === s.id}">${esc(loc(s.name))}${c.sec === s.id ? `<small>${t("mv_current")}</small>` : ""}</button>`).join("")}</div><button class="cta ghost" data-sheet-close>${t("mv_cancel")}</button>`);
}
document.addEventListener("pointerdown", e => {
  const el = e.target.closest && e.target.closest("#view .stk, #view .gst, #view .stk-empty, #view .gempty"); if (!el || !isAdmin()) return;
  const k = el.dataset.k || el.dataset.gk || el.dataset.mk; if (!k) return;
  LP.fired = false; clearTimeout(LP.t); el.classList.add("lp-on");
  LP.t = setTimeout(() => { LP.fired = true; el.classList.remove("lp-on"); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {} moveSheet(k); }, 550);
}, true);
["pointerup", "pointercancel", "pointerleave", "pointermove"].forEach(ev => document.addEventListener(ev, e => { if (ev === "pointermove" && !(Math.abs(e.movementX) + Math.abs(e.movementY) > 6)) return; clearTimeout(LP.t); document.querySelectorAll(".lp-on").forEach(x => x.classList.remove("lp-on")); }, true));
document.addEventListener("click", e => { if (LP.fired && e.target.closest && e.target.closest("#view .stk, #view .gst, #view .stk-empty, #view .gempty")) { e.stopImmediatePropagation(); e.preventDefault(); LP.fired = false; } }, true);
document.addEventListener("contextmenu", e => { if (isAdmin() && e.target.closest && e.target.closest("#view .stk, #view .gst, #view .stk-empty, #view .gempty")) e.preventDefault(); });
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-mvsec]"); if (!b) return;
  const k = b.dataset.mvk, sec = b.dataset.mvsec, c = CARDS[k]; closeSheet();
  if (!c || c.sec === sec) return;
  try { await withBusy(db.ref(`cards/${k}/sec`).set(sec)); toast(t("mv_done", esc(c.name), esc(loc((SECS[sec] || {}).name)))); } catch (er) { toast(t("err_generic")); }
});

/* ═════════ coquille de l'appli ═════════ */
let TAB = "home";
const BAR = [["home", "home", "tab_home"], ["album", "album", "tab_album"], ["packs", "pack", ""], ["quiz", "quiz", "tab_quiz"], ["trades", "trade", "tab_trades"]];
const SUBPAGES = ["rank", "ach", "account", "help", "admin"]; // ouvertes depuis l'accueil ou le menu : lien retour
const single = () => (($("#view") || {}).clientWidth || innerWidth) < 760;
function shell() {
  if ($("#view")) return;
  $("#app").innerHTML = `
    <header class="top"><button class="brand" data-go="home" aria-label="ACL d'Kollek'"><span class="lg-w"><img class="acl-logo hd hd-y" src="logo.png" alt="ACL"><img class="acl-logo hd hd-k" src="logo-k.png" alt=""><span class="xacc-w" id="xacc-w"></span></span><span class="brand-t">d'Kollek'</span></button>
      <div class="top-r"><button class="ic-btn qr-btn" data-meet="qr" aria-label="QR">${ic("qr")}</button><button class="ic-btn bell" id="bell-btn" aria-haspopup="menu">${ic("bell")}<em class="dot" id="bell-n" hidden></em></button>
      <button class="me-btn" id="me-btn" aria-haspopup="menu"><span class="av" id="me-av"></span></button></div>
      <div class="menu" id="me-menu" hidden role="menu"></div><div class="menu notif" id="bell-menu" hidden role="menu"></div></header>
    <main class="vg-app" id="view"></main>
    <nav class="fbar" id="fbar"></nav>
    <div class="modal" id="vg-modal" hidden role="dialog" aria-modal="true"><button class="modal-close" id="vg-modal-close" aria-label="×">${ic("x")}</button><div class="m-row"><button class="m-nav" id="vg-mprev" aria-label="‹">${ic("back")}</button><div id="vg-modal-card"></div><button class="m-nav" id="vg-mnext" aria-label="›">${ic("chev")}</button></div><div class="modal-tip" id="vg-modal-tip"></div></div>
    <div class="sheet-bg" id="sheet" hidden><div class="sheet" role="dialog" aria-modal="true"><button class="sheet-x" data-sheet-close aria-label="×">${ic("x")}</button><div id="sheet-in"></div></div></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <div class="skfx" id="skfx" aria-hidden="true"></div>`;
  $("#vg-modal-close").addEventListener("click", closeModal);
  $("#vg-mprev").addEventListener("click", e => { e.stopPropagation(); stepModal(-1); });
  $("#vg-mnext").addEventListener("click", e => { e.stopPropagation(); stepModal(1); });
  let mx = null; const mc = $("#vg-modal");
  mc.addEventListener("pointerdown", e => { mx = e.clientX; });
  mc.addEventListener("pointerup", e => { if (mx === null) return; const dx = e.clientX - mx; mx = null; if (Math.abs(dx) > 60) stepModal(dx < 0 ? 1 : -1); });
  $("#vg-modal").addEventListener("click", e => { if (e.target.id === "vg-modal") closeModal(); });
  $("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.closest("[data-sheet-close]")) closeSheet(); });
  $("#me-btn").addEventListener("click", e => { e.stopPropagation(); $("#bell-menu").hidden = true; const m = $("#me-menu"); m.hidden = !m.hidden; });
  $("#bell-btn").addEventListener("click", e => { e.stopPropagation(); $("#me-menu").hidden = true; const m = $("#bell-menu"); m.hidden = !m.hidden; if (!m.hidden) openBell(); });
  document.addEventListener("click", e => { ["#me-menu", "#bell-menu"].forEach(id => { const m = $(id); if (m && !m.hidden && e.target.isConnected && !e.target.closest(id)) m.hidden = true; }); });
}
function renderChrome() {
  applySkin();
  // pas de pastilles tant que les données ne sont pas chargées (sinon « 5 paquets » / « 1 notif » s'affichent une fraction de seconde)
  const ready = ["cards", "col", "acc", "secs", "cfg", "quiz", "qs", "trades"].every(k => LOADED.has(k));
  const qn = ready ? quizPending().length : 0, tn = ready ? trPending().length : 0, pk = ready ? packInfo() : {}, pn = (pk.stock || 0) + (pk.bonus || 0);
  const NT = ready ? notifs() : [], un = NT.filter(isNew).length;
  const bd = { packs: pn, quiz: qn, trades: tn + NT.filter(n => n.kind === "done" && isNew(n)).length };
  const bn = $("#bell-n"); if (bn) { bn.hidden = !un; bn.textContent = un > 9 ? "9+" : un; }
  { const bm = $("#bell-menu"); if (bm && !bm.hidden) bm.innerHTML = bellHTML(NT); }
  try { if (ready && navigator.setAppBadge) (un ? navigator.setAppBadge(un) : navigator.clearAppBadge()).catch(() => {}); } catch (e) {}
  $("#fbar").innerHTML = BAR.map(([id, icn, k]) => `<button class="${id === "packs" ? "fab" : ""}" data-go="${id}" aria-current="${TAB === id}" aria-label="${k ? t(k) : t("open_pack")}">${ic(icn)}${k ? `<span>${t(k)}</span>` : ""}${bd[id] ? `<em class="dot">${bd[id] > 99 ? "99+" : bd[id]}</em>` : ""}</button>`).join("");
  { const qb = document.querySelector(".qr-btn"); if (qb) { const on = meetOpenNow(); qb.hidden = !on; qb.classList.toggle("qr-live", on); } }
  const ps = (ACC && ACC.pseudo) || "?";
  $("#me-av").textContent = ini(ps);
  $("#me-menu").innerHTML = `<div class="menu-h"><b>${esc(ps)}</b><small>${esc(USER && USER.email)}</small></div>
    <button role="menuitem" data-go="account">${ic("user")}${t("tab_account")}</button>
    <button role="menuitem" data-go="rank">${ic("rank")}${t("tab_rank")}</button>
    <button role="menuitem" data-go="ach">${ic("ach")}${t("tab_ach")}</button>
    <button role="menuitem" data-go="help">${ic("help")}${t("tab_help")}</button>
    ${isApp() ? "" : `<button role="menuitem" data-install>${ic("dl")}${t("inst_btn")}</button>`}
    ${isAdmin() ? `<button role="menuitem" data-go="admin">${ic("tools")}${t("tab_admin")}</button>` : ""}
    ${themeSwitch()}
    ${pushSwitch()}
    <div class="menu-langs">${LANGS.map(l => `<button data-lang="${l}" aria-pressed="${LANG === l}" aria-label="${LANG_NAMES[l]}">${FLAGS[l]}${l.toUpperCase()}</button>`).join("")}</div>
    <button role="menuitem" data-act="logout">${ic("logout")}${t("logout")}</button>`;
}
const backHome = () => `<button class="back-link" data-go="home">${ic("back")}${t("tab_home")}</button>`;
const pageHead = (title, sub) => `<div class="scr-h${HD_ART[TAB] ? " has-art" : ""}">${SUBPAGES.includes(TAB) ? `<button class="sq-back" data-go="home" aria-label="${t("tab_home")}">${ic("back")}</button>` : "<span></span>"}<h1>${title}</h1><span></span>${hdArt(TAB)}</div>${sub ? `<p class="scr-sub">${sub}</p>` : ""}`;
let HOLD = false; // une animation ou un formulaire est en cours : pas de re-rendu automatique
// URL par page (#/album, #/echanges…) : on retombe sur la même page en actualisant, et le bouton retour marche
const ROUTES = { home: "", album: "album", packs: "paquets", quiz: "quiz", trades: "echanges", rank: "classement", ach: "succes", account: "compte", help: "aide", admin: "admin" };
const routeTab = () => { const r = decodeURIComponent(location.hash.replace(/^#\/?/, "")).toLowerCase(); return Object.keys(ROUTES).find(k => ROUTES[k] && ROUTES[k] === r) || "home"; };
function setRoute(tab, replace) {
  const url = ROUTES[tab] ? "#/" + ROUTES[tab] : location.pathname + location.search;
  if ((ROUTES[tab] ? location.hash === url : !location.hash)) return;
  try { history[replace ? "replaceState" : "pushState"](null, "", url); } catch (e) {}
}
addEventListener("popstate", () => { if (UID && routeTab() !== TAB) go(routeTab(), true); });
function go(tab, fromUrl) {
  achFlush(700);
  if (tab === "admin" && ACC && !isAdmin()) tab = "home";
  if (!(tab in ROUTES)) tab = "home";
  setRoute(tab, fromUrl);
  TAB = tab; HOLD = false; COVER = null;
  const m = $("#me-menu"); if (m) m.hidden = true;
  try { localStorage.setItem("acl_tab", tab); } catch (e) {}
  renderAll(); scrollTo({ top: 0 });
}
const WARM = {};
function warmUp(tab) { // réveille la fonction serveur avant qu'on en ait besoin (au plus une fois toutes les 4 minutes)
  const fn = { quiz: "answerQuiz", home: "openPack", packs: "openPack" }[tab]; if (!fn || !UID) return;
  if (Date.now() - (WARM[fn] || 0) < 24e4) return; WARM[fn] = Date.now();
  call(fn, { warm: 1 }).catch(() => {});
}
let DRAWN = null, _dw = 0; // dernier écran dessiné (null : rien encore depuis la connexion)
function renderAll() {
  if (!UID) return;
  shell(); renderChrome();
  const v = $("#view");
  if (!["cards", "col", "acc", "secs", "cfg"].every(k => LOADED.has(k))) { v.innerHTML = `<p class="hint pad">${t("loading")}</p>`; return; }
  // premier affichage : on attend toutes les données (XP, succès, quiz…) pour ne pas redessiner l'accueil une seconde plus tard (max 3 s)
  if (!DRAWN && REFS.some(r => !LOADED.has(r.key)) && Date.now() - SINCE < 3000) { if (!v.querySelector(".hint")) v.innerHTML = `<p class="hint pad">${t("loading")}</p>`; clearTimeout(_dw); _dw = setTimeout(refresh, 3050 - (Date.now() - SINCE)); return; }
  // même écran redessiné (données arrivées) : sans rejouer les animations d'entrée
  v.classList.toggle("still", DRAWN === TAB); DRAWN = TAB;
  if (TAB === "admin" && !isAdmin()) { TAB = "home"; setRoute("home", true); }
  v.dataset.tab = TAB; document.body.dataset.tab = TAB;
  warmUp(TAB);
  ({ home: renderHome, packs: renderPacks, album: renderAlbumView, quiz: renderQuiz, trades: renderTrades, rank: renderRank, ach: renderAch, account: renderAccount, help: renderHelp, admin: renderAdmin }[TAB] || renderHome)();
  LASTSIG[TAB] = viewSig(TAB);
  document.querySelectorAll("#view .scr-h h1").forEach(h => { let fs = 40; h.style.fontSize = fs + "px"; while ((h.scrollWidth > h.clientWidth + 1 || h.offsetHeight > fs * 2.3) && fs > 22) h.style.fontSize = --fs + "px"; });
}
/* photo de sa carte : chacun choisit de l'afficher ou non, et peut changer d'avis dans Mon compte.
   Carte de collègue : photo masquée tant que la personne (ou un admin) ne l'a pas activée (phOn).
   Véhicules, lieux… : photo visible sauf si on la masque (phOff). */
const phVis = c => !!(c && c.ph) && (c.fam && c.fam !== "e" ? !c.phOff : c.phOn === true); // même règle que database.rules.json
const myPhRaw = () => { const c = ACC && ACC.card && CARDS[ACC.card]; return c && c.ph ? c : null; };
const phToggle = cls => { const c = myPhRaw(); if (!c) return ""; const off = !phVis(c);
  return `<div class="ph-tg ${cls || ""}"><button type="button" class="cta${off ? "" : " ghost"} small" data-phtg="${off ? 1 : 0}">${ic(off ? "eye" : "eyeoff")}${t(off ? "ph_show" : "ph_hide")}</button><small>${t((off ? "ph_off" : "ph_on") + (cls === "acc-ph" ? "_a" : "_h"))}</small></div>`; };
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-fpopen]")) fpOpen(); });
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-phtg]"); if (!b || b.disabled) return;
  e.preventDefault(); e.stopPropagation(); b.disabled = true;
  const on = b.dataset.phtg === "1";
  try {
    await call("setPhoto", { on });
    const raw = CARDS[ACC.card]; if (raw) { if (on) raw.phOn = true; else delete raw.phOn; }
    build(); const c = BYK[ACC.card];
    document.querySelectorAll(".ph-tg").forEach(x => { const cls = [...x.classList].filter(k => k !== "ph-tg").join(" "); x.outerHTML = phToggle(cls); });
    document.querySelectorAll(`.wo-card, .acc-card`).forEach(x => { const o = c && x.querySelector(`.card[data-k="${CSS.escape(c.k)}"]`); if (o) { const fl = o.classList.contains("flipped"); o.outerHTML = cardHTML(c); const n = x.querySelector(`.card[data-k="${CSS.escape(c.k)}"]`); if (n) { n.style.animation = "none"; if (fl) n.classList.add("flipped"); } } });
    toast(t(on ? "ph_shown" : "ph_hidden"));
  } catch (er) { b.disabled = false; toast(errMsg(er)); }
});
let GIFT_DONE = false;
function maybeGift() {
  if (OB || needOb() || GIFT_DONE || !ACC || !ACC.card || ACC.giftSeen || !BYK[ACC.card] || !LOADED.has("cards")) return;
  GIFT_DONE = true;
  setTimeout(() => legendary(BYK[ACC.card], t("gift_kicker"), t("gift_title"), phToggle("wo-ph")).then(() => db.ref(`accounts/${UID}/giftSeen`).set(true).catch(() => {})), 500);
}
let _rr = 0;
function refresh() { // données reçues
  if (!UID || !$("#view")) return;
  cancelAnimationFrame(_rr);
  _rr = requestAnimationFrame(() => {
    build(); renderChrome(); maybeOb(); maybeGift(); maybeEvCards(); checkSecDone();
    if (HOLD) { refreshProg(); return; }
    if (TAB === "album" && (turning || (document.activeElement && document.activeElement.id === "aq"))) return;
    if (TAB === "trades") { const sx = [...document.querySelectorAll(".vt-scroll")].map(x => x.scrollLeft), q = document.activeElement && document.activeElement.id === "vt-msg"; renderTrades(); document.querySelectorAll(".vt-scroll").forEach((x, j) => { x.scrollLeft = sx[j] || 0; }); if (q) { const el = $("#vt-msg"); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (er) {} } } return; }
    if (TAB === "admin" || TAB === "account") { if (!document.activeElement || !document.activeElement.closest("#view form")) keepScroll(renderAll); return; }
    const sig = viewSig(TAB); if (sig && sig === LASTSIG[TAB]) return; // rien de visible n'a changé : on ne redessine pas
    keepScroll(renderAll);
  });
}
/* ne redessiner l'accueil et l'album que si ce qu'ils affichent a changé ; garder la position de défilement */
const LASTSIG = {};
const keepScroll = f => { const y = scrollY; f(); if (Math.abs(scrollY - y) > 2) scrollTo(0, y); };
function viewSig(tab) {
  try {
    if (tab === "home") { const pk = packInfo(), tk = rkTop(HRK); return JSON.stringify([tk.L.slice(0, 3), tk.me, pk.stock, pk.bonus, ownedN(), myXP(), streakInfo(), questsToday().map(q => q.done), quizPending().length, trPending().length, Object.keys(ACHS || {}).length, myRank(), ACC && ACC.pseudo, ACC && ACC.card, ALL.length, LANG, THEME, DQ, ACC && ACC.dq, GOLD, goldLive(), goldGot(), EVENTS, COL().ev, annivToday().length, cupMine(), lastCup()]); }
    if (tab === "album") return JSON.stringify([myC(), ALL.concat(NCS, BONUS).map(c => [c.k, c.sec, c.sec2, c.sec3, c.n, c.r, c.ph, c.look]), SECLIST.map(x => [x.id, x.ord, x.cnt, loc(x.name)]), Object.keys(QS || {}).sort(), Object.keys(QUIZ || {}).sort(), ACC && ACC.card, LANG, THEME, Object.keys(SIGS || {}).sort(), SHOWSIG]);
  } catch (e) {}
  return null;
}
function progHTML() {
  const owned = ownedN();
  return `<div class="vg-prog"><div class="vg-prog-top"><span>${t("my_album")}</span><b>${owned} / ${ALL.length}</b></div><div class="vg-progbar"><i style="width:${ALL.length ? owned / ALL.length * 100 : 0}%"></i></div>
    <div class="vg-prog-r">${RARS.map(r => { const all = ALL.filter(c => c.r === r); return `<span class="${r}"><b>${all.filter(c => myC()[c.k]).length}/${all.length}</b>${RL(r)}</span>`; }).join("")}</div></div>`;
}
/* étagère bonus en 3 sous-sections : jubilés (à la date anniversaire), lieux (sur place), événements (pendant l'événement) */
const bonusKind = c => { const d = CARDS[c.k] || c; return d.jub ? "jub" : d.ev ? "ev" : d.egg ? "egg" : "pl"; };
function bonusShelf() {
  if (!BONUS.length) return "";
  const C = myC(), mine = BONUS.filter(c => C[c.k]), EV = Object.fromEntries(evAll().map(e => [e.id, e]));
  const lock = c => { const d = CARDS[c.k] || {}, k = bonusKind(c), e = EV[d.ev];
    if (k === "ev" && !(e && evOn(e))) return ""; // événement passé ou à venir : carte cachée tant qu'on ne l'a pas
    if (k === "egg") return `<div class="gempty bk"><span>${ic("lock")}</span><b>?</b><em>${t("bg_lock")}</em></div>`; // carte secrète : ni nom ni indice
    const h = k === "jub" ? t("bj_lock", +d.jub) : k === "ev" ? (d.evq ? t("be_lock_q") : t("be_lock")) : t("bp_lock");
    return `<div class="gempty bk"><span>${ic(k === "jub" ? "cake" : k === "ev" ? "gift" : "pin")}</span><b>${k === "jub" ? t(+d.jub > 1 ? "bj_n" : "bj_1", +d.jub) : esc(name2(c))}</b><em>${h}</em></div>`; };
  const G = [["jub", "cake", t("bk_jub")], ["pl", "pin", t("bk_pl")], ["ev", "gift", t("bk_ev")], ["egg", "star", t("bk_egg")]].map(([k, icn, title]) => {
    const all = BONUS.filter(c => bonusKind(c) === k).sort((a, b) => k === "jub" ? (+(CARDS[a.k] || {}).jub || 0) - (+(CARDS[b.k] || {}).jub || 0) : 0);
    if (!all.length) return "";
    const got = all.filter(c => C[c.k]), keys = got.map(c => c.k).join(","), cells = all.map((c, i) => C[c.k] ? `<button class="gst" data-gk1="${esc(c.k)}" data-gkl="${esc(keys)}" style="--i:${i}">${ownCard(c)}</button>` : lock(c)).filter(Boolean);
    return `<div class="bonus-sub"><div class="bonus-sh2"><span class="bonus-ic">${ic(icn)}</span><b>${title}</b><em>${got.length} / ${k === "ev" ? got.length + all.filter(c => !C[c.k] && lock(c)).length : all.length}</em></div><p class="bonus-p">${t("bk_" + k + "_h")}</p>
      ${cells.length ? `<div class="ggrid">${cells.join("")}</div>` : `<div class="bonus-empty">${ic(icn)}<span>${t("bk_ev_none")}</span></div>`}</div>`; }).join("");
  return `<section class="bonus-sh"><div class="bonus-h"><b>${t("bonus_t")}</b><span>${mine.length ? t("bonus_n", mine.length) : ""}</span></div><p class="bonus-p">${t("bonus_hint2")}</p>${G}</section>`;
}
/* cartes événement sans QR : réclamées une fois par visite pendant l'événement */
let EVCL = false;
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && UID) db.ref(`accounts/${UID}/lastSeen`).set(firebase.database.ServerValue.TIMESTAMP).catch(() => {}); }); // retour dans l'appli = nouvelle connexion
function maybeEvCards() {
  if (EVCL || OB || needOb() || !UID || !LOADED.has("cards") || !LOADED.has("events") || !LOADED.has("fetes") || !LOADED.has("col")) return;
  const C = myC(), EV = Object.fromEntries(evAll().map(e => [e.id, e]));
  const due = Object.entries(CARDS).filter(([k, c]) => c && c.ev && !c.evq && c.active !== false && c.r && !C[k] && evOn(EV[c.ev]));
  if (!due.length) return; EVCL = true;
  call("claimEvent").then(async r => { for (const k of (r && r.got) || []) if (BYK[k]) await legendary(BYK[k], t("be_kick"), t("be_title")); }).catch(() => {});
}
function albumFill() {
  const owned = ownedN(), pct = Math.round(owned / (ALL.length || 1) * 100), mine = ACC && ACC.card && BYK[ACC.card] && myC()[ACC.card] ? BYK[ACC.card] : null;
  const tx = `<span class="lb">${t("my_album")}</span><span class="big">${pct} %</span><span class="of">${t("home_cards_of", owned, ALL.length)}</span><span class="nx">${owned >= ALL.length && ALL.length ? t("home_complete") : t("home_left", ALL.length - owned)}</span>`;
  return `<div class="afill" style="--p:${pct}%${mine ? "" : ";padding-right:18px"}"><span class="lvl"></span><div class="tx">${tx}</div><div class="inv" aria-hidden="true">${tx}</div>${mine ? `<span class="me" data-mycard role="button" aria-label="${esc(mine.n)}">${cardHTML(mine)}</span>` : ""}</div>`;
}
function fillAnim() {}
function refreshProg() { const box = document.querySelector("#view .vg-prog"); if (box) box.outerHTML = progHTML(); }

/* ═════════ V3.31 : rendez-vous (question du jour, heure dorée, événements, anniversaires, coupe des services), bourse aux doubles, sections complètes ═════════ */
const SEC_POP = new Set(); // sections complètes déjà animées pendant cette visite
// Bandeau de section (vue grille) : se remplit de noir comme « Mon album », texte jaune/blanc sous le noir, entièrement noir + badge une fois complète
const secBand = (name, got, tot) => { const full = got >= tot && tot > 0, p = tot ? Math.round(got / tot * 100) : 0, r = full ? secSeal() : `<span class="cnt">${got} / ${tot}</span>`, row = `<b>${esc(name)}</b>${r}`;
  return `<div class="gsec-h sbd${full ? " full" : ""}${got ? "" : " zero"}" style="--p:${p}%"><span class="lvl"></span><div class="tx">${row}</div><div class="inv" aria-hidden="true">${row}</div></div>`; };
const secSeal = () => `<em class="sec-seal"><i>${ic("check")}</i>${t("sec_done_rb")}</em>`;
const secStars = () => `<span class="sec-stars" aria-hidden="true">${[[6, 10, 0], [88, 6, .5], [94, 58, 1], [3, 66, 1.4], [52, 3, .8], [72, 92, 1.2], [30, 96, .3]].map(([x, y, d]) => `<b style="left:${x}%;top:${y}%;--d:${d}s"></b>`).join("")}</span>`;
const secPop = k => { if (SEC_POP.has(k)) return ""; SEC_POP.add(k); return " pop"; };
const secStamp = () => `<span class="sec-stamp" role="img" aria-label="${t("sec_done_rb")}" title="${t("sec_done_rb")}">${ic("check")}</span>`; // tampon « section complète »
const secOk = () => `<span class="sec-ok" role="img" aria-label="${t("sec_done_rb")}" title="${t("sec_done_rb")}">${ic("check")}</span>`;
const fmtLong = iso => { const d = dateDay(iso); return d == null ? "" : new Intl.DateTimeFormat(LANG, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d * 864e5)); };
const fmtHM = ms => new Intl.DateTimeFormat(LANG, { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(ms));
const okSince = v => /^\d{4}-\d\d-\d\d$/.test(v || "");
const fmtBd = (md, y) => new Intl.DateTimeFormat(LANG, { day: "numeric", month: "long", ...(y ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${y || 2000}-${md}T00:00:00Z`));
function annivToday() { // anniversaires du jour : perso (date de naissance publique) puis pro (entrée à l'ACL)
  const iso = new Date(dayNum() * 864e5).toISOString(), y = +iso.slice(0, 4), md = iso.slice(5, 10), leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const isDay = d => d === md || (!leap && md === "02-28" && d === "02-29");
  const perso = ALL.filter(c => c.fam === "e" && isDay(c.bd)).map(c => ({ c, p: true, n: +c.by ? y - +c.by : 0 }));
  return perso.concat(ALL.filter(c => c.fam === "e" && okSince(c.since) && isDay(c.since.slice(5)) && +c.since.slice(0, 4) < y).map(c => ({ c, n: y - +c.since.slice(0, 4) })));
}
const face = c => `<span class="fc-av">${c.ph ? photo(c) : `<b>${esc(ini(c.n))}</b>`}</span>`;
let ANN_OPEN = false; // case des anniversaires ouverte (gardée entre deux rendus)
const annIc = p => p ? `<span class="aic p">${ic("cake")}</span>` : `<span class="aic w">ACL</span>`;
const annSub = (p, n) => p ? (n ? t("annd_age", n) : t("annd_p")) : t("annd_yrs", n);
const andList = a => { try { return new Intl.ListFormat(LANG, { type: "conjunction" }).format(a); } catch (e) { return a.join(", "); } };
const stackF = (cs, max) => `<span class="stk">${cs.slice(0, max).map(face).join("")}${cs.length > max ? `<span class="fc-av more"><b>+${cs.length - max}</b></span>` : ""}</span>`;
const tapL = cs => { const o = cs.filter(c => myC()[c.k]); return o.length ? ` data-gk1="${esc(o[0].k)}" data-gkl="${esc(o.map(c => c.k).join(","))}" role="button"` : ""; };
function annivHTML() {
  const L = annivToday(); if (!L.length) return "";
  // un anniversaire perso par ligne ; les anniversaires pro regroupés par nombre d'années (arrivées ensemble)
  const G = L.filter(x => x.p).map(x => ({ p: true, n: x.n, cs: [x.c] })), W = {};
  L.filter(x => !x.p).forEach(x => { (W[x.n] = W[x.n] || { p: false, n: x.n, cs: [] }).cs.push(x.c); });
  G.push(...Object.values(W).sort((a, b) => b.n - a.n));
  const who = g => g.cs.length > 1 ? andList(g.cs.map(c => firstN(c.n))) : esc(g.cs[0].n);
  return `<details class="v3-box annd${G.length > 6 ? " scr" : ""}" data-annd${ANN_OPEN ? " open" : ""}><summary class="annd-h">${ic("cake")}<b>${t("annd_t")}</b><em class="annd-n">${L.length}</em><i class="annd-chev" aria-hidden="true"></i></summary>
    <div class="annd-l">${G.map(g => `<div class="annd-r"${tapL(g.cs)}>${g.cs.length > 1 ? stackF(g.cs, 3) : face(g.cs[0])}<span class="ann-t"><b class="cl2">${who(g)}</b><small>${annSub(g.p, g.n)}</small></span>${annIc(g.p)}</div>`).join("")}</div></details>`;
}
/* ═════ ARCHIVES : départs, visibles par les admins ═════ */
const todayIso = () => new Date(dayNum() * 864e5).toISOString().slice(0, 10);
const archYrs = c => okSince(c.since) && c.arch && okSince(c.arch.d) ? Math.max(0, Math.floor((dateDay(c.arch.d) - dateDay(c.since)) / 365.25)) : null;
function archAsk(k) {
  const c = BYK[k]; if (!c) return;
  openSheet(`<form id="f-arch" class="form arch-sh"><div class="arch-top">${face(c)}<span><h3>${esc(t("arch_q", c.n))}</h3><p class="muted">${esc(loc((SECS[c.sec] || {}).name))}</p></span></div>
    <p class="hint left">${t("arch_p")}</p>
    <label>${t("arch_d")}<input type="date" name="d" value="${todayIso()}" required></label>
    <div class="row"><button class="cta danger">${ic("lock")}${t("arch_btn")}</button><button type="button" class="cta ghost" data-sheet-close>${t("mv_cancel")}</button></div></form>`);
  $("#f-arch").addEventListener("submit", async e => { e.preventDefault(); const d = okSince(e.target.d.value) ? e.target.d.value : todayIso();
    try { await withBusy(db.ref(`cards/${k}`).update({ active: false, arch: { at: Date.now(), d, by: UID, no: c.no || 0 } })); closeSheet(); closeModal(); toast(t("arch_done", c.n)); } catch (er) { toast(t("err_generic")); } });
}
async function archRestore(k) { const c = BYK[k]; try { await withBusy(db.ref(`cards/${k}`).update({ active: true, arch: null })); closeModal(); toast(t("arch_back", c ? c.n : "")); } catch (e) { toast(t("err_generic")); } }
function archHTML() {
  if (!isAdmin()) return "";
  const A = ARCH, n = A.length;
  const yrs = c => { const y = archYrs(c); return y == null ? "" : " · " + t("annd_yrs", y); };
  const span = c => `${okSince(c.since) ? c.since.slice(0, 4) : "?"} – ${c.arch.d ? c.arch.d.slice(0, 4) : "?"}`;
  const nq = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return `<div class="panel arch a3"><div class="arch-h">${ic("lock")}<b>${t("arch_t")}</b><em>${n}</em><small>${t("arch_admin")}</small></div>
    ${n ? `<div class="arch-q">${ic("search")}<input type="search" id="arch-q" placeholder="${esc(t("arch_search"))}" autocomplete="off"></div>
    <div class="tbl" id="arch-l">${A.map(c => `<div class="tr-u" data-q="${esc(nq(c.n + " " + loc((SECS[c.sec] || {}).name)))}">${face(c)}<span class="u-n"><b>${esc(c.n)}</b><small>${esc(loc((SECS[c.sec] || {}).name))} · ${span(c)}${yrs(c)}</small></span><span class="u-a"><button class="mini-btn" data-gk1="${esc(c.k)}" data-gkl="${esc(A.map(x => x.k).join(","))}">${t("arch_see")}</button><button class="mini-btn" data-arch="restore" data-k="${esc(c.k)}">${t("arch_restore")}</button></span></div>`).join("")}</div><p class="hint left" id="arch-0" hidden>${t("arch_nores")}</p>` : `<p class="hint left">${t("arch_none")}</p>`}</div>`;
}
function bindArch() { const q = $("#arch-q"); if (!q) return; const nq = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  q.addEventListener("input", () => { const v = nq(q.value); let k = 0; document.querySelectorAll("#arch-l .tr-u").forEach(r => { const ok = !v || r.dataset.q.includes(v); r.hidden = !ok; k += ok; }); $("#arch-0").hidden = k > 0; }); }

function eventsHTML() {
  return evActive().map(e => { const got = (COL().ev || {})[e.id], pend = (e.packs | 0) > 0 && !got && evGift(e), soon = (e.packs | 0) > 0 && !got && e.gift && dayNum() < dateDay(e.gift);
    return `<div class="v3-box evb${e.theme ? " th-" + esc(e.theme) : ""}">${ic("gift")}<span class="ann-t"><b>${esc(loc(e.name) || t("ev_ltd"))}</b><small>${pend ? t("ev_packs", e.packs | 0) : soon ? t("ev_soon", e.packs | 0, fmtLong(e.gift)) : e.to ? t("ev_until", fmtLong(e.to)) : ""}</small></span></div>`; }).join("");
}
function goldHTML() {
  if (!goldLive() || goldGot()) return "";
  return `<div class="v3-box gold"><span class="ann-t"><b>${t("gold_t")}</b><small>${t("gold_sub", fmtHM(GOLD.to))}</small></span><button class="v3-btn gold-b" data-gold>${t("gold_btn")}</button></div>`;
}
async function claimGold(btn) {
  btn.disabled = true;
  try { await call("claimGolden"); ACC.gold = GOLD.wk; toast(t("gold_ok")); const [x, y] = center(btn); sparks(x, y, ["#FCD900", "#fff", "#000"], 34, 160); setTimeout(() => keepScroll(renderAll), 700); }
  catch (e) { toast(errMsg(e)); btn.disabled = false; if (/golden/.test(e.message || "")) setTimeout(() => keepScroll(renderAll), 400); }
}
/* la question du jour : demandée au serveur une fois par jour */
function loadDQ() {
  const d = dayNum(); if (!UID || (DQ && DQ.day === d) || Date.now() - DQ_BUSY < 15000) return;
  DQ_BUSY = Date.now();
  fns.httpsCallable("dailyQ")({}).then(r => { DQ = r.data && r.data.none ? { day: d, none: true } : r.data; refresh(); }).catch(() => {});
}
const dqOk = () => !!DQ && !DQ.none && DQ.day === dayNum() && !!DQ.opts && DQ.opts.filter(k => BYK[k]).length >= 2;
function dqTile() { // case de l'accueil : on répond directement dedans (jaune avant, noire après)
  if (!dqOk()) return "";
  const me = ((ACC && ACC.dq) || {})[DQ.day];
  const opts = DQ.opts.map(k => BYK[k]).filter(Boolean), first = c => esc(c.fam === "e" ? fnOf(c) : String(c.n).split(/\s+/)[0]);
  const badge = c => !me ? "" : c.k === me.a ? (me.ok ? `<i class="dqt-ok">${ic("check")}<em>+1 pt</em></i>` : `<i class="dqt-ko">${ic("x")}</i>`) : "";
  const cls = c => !me ? "" : c.k === me.a ? (me.ok ? " right" : " wrong") : c.k === me.ans ? " sol" : " off";
  return `<div class="v3-box dqt${me ? " done" : ""}"><b class="v3-h">${t("dq_t")}</b><small class="dqt-k">${esc(t("fact_" + DQ.k))}</small><span class="dqt-v">${esc(t("dq_val", loc(DQ.a)))}</span>
    <div class="dqt-o">${opts.map(c => `<button class="dqt-b${cls(c)}" data-dq="${esc(c.k)}"${me ? " disabled" : ""} aria-label="${esc(c.n)}">${badge(c)}${face(c)}<b>${first(c)}</b></button>`).join("")}</div></div>`;
}
function dqSheet() { if (dqOk()) openSheet(`<div class="dq-sh">${dqHTML()}</div>`); }
function dqHTML() {
  if (!dqOk()) return "";
  const me = ((ACC && ACC.dq) || {})[DQ.day], opts = DQ.opts.map(k => BYK[k]).filter(Boolean);
  const first = c => esc(c.fam === "e" ? fnOf(c) : String(c.n).split(/\s+/)[0]);
  return `<div class="dq"><div class="v3-row"><b class="v3-h">${t("dq_t")}</b><span class="v3-pill">${me ? (me.ok ? t("dq_ok_pill") : t("dq_ko_pill")) : "+30 XP"}</span></div>
    <p class="dq-q">${t("dq_q", esc(t("fact_" + DQ.k)), esc(loc(DQ.a)))}</p>
    <div class="dq-opts">${opts.map(c => `<button class="dq-o${me ? (c.k === me.ans ? " right" : c.k === me.a ? " wrong" : " off") : ""}" data-dq="${esc(c.k)}"${me ? " disabled" : ""}>${face(c)}<b>${first(c)}</b></button>`).join("")}</div>
    ${me ? `<p class="dq-res">${me.ok ? t("dq_right") : t("dq_wrong", esc((BYK[me.ans] || {}).n || ""))}</p>` : ""}</div>`;
}
async function answerDQ(btn) {
  if (!DQ || btn.disabled) return;
  document.querySelectorAll("[data-dq]").forEach(b => { b.disabled = true; }); btn.classList.add("picked");
  try {
    const r = await call("dailyQ", { a: btn.dataset.dq });
    ACC.dq = { ...(ACC.dq || {}), [DQ.day]: { a: btn.dataset.dq, ok: r.ok, ans: r.ans } };
    if (r.ok) { const [x, y] = center(btn); sparks(x, y, ["#FCD900", "#000", "#fff"], 30, 130); }
    if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 1500); // laisser voir le résultat d'abord
    const box = btn.closest(".dq"); if (box) box.outerHTML = dqHTML();
    if (TAB === "home") keepScroll(renderAll);
  } catch (e) { toast(errMsg(e)); document.querySelectorAll("[data-dq]").forEach(b => { b.disabled = false; }); btn.classList.remove("picked"); }
}
/* Coupe des services : nouvelles cartes par personne depuis lundi (w0 = cartes au début de la semaine) */
function cupBoard() {
  const g = {}, tot = ALL.length || 1;
  Object.values(PLAYERS).forEach(p => { if (!p || !p.p || !p.sec || !SECS[p.sec]) return; const d = Math.max(0, (p.own || 0) - (p.w0 == null ? (p.own || 0) : p.w0)); (g[p.sec] = g[p.sec] || []).push({ d, pct: (p.own || 0) / tot }); });
  return Object.entries(g).map(([s, m]) => ({ s, n: m.length, avg: m.reduce((a, x) => a + x.d, 0) / m.length, pct: Math.round(m.reduce((a, x) => a + x.pct, 0) / m.length * 100) })).sort((a, b) => b.avg - a.avg || b.n - a.n || loc(SECS[a.s].name).localeCompare(loc(SECS[b.s].name)));
}
/* nom court d'un service pour la coupe : « Équipe Marcom » → « Marcom », « La Direction » → « Codir » */
const svcShort = id => { const n = loc((SECS[id] || {}).name) || ""; if (/^(la |the |die )?direction$|^direktion$/i.test(n.trim())) return "Codir"; return n.replace(/^\s*(l['’]\s*équipe|équipe|team|l['’]|la|le|les|the|die|der|das)\s+/i, "").replace(/^./, c => c.toUpperCase()) || n; };
const lastCup = () => { const ks = Object.keys(CUP || {}).map(Number).filter(k => CUP[k] && CUP[k].sec).sort((a, b) => b - a); return ks.length ? { wk: ks[0], ...CUP[ks[0]] } : null; };
const num1 = v => (Math.round(v * 10) / 10).toString().replace(".", LANG === "en" ? "." : ",");
function cupMine() { const P = PLAYERS[UID] || {}, B = cupBoard(), i = B.findIndex(x => x.s === P.sec); return i < 0 ? null : { r: i + 1, v: num1(B[i].avg) }; }
/* section complétée : petite fête la première fois */
let SECQ = [];
function checkSecDone() {
  if (LOST || !UID || !ALL.length || !LOADED.has("col") || !LOADED.has("cards")) return; // poisson d'avril : pas de fausses alertes
  const key = "acl_secdone_" + UID, done = visSecs().filter(s => s.items.every(c => myC()[c.k])).map(s => s.id);
  let seen = null; try { seen = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) {}
  try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) {}
  if (seen) SECQ = SECQ.concat(done.filter(id => !seen.includes(id) && !SECQ.includes(id)));
  if (SECQ.length && !HOLD && !opening && !OB) {
    const names = SECQ.map(id => loc((SECS[id] || {}).name)).join(", "); SECQ = [];
    setTimeout(() => { toast(t("sec_done_toast", names)); sparks(innerWidth / 2, innerHeight / 3, ["#FCD900", "#fff", "#000"], 46, 200); }, 400);
  }
}
/* ═════════ RENCONTRES EN VRAI : mon QR (change toutes les 15 s), scanner, défi de la semaine, dédicace ═════════ */
let WEEK = null, WEEK_ASKED = 0, MEVT_AT = 0;
const silent = (name, data) => fns.httpsCallable(name)(data || {}).then(r => r.data);
const firstN = n => esc(String(n || "").split(/\s+/)[0]);
const wkNow = () => Math.floor((dayNum() + 3) / 7);
const wkLeft = () => 6 - ((dayNum() + 3) % 7); // jours restants avant dimanche soir
function loadWeek() {
  if (!UID || WEEK || Date.now() - WEEK_ASKED < 60000) return;
  WEEK_ASKED = Date.now();
  silent("weekPair").then(r => { if (r && r.pair && !WEEK) { WEEK = r.pair; refresh(); } }).catch(() => {});
}
function wkTile() { // case compacte : portrait rond (touche = en grand), jours de la semaine, bouton Scanner
  const c = WEEK && WEEK.u && BYK[WEEK.k]; if (!c) return "";
  const done = !!WEEK.done, n = wkLeft(), sec = loc((SECS[c.sec] || {}).name), td = (dayNum() + 3) % 7;
  const dn = i => new Intl.DateTimeFormat(LANG, { weekday: "narrow", timeZone: "UTC" }).format(new Date((dayNum() - td + i) * 864e5));
  return `<div class="v3-box wk wk3c${done ? " done" : ""}"><b class="v3-h">${t("wk_t")}</b>
    <button class="wk-ph" data-wkzoom aria-label="${esc(c.n)}">${face(c)}</button>
    <span class="wn"><b>${esc(c.n)}</b><small>${esc(sec)}</small></span>
    <span class="dots">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i class="${i < td ? "p" : ""}${i === td ? " on" : ""}">${esc(dn(i))}</i>`).join("")}</span>
    <span class="rw">${done ? t("wk_done") : t("wk_rw") + " · " + (n ? "J-" + n : t("wk_last"))}</span>
    <button class="wk-go" data-meet="scan"${done ? " disabled" : ""}>${done ? ic("check") + t("wk_ok") : ic("qr") + t("meet_scan")}</button></div>`;
}
function wkZoom() { // le visage du binôme en grand
  const c = WEEK && BYK[WEEK.k]; if (!c) return;
  const done = !!WEEK.done, n = wkLeft();
  openSheet(`<div class="wkz"><b class="v3-h">${t("wk_t")}</b><span class="wkz-ph">${face(c)}</span><b class="wkz-n">${esc(c.n)}</b><small>${esc(loc((SECS[c.sec] || {}).name))}</small>
    <span class="v3-pill">${done ? t("wk_done") : t("wk_rw") + " · " + (n ? "J-" + n : t("wk_last"))}</span>
    ${done ? "" : `<button class="cta" data-meet="scan" data-sheet-close>${ic("qr")} ${t("meet_scan")}</button>`}</div>`);
  hydratePhotos($("#sheet-in"));
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-wkzoom]"); if (b) { e.preventDefault(); wkZoom(); } });
/* série : compteur à palettes et prochain paquet gratuit sur un ticket */
function fmtNext(at) {
  const hm = new Intl.DateTimeFormat(LANG, { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(at)).replace(":", LANG === "fr" ? "h" : ":");
  const dd = dayNum(at) - dayNum(); if (dd <= 0) return hm;
  return (dd === 1 ? t("sk_tomorrow") : new Intl.DateTimeFormat(LANG, { weekday: "short", timeZone: TZ }).format(new Date(at))) + " " + hm;
}
function streakBox(st, on) {
  const digits = String(st.n).padStart(2, "0").split(""), at = nextPackAt();
  return `<div class="v3-box sx s5"><span class="fl"><i>${FIRE}</i>${t("sk_t")}</span><span class="cn">${digits.map((d, i) => `<i class="${i < digits.length - String(st.n).length ? "z" : ""}">${d}</i>`).join("")}</span>
    <b>${t("sk_days", st.n)}</b><span class="s-bo">${st.today ? t("sk_bonus", 5 - on || 5) : t("streak_todo")}</span>
    ${at != null ? `<span class="tk">${t("sk_next")}<b>${fmtNext(at)}</b></span>` : ""}</div>`;
}
/* écran plein écran */
let MDAY = null; // rencontres du jour : { d: "AAAA-MM-JJ", u: { collègue: heure } }, 3 au maximum
const MEET_MAX = 3, lxDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const meetLeft = () => Math.max(0, MEET_MAX - (MDAY && MDAY.d === lxDay() ? Object.keys(MDAY.u || {}).length : 0));
let MEET = null; // { el, tab, timer, stream, raf, busy, u, k }
function meetClose() {
  if (!MEET) return;
  meetStopCam(); clearTimeout(MEET.timer); clearInterval(MEET.tick); MEET.el.remove(); MEET = null; lockScroll(false);
}
function meetOpen(tab) {
  if (ACC && ACC.card && !meetOpenNow()) { if ($("#sheet") && !$("#sheet").hidden) closeSheet(); toast(t("err_meet-closed")); return; }
  if (!ACC || !ACC.card) { if ($("#sheet") && !$("#sheet").hidden) closeSheet(); toast(t("meet_nocard")); return; }
  meetShell();
  meetTab(tab || "qr");
}
function meetShell() {
  if ($("#sheet") && !$("#sheet").hidden) closeSheet();
  if (!MEET) {
    const el = document.createElement("div"); el.className = "meet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    $("#app").appendChild(el); MEET = { el }; lockScroll(true);
    el.addEventListener("click", meetClick);
  }
}
function meetFrame(body, tabs) {
  if (MEET.tab !== "scan" || !tabs) MEET.el.classList.remove("full");
  MEET.el.innerHTML = `<div class="mt-h"><button class="mt-x" data-mt="close" aria-label="×">${ic("x")}</button><h2>${MEET.tab === "place" ? t(MEET.ev ? "evq_t" : "pl_t") : t("meet_t")}</h2></div>
    ${tabs ? `<div class="mt-tabs" role="tablist"><button role="tab" data-mt="qr" aria-selected="${MEET.tab === "qr"}">${t("meet_myqr")}</button><button role="tab" data-mt="scan" aria-selected="${MEET.tab === "scan"}">${t("meet_scan")}</button></div>` : ""}
    <div class="mt-bd">${body}</div>`;
}
/* compteur des rencontres du jour (0/3 … 3/3) ; à 2/3, avertissement « dernière rencontre » */
function meetGauge(cls) {
  const left = meetLeft(), used = MEET_MAX - left;
  return `<div class="mg ${cls || ""}${left === 1 ? " last" : ""}"><div class="mg-h"><span>${t("mg_t")}</span><b>${used}<small>/${MEET_MAX}</small></b></div>
    <div class="mg-bar">${Array.from({ length: MEET_MAX }, (_, i) => `<i class="${i < used ? "on" : ""}"></i>`).join("")}</div>
    ${left === 1 ? `<div class="mg-warn">${ic("bell")}${t("mg_last")}</div>` : left === MEET_MAX ? `<small class="mg-s">${t("mg_full", MEET_MAX)}</small>` : `<small class="mg-s">${t("mg_left", left)}</small>`}</div>`;
}
const untilMidnight = () => { const [h, mi] = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number), r = Math.max(1, 1440 - h * 60 - mi); return `${Math.floor(r / 60)} h ${String(r % 60).padStart(2, "0")}`; };
const MOON = `<svg class="mg-moon" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#000"/><path d="M62 22a30 30 0 1 0 16 46A24 24 0 1 1 62 22z" fill="#FCD900"/><circle cx="30" cy="30" r="2.4" fill="#fff"/><circle cx="74" cy="80" r="1.8" fill="#fff"/><circle cx="22" cy="66" r="1.6" fill="#fff"/></svg>`;
function meetTab(tab) {
  meetStopCam(); clearTimeout(MEET.timer); clearInterval(MEET.tick); MEET.el.classList.remove("full");
  MEET.tab = tab; MEET.placeOnly = tab === "lieu";
  if ((tab === "qr" || tab === "scan") && meetLeft() === 0) {
    meetFrame(`<div class="mg-done">${MOON}<div class="mg-tk"><b class="mg-big">${t("mg_tomorrow")}</b><hr><small>${t("mg_next")}</small><span class="mg-cd" id="mg-cd">${untilMidnight()}</span></div>
      <p>${t("mg_done", MEET_MAX)}</p><button class="bbtn w" data-mt="lieu">${ic("pin")}${t("mg_place")}</button></div>`, true);
    MEET.tick = setInterval(() => { const x = $("#mg-cd"); if (x) x.textContent = untilMidnight(); if (meetLeft() > 0) meetTab(MEET.tab); }, 30000);
    return;
  }
  if (tab === "lieu") {
    meetFrame("", false);
    MEET.el.classList.add("full");
    MEET.el.insertAdjacentHTML("afterbegin", `<div class="cam" id="mt-cam"><video playsinline muted></video><div class="vf"><i></i><i></i><i></i><i></i></div><div class="ln"></div></div>`);
    MEET.el.querySelector(".mt-bd").innerHTML = `<div class="sheetD"><span class="grab"></span><p class="mt-tip" id="mt-tip">${t("mg_place_tip")}</p></div>`;
    meetCam();
    return;
  }
  if (tab === "qr") {
    meetFrame(`<div class="mt-qr"><div class="mt-qrc" id="mt-qrc"><i class="mt-spin"></i></div><div class="ring" id="mt-ring" style="--f:1"><span>15</span></div>${meetGauge()}<p>${t("meet_qr_hint")}</p></div>${meetWkHint()}`, true);
    meetQR();
  } else {
    meetFrame("", true);
    MEET.el.classList.add("full");
    MEET.el.insertAdjacentHTML("afterbegin", `<div class="cam" id="mt-cam"><video playsinline muted></video><div class="vf"><i></i><i></i><i></i><i></i></div><div class="ln"></div></div>`);
    const c = WEEK && !WEEK.done && BYK[WEEK.k];
    MEET.el.querySelector(".mt-bd").innerHTML = `<div class="sheetD"><span class="grab"></span>${meetGauge("in-sh")}${c ? `<div class="sD"><span class="ph">${face(c)}</span><div><small>${t("wk_t")} · ${wkLeft() ? "J-" + wkLeft() : t("wk_last")}</small><b>${esc(c.n)}</b><span>${esc(loc((SECS[c.sec] || {}).name))}</span></div><em>+100<small>${t("sk_pack_each")}</small></em></div>` : ""}
      <p class="mt-tip" id="mt-tip">${c ? t("meet_scan_wk", firstN(c.n)) : t("meet_scan_hint")}</p></div>`;
    hydratePhotos(MEET.el);
    meetCam();
  }
}
const meetWkHint = () => { const c = WEEK && !WEEK.done && BYK[WEEK.k]; return c ? `<p class="mt-wk">${t("meet_wk_hint", firstN(c.n))}</p>` : ""; };
function meetQR() {
  const m = MEET; if (!m || m.tab !== "qr") return;
  Promise.all([silent("meetQR"), loadLib("vendor/qrcode.js", "qrcode")]).then(([r]) => {
    if (MEET !== m || m.tab !== "qr") return;
    const q = qrcode(0, "M"); q.addData(location.origin + location.pathname + "?m=" + r.t); q.make();
    const box = $("#mt-qrc"); if (box) box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    const end = Date.now() + Math.max(1000, r.exp - r.now);
    clearInterval(m.tick);
    m.tick = setInterval(() => { const left = Math.max(0, end - Date.now()), ring = $("#mt-ring"); if (ring) { ring.style.setProperty("--f", (left / 15000).toFixed(3)); ring.firstChild.textContent = Math.ceil(left / 1000); } }, 200);
    m.timer = setTimeout(meetQR, end - Date.now());
  }).catch(e => { const box = $("#mt-qrc"); if (box) box.innerHTML = `<p class="mt-err">${errMsg(e)}</p>`; m.timer = setTimeout(meetQR, 5000); });
}
const LIBS = {};
function loadLib(src, glob) {
  if (window[glob]) return Promise.resolve();
  return LIBS[src] || (LIBS[src] = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { delete LIBS[src]; ko(new Error("lib")); }; document.head.appendChild(s); }));
}
async function meetCam() {
  const m = MEET, tip = () => $("#mt-tip");
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("nocam");
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    if (MEET !== m || m.tab !== "scan") { stream.getTracks().forEach(x => x.stop()); return; }
    m.stream = stream;
    const v = $("#mt-cam video"); v.srcObject = stream; await v.play().catch(() => {});
    let det = null;
    try { if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")) det = new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) {}
    if (!det) await loadLib("vendor/jsQR.js", "jsQR");
    const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
    const loop = async () => {
      if (MEET !== m || !m.stream) return;
      if (v.readyState >= 2 && !m.busy) {
        let txt = null;
        try {
          if (det) { const r = await det.detect(v); txt = r[0] && r[0].rawValue; }
          else { const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h); const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" }); txt = r && r.data; }
        } catch (e) {}
        const tok = meetToken(txt), ptok = placeToken(txt);
        if (tok && m.placeOnly) { if (tip()) tip().textContent = t("err_meet-limit"); }
        else if (tok) { meetDo(tok); return; }
        if (ptok) { placeDo(ptok); return; }
        if (txt && tip()) tip().textContent = t("meet_badqr");
      }
      m.raf = setTimeout(loop, 160);
    };
    loop();
  } catch (e) {
    const c = $("#mt-cam"); if (c) c.classList.add("off");
    if (tip()) tip().innerHTML = t("meet_nocam");
  }
}
function meetStopCam() { if (!MEET) return; clearTimeout(MEET.raf); if (MEET.stream) { MEET.stream.getTracks().forEach(x => x.stop()); MEET.stream = null; } }
function meetToken(txt) {
  if (!txt) return null; let s = String(txt).trim();
  try { if (/^https?:/i.test(s)) s = new URL(s).searchParams.get("m") || ""; } catch (e) { return null; }
  return /^[\w-]{10,40}\.\d{6,12}\.[\w-]{22}$/.test(s) ? s : null;
}
/* ───── lieux : QR collé sur place, vérifié avec la position du téléphone ───── */
const placeToken = txt => { if (!txt) return null; let s = String(txt).trim(); try { if (/^https?:/i.test(s)) s = new URL(s).searchParams.get("p") || ""; } catch (e) { return null; } return /^[\w-]{1,60}\.[\w-]{22}$/.test(s) ? s : null; };
const getPos = () => new Promise((ok, ko) => {
  if (!navigator.geolocation) return ko(new Error("place-nogps"));
  navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => ko(new Error(e && e.code === 1 ? "place-denied" : "place-nopos")), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
});
const fmtDist = m => (m >= 1000 ? (Math.round(m / 100) / 10).toLocaleString(LANG) + " km" : Math.round(m) + " m");
async function placeDo(tok) {
  meetShell(); const m = MEET; m.busy = true; meetStopCam(); clearTimeout(m.timer); clearInterval(m.tick); m.tab = "place"; m.ptok = tok;
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
  const c0 = BYK[tok.split(".")[0]], gps = !c0 || !!(c0.geo && c0.geo.lat != null); m.ev = !!(c0 && c0.ev);
  meetFrame(`<div class="mt-res"><div class="mt-pass">${ic("pin")}</div><h3>${t("pl_check")}</h3>${c0 ? `<p>${esc(c0.n)}</p>` : ""}<i class="mt-spin"></i></div>`, false);
  try {
    const p = gps ? await getPos() : {}; if (MEET !== m) return;
    const r = await call("claimPlace", { t: tok, lat: p.latitude, lng: p.longitude, acc: p.accuracy });
    if (MEET !== m) return;
    const c = BYK[r.k]; m.k = r.k;
    meetFrame(`<div class="mt-res"><b class="mt-kick">${t("pl_ok")}</b>${c ? `<div class="mt-card">${cardHTML(c)}</div>` : ""}<h3>${t("pl_new", esc(c ? c.n : ""))}</h3>
      <button class="bbtn" data-mt="flip">${t("pl_see")}</button><button class="bbtn w" data-mt="close">${t("meet_close")}</button></div>`, false);
    hydratePhotos(MEET.el);
    const el = MEET.el.querySelector(".mt-card"); if (el) { const [x, y] = center(el); sparks(x, y, ["#FCD900", "#000", "#fff"], 36, 160); }
    if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 2600); // laisser voir le résultat d'abord
  } catch (e) {
    if (MEET !== m) return;
    const code = String((e && e.message) || "").replace(/[^\w-]/g, ""), dt = (e && e.details) || {};
    const msg = code === "place-far" ? t("pl_far", fmtDist(dt.d || 0), fmtDist(dt.rad || 50)) : code === "place-acc" ? t("pl_acc", dt.acc || "?") : errMsg(e);
    const got = code === "place-got", c = got && BYK[dt.k]; if (c) m.k = dt.k;
    const again = !got && !["bad-qr", "place-off", "place-nogeo", "place-nogps"].includes(code);
    meetFrame(`<div class="mt-res">${c ? `<div class="mt-card">${cardHTML(c)}</div>` : `<div class="mt-pass">${ic(got ? "check" : "pin")}</div>`}<p class="mt-err">${msg}</p>
      ${again ? `<button class="bbtn" data-mt="plretry">${t("meet_retry")}</button>` : ""}${c ? `<button class="bbtn" data-mt="flip">${t("pl_see")}</button>` : ""}<button class="bbtn w" data-mt="close">${t("meet_close")}</button></div>`, false);
    if (c) hydratePhotos(MEET.el);
  }
}
async function meetDo(tok) {
  if (!MEET) meetOpen("scan");
  const m = MEET; m.busy = true; meetStopCam();
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
  meetFrame(`<div class="mt-wait"><i class="mt-spin"></i></div>`, false);
  try {
    const r = await call("meet", { t: tok });
    if (MEET !== m) return;
    meetDone({ u: r.u, k: r.k, first: r.first, at0: r.at0, nw: r.nw, wk: r.wk, wkf: r.wkf, me: true });
    if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 2600); // laisser voir le résultat d'abord
  } catch (e) {
    if (MEET !== m) return;
    meetFrame(`<div class="mt-res"><p class="mt-err">${errMsg(e)}</p><button class="bbtn" data-mt="scan">${t("meet_retry")}</button></div>`, false);
  } finally { m.busy = false; }
}
/* écran de réussite (sur les deux téléphones) */
function meetDone(o) {
  if (window.EGG) window.EGG.meet(); // secret « oiseau de nuit » entre 23 h et 1 h
  if (!MEET) meetOpen("qr");
  meetStopCam(); clearTimeout(MEET.timer); clearInterval(MEET.tick);
  MEET.last = o;
  if (!o.first && BYK[o.k]) return meetDup(o);
  const c = BYK[o.k], nm = firstN((PLAYERS[o.u] || {}).p || (c && c.n));
  MEET.u = o.u; MEET.k = o.k; MEET.tab = "done";
  const title = !o.first ? t("meet_already") : o.nw ? t("meet_unlocked", firstN(c ? c.n : nm)) : t("meet_xp_only");
  const canSign = c && !SIGS[o.k];
  meetFrame(`<div class="mt-res">
      <b class="mt-kick">${o.me ? t("meet_ok") : t("meet_scanned", nm)}</b>
      ${c ? `<div class="mt-card">${cardHTML(c)}</div>` : ""}
      <h3>${title}</h3>${o.first ? `<span class="v3-pill">+50 XP</span>` : ""}
      ${o.wk ? `<div class="wkok">${t("meet_wk_ok")}</div>` : o.wkf ? `<div class="wkok">${t("meet_wkf", firstN((PLAYERS[o.u] || {}).p || (BYK[o.k] || {}).n))}</div>` : ""}
      ${canSign ? `<button class="bbtn" data-mt="ask">${t("sig_ask")}</button>` : ""}
      <button class="bbtn w" data-mt="close">${t("meet_close")}</button></div>`, false);
  if (o.first) setTimeout(() => { const el = MEET && MEET.el.querySelector(".mt-card"); if (el) { const [x, y] = center(el); sparks(x, y, ["#000", "#fff", "#FCD900"], 40, 180); } }, 250);
}
function meetDup(o) { // déjà rencontrés : les deux cartes, un rond coché, le récapitulatif
  const c = BYK[o.k], mine = ACC && ACC.card && BYK[ACC.card], signed = !!SIGS[o.k];
  MEET.u = o.u; MEET.k = o.k; MEET.tab = "done"; MEET.at0 = o.at0;
  meetFrame(`<div class="mt-res mt-dup">
      <div class="ovl2">${mine ? `<span class="cc">${cardHTML(mine)}</span>` : ""}<span class="okb">${ic("check")}</span><span class="cc">${cardHTML(c)}</span></div>
      <b class="mt-kick">${t("meet_dup_t")}</b>
      <div class="recap"><span>${ic("clock")}<b>${o.at0 ? fmtDate(o.at0) : "—"}</b><small>${t("meet_dup_date")}</small></span><span>${ic("check")}<b>+50 XP</b><small>${t("meet_dup_xp")}</small></span><span>${ic("pen")}<b>${signed ? t("sig_yes") : t("sig_no")}</b><small>${t("meet_dup_sig")}</small></span></div>
      ${o.wk ? `<div class="wkok">${t("meet_wk_ok")}</div>` : o.wkf ? `<div class="wkok">${t("meet_wkf", firstN((PLAYERS[o.u] || {}).p || (BYK[o.k] || {}).n))}</div>` : ""}
      ${signed ? "" : `<button class="bbtn" data-mt="ask">${t("sig_ask")}</button>`}
      <button class="bbtn w" data-mt="close">${t("meet_close")}</button></div>`, false);
}
/* dédicace : le collègue signe SA carte sur MON téléphone */
function sigPass() {
  const c = BYK[MEET.k], nm = firstN((PLAYERS[MEET.u] || {}).p || c.n);
  silent("sign", { u: MEET.u, ask: true }).catch(() => {});
  meetFrame(`<div class="mt-res"><div class="mt-pass">${ic("pen")}</div><h3>${t("sig_pass", nm)}</h3><p>${t("sig_pass_sub")}</p>
    <button class="bbtn" data-mt="pad">${t("sig_holder", nm)}</button><button class="bbtn w" data-mt="back">${t("meet_back")}</button></div>`, false);
}
function sigPad() {
  const c = BYK[MEET.k], me = firstN((ACC && ACC.pseudo) || "");
  meetFrame(`<div class="mt-sig"><h3>${t("sig_sign")}</h3><div class="padwrap"><div class="mt-card">${cardHTML(c)}</div><i class="sig-veil"></i><canvas id="sig-cv"></canvas></div>
    <input class="note" id="sig-m" maxlength="80" placeholder="${esc(t("sig_note", me))}">
    <div class="mt-2"><button class="bbtn w" data-mt="undo" disabled>${ic("undo")}${t("sig_undo")}</button><button class="bbtn w" data-mt="clear" disabled>${t("sig_clear")}</button></div>
    <button class="bbtn" data-mt="valid" disabled>${t("sig_valid")}</button></div>`, false);
  const cv = $("#sig-cv"), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#FCD900"; g.lineWidth = Math.max(3, r.width / 70);
  const P = { on: false, box: null, w: r.width, h: r.height, st: [] }; MEET.pad = P;
  const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const grow = ([x, y]) => { const B = P.box || [x, y, x, y]; P.box = [Math.min(B[0], x), Math.min(B[1], y), Math.max(B[2], x), Math.max(B[3], y)]; };
  const btns = () => { const n = P.st.length; ["undo", "clear", "valid"].forEach(a => { const b = MEET.el.querySelector(`[data-mt="${a}"]`); if (b) b.disabled = !n; }); };
  const line = s => { g.beginPath(); g.moveTo(...s[0]); g.lineTo(s[0][0] + .1, s[0][1]); s.forEach(p => g.lineTo(...p)); g.stroke(); };
  P.redraw = () => { g.clearRect(0, 0, P.w, P.h); P.box = null; P.st.forEach(s => { line(s); s.forEach(grow); }); btns(); };
  cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); P.on = true; const p = pt(e); P.st.push([p]); line([p]); grow(p); btns(); });
  cv.addEventListener("pointermove", e => { if (!P.on) return; const p = pt(e), s = P.st[P.st.length - 1]; g.beginPath(); g.moveTo(...s[s.length - 1]); g.lineTo(...p); g.stroke(); s.push(p); grow(p); });
  ["pointerup", "pointercancel"].forEach(ev => cv.addEventListener(ev, () => { P.on = false; }));
}
function sigPNG() { // recadre sur le tracé (encre noire, fond transparent)
  const cv = $("#sig-cv"), P = MEET.pad; if (!P || !P.box) return null;
  const k = cv.width / P.w, pad = 8;
  const x0 = Math.max(0, (P.box[0] - pad) * k), y0 = Math.max(0, (P.box[1] - pad) * k), x1 = Math.min(cv.width, (P.box[2] + pad) * k), y1 = Math.min(cv.height, (P.box[3] + pad) * k);
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), s = Math.min(1, 600 / w);
  const o = document.createElement("canvas"); o.width = Math.round(w * s); o.height = Math.round(h * s);
  o.getContext("2d").drawImage(cv, x0, y0, w, h, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
async function sigSend() {
  const s = sigPNG(); if (!s) return;
  const m = ($("#sig-m") || {}).value || "", u = MEET.u, k = MEET.k;
  try {
    await call("sign", { u, s, m });
    SIGS = { ...SIGS, [k]: { s, m, at: Date.now(), by: u } };
    meetFrame(`<div class="mt-res"><b class="mt-kick">${t("sig_done")}</b><div class="mt-card sigd">${withSig(cardHTML(BYK[k]), BYK[k])}</div>
      <button class="bbtn" data-mt="flip">${t("sig_flip")}</button><button class="bbtn w" data-mt="close">${t("meet_close")}</button></div>`, false);
    const el = MEET.el.querySelector(".mt-card"); if (el) { const [x, y] = center(el); sparks(x, y, ["#FCD900", "#000", "#fff"], 36, 160); }
  } catch (e) { toast(errMsg(e)); }
}
function meetClick(e) {
  const b = e.target.closest("[data-mt]"); if (!b || !MEET) return;
  const a = b.dataset.mt;
  if (a === "close") meetClose();
  else if (a === "qr" || a === "scan" || a === "lieu") meetTab(a);
  else if (a === "ask") sigPass();
  else if (a === "back") meetDone(MEET.last || { u: MEET.u, k: MEET.k, first: false, me: true });
  else if (a === "pad") sigPad();
  else if (a === "clear" || a === "undo") { const P = MEET.pad; if (P) { a === "undo" ? P.st.pop() : (P.st.length = 0); P.redraw(); } }
  else if (a === "valid") { b.disabled = true; sigSend().finally(() => { if (document.contains(b)) b.disabled = false; }); }
  else if (a === "plretry") placeDo(MEET.ptok);
  else if (a === "flip") { const k = MEET.k; meetClose(); go("album"); setTimeout(() => { const el = document.querySelector(`#view [data-k="${CSS.escape(k)}"]`); if (el) el.click(); }, 400); }
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-meet]"); if (b && !b.disabled) { e.preventDefault(); e.stopPropagation(); meetOpen(b.dataset.meet); } }, true);
/* réaction sur l'autre téléphone */
function onMeetEvt(v) {
  if (!v || !v.at || v.at <= Math.max(SINCE - 5000, MEVT_AT)) return;
  MEVT_AT = v.at;
  const nm = firstN((PLAYERS[v.u] || {}).p || (BYK[v.k] || {}).n || "");
  if (v.type === "meet") { if (navigator.vibrate) try { navigator.vibrate([30, 60, 30]); } catch (e) {} meetDone({ u: v.u, k: v.k, first: v.first, at0: v.at0, nw: v.nw, wk: v.wk, wkf: v.wkf, me: false }); }
  else if (v.type === "ask") toast(t("sig_asked", nm));
  else if (v.type === "sig") { if (MEET && MEET.tab === "done") meetClose(); toast(t("sig_toast", nm)); }
}
/* ═════════ ACCUEIL : tableau de bord ═════════ */
function myRank() {
  const L = Object.entries(PLAYERS).filter(([, p]) => p && p.p && p.own).sort((a, b) => (b[1].own || 0) - (a[1].own || 0) || (b[1].lg || 0) - (a[1].lg || 0));
  const i = L.findIndex(([u]) => u === UID); return i < 0 ? null : i + 1;
}
/* V4 : top 3 des classements sur l'accueil (podium à onglets + ma place) */
let HRK = (() => { try { return localStorage.getItem("acl_hrk") || "xp"; } catch (e) { return "xp"; } })();
function rkTop(kind) { // [{ id, name, v }] trié, et l'index de « moi »
  if (kind === "svc") { const B = cupBoard(), mine = (PLAYERS[UID] || {}).sec; return { L: B.map(x => ({ id: x.s, name: svcShort(x.s), ini: loc(SECS[x.s].name), v: "+" + num1(x.avg) + " " + t("cup_unit") })), me: B.findIndex(x => x.s === mine) }; }
  const tot = ALL.length || 1;
  const L = Object.entries(PLAYERS).filter(([, p]) => p && p.p).map(([u, p]) => ({ u, p, xp: kind === "xp" ? xpOf(u) : 0 }));
  const f = { xp: [x => x.xp > 0, (a, b) => b.xp - a.xp || (b.p.own || 0) - (a.p.own || 0), x => `${String(x.xp).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")} XP`],
    col: [x => x.p.own, (a, b) => (b.p.own || 0) - (a.p.own || 0) || (b.p.lg || 0) - (a.p.lg || 0), x => `${Math.round((x.p.own || 0) / tot * 100)} %`],
    quiz: [x => x.p.qn, (a, b) => (b.p.qp || 0) - (a.p.qp || 0) || ((b.p.qp || 0) / (b.p.qn || 1)) - ((a.p.qp || 0) / (a.p.qn || 1)), x => `${x.p.qp || 0} pt${(x.p.qp || 0) > 1 ? "s" : ""}`] }[kind];
  const S = L.filter(f[0]).sort(f[1]);
  return { L: S.map(x => ({ id: x.u, name: x.p.p, ini: ini(x.p.p), pl: x.p, v: f[2](x) })), me: S.findIndex(x => x.u === UID) };
}
function topHTML() {
  const { L, me } = rkTop(HRK), top = L.slice(0, 3), svc = HRK === "svc";
  const T = top.map((x, i) => ({ ...x, me: i === me }));
  return `<div class="v3-box htop" id="htop"><div class="v3-row"><b class="v3-h">${t("top_t")}</b><button class="link htop-all" data-rkgo="${HRK}" data-go="rank">${t("top_all")} ›</button></div>
    <div class="hk-tabs" role="tablist">${[["xp", t("rk_xp")], ["col", t("rk_col")], ["quiz", t("rk_quiz")], ["svc", t("rk_svc")]].map(([id, l]) => `<button role="tab" data-hrk="${id}" aria-selected="${HRK === id}">${l}</button>`).join("")}</div>
    ${top.length ? `<div class="hk-pod">${[1, 0, 2].map(i => { const x = T[i]; if (!x) return `<div></div>`; const c = !svc && x.pl.ck && BYK[x.pl.ck];
      return `<div class="hk-c p${i + 1}${x.me ? " me" : ""}"><div class="hk-cd"><span class="hk-rk">${i + 1}</span>${c && c.ph ? photo(c) : `<span class="hk-ini">${svc ? ic("people") : esc(ini(c ? c.n : x.name))}</span>`}<div class="hk-bd"><b>${svc ? esc(x.name) : firstName(x.pl)}</b><small>${esc(x.v)}</small></div></div></div>`; }).join("")}</div>` : `<p class="hint">${t("rk_empty")}</p>`}
    <p class="htop-me">${me >= 0 ? t("top_me", me + 1, esc(L[me].v)) : svc && !(PLAYERS[UID] || {}).sec ? t("cup_none") : t("top_me_none")}</p></div>`;
}
function renderHome() {
  const pk = packInfo(), n = (pk.stock || 0) + (pk.bonus || 0), owned = ownedN(), tot = ALL.length || 1, pct = Math.round(owned / tot * 100);
  const qn = quizPending().length, tn = trPending().length, nd = nextCreditDay(), rk = myRank();
  const achN = ACH_DEFS.filter(a => ACHS[a.id]).length;
  const nextTxt = nextPackTxt();
  const mine = ACC && ACC.card && BYK[ACC.card] && myC()[ACC.card] ? BYK[ACC.card] : null;
  const xp = myXP(), L = lvlOf(xp), st = streakInfo(), Q = questsToday(), qd = Q.filter(q => q.done).length;
  const on = st.n ? ((st.n - 1) % 5) + 1 : 0;
  const hrow = (go, icn, title, sub, badge) => `<button class="hrow" data-go="${go}"><span class="hic">${ic(icn)}</span><span class="ht"><b>${title}</b><small>${sub}</small></span>${badge ? `<em class="hn">${badge}</em>` : ""}${ic("chev", "hch")}</button>`;
  $("#view").innerHTML = `<div class="home">
    <div class="hi"><h1>${t("hello2", esc((ACC && ACC.pseudo) || ""))}</h1><small>${new Intl.DateTimeFormat(LANG, { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</small>${hdArt("home")}</div>
    ${ACC && ACC.card && CARDS[ACC.card] && (myFacts() < 3 || !hasQuiz(ACC.card)) ? `<div class="hcard hlist hprof">${hrow("account", "user", t("me_title"), myFacts() < 3 ? t("me_todo", myFacts()) : t("me_todo_quiz"), "!")}</div>` : ""}
    ${goldHTML()}${eventsHTML()}${annivHTML()}
    <div class="v3-box v3-lvl"><span class="v3-gem"><b>${L.l}</b></span><div style="flex:1;min-width:0"><div class="v3-row"><b class="n">${t("lvl_n", L.l, t("lvl_name_" + Math.min(L.l, 8)))}</b><small>${xp} / ${L.hi} XP</small></div><div class="v3-xp"><i style="width:${L.pct}%"></i></div></div></div>
    <button class="v3-open v3-btn" data-go="packs"${n ? "" : " disabled"}>${n ? t("open_my_packs", n) : t("no_pack_today")}<small>${nextTxt}</small></button>
    <button class="hfill${mine ? " has-me" : ""}" data-go="album"><span class="hlvl sc">${scrib(pct, "#FCD900")}</span>
      <span class="lbl">${t("my_album")}</span><span class="hbig">${pct} %</span><span class="hof">${t("home_cards_of", owned, ALL.length)}</span>
      <span class="hnx">${owned >= ALL.length && ALL.length ? t("home_complete") : t("home_left", ALL.length - owned)}</span>
      ${mine ? `<span class="hme" data-mycard role="button" aria-label="${esc(mine.n)}">${cardHTML(mine)}</span>` : ""}</button>
    <div class="duo2 gB">${streakBox(st, on)}<div class="v3-box qbox"><div class="v3-row"><b class="v3-h">${t("quests_t")}</b><span class="v3-pill">${qd} / 3</span></div>
      ${Q.map(q => `<button class="v3-quest${q.done ? " done" : ""}" data-go="${q.go}"><span class="ck">${q.done ? ic("check") : ""}</span><span class="qt"><b>${t("quest_" + q.k)}</b><span class="rw">${q.rw}</span></span></button>`).join("")}</div></div>
    ${(w => w ? `<div class="duo3">${w}${dqTile()}</div>` : dqTile())(wkTile())}
    ${topHTML()}
  </div>`;
  loadDQ(); loadWeek();
  const h = $(".home .hi h1"); if (h) { let fs = 40; while (h.scrollWidth > h.clientWidth + 1 && fs > 24) h.style.fontSize = --fs + "px"; }
}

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
function legendary(c, kicker, title, extra) {
  return new Promise(resolve => {
    const w = document.createElement("div");
    w.className = "wo"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", RL(c.r));
    w.innerHTML = `<div class="wo-rays"></div><div class="wo-flash"></div><div class="wo-ring"></div>
      <div class="wo-kicker">${kicker || esc(loc((SECS[c.sec] || {}).name))}</div><div class="wo-card">${cardHTML(c)}</div>${extra || ""}
      <div class="wo-title">★ ${title || RL(c.r)} ★</div><div class="wo-sub">${t("tap_continue")}</div>`;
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
    w.addEventListener("click", e => { if (e.target.closest("[data-phtg]")) return; if (Date.now() >= ready) close(); });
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
  const next = st >= CFG.cap ? t("reserve_full", CFG.cap) : nextPackTxt();
  return `<div class="vg-stock"><span class="vg-stock-n">${st}</span>
    <span><b>${t("packs_available", st)}</b>${bn ? ` · <b class="y">${t("bonus_packs", bn)}</b>` : ""}</span><span class="small">${next}</span></div>`;
}
function renderPacks() {
  HOLD = false;
  const v = $("#view"), pk = packInfo(), start = dateDay(CFG.start), n = (pk.stock || 0) + (pk.bonus || 0);
  if (start != null && dayNum() < start) {
    v.innerHTML = `<div class="vg-bar">${progHTML()}</div><div class="vg-pause"><span>${ic("clock")}</span><b>${t("soon_title")}</b><p>${t("soon_text", fmtDay(start))}</p></div>`; return;
  }
  if (!ALL.length) { v.innerHTML = `<div class="vg-pause"><span>${ic("box")}</span><b>${t("no_cards_title")}</b><p>${t("no_cards_text")}</p></div>`; return; }
  const nd = nextCreditDay(), next = pk.stock >= CFG.cap ? t("reserve_full", CFG.cap) : nextPackTxt();
  v.innerHTML = `${pageHead(n ? t("home_packs", n) : t("no_pack_today"))}${goldHTML()}
    <section class="stage pk3" id="vg-stage"><p class="pk-sub">${n ? t("pk_tap") : next}</p>
    <button class="pack3${n < 1 ? " none" : ""}" id="vg-pack" aria-label="${t("open_pack")}"${n < 1 ? " disabled" : ""}>${packSVG()}</button>
    <div class="pk-txt"><p>${n ? next : ""}</p></div>
    <p class="odds">${t("odds_line", packN())}</p></section>`;
  if (n >= 1) $("#vg-pack").addEventListener("click", openPack);
}
let opening = false;
async function openPack() {
  const pack = $("#vg-pack");
  if (!pack || opening) return;
  opening = true; HOLD = true; pack.disabled = true;
  pack.classList.remove("shake"); void pack.offsetWidth; pack.classList.add("shake");
  let res;
  try { [res] = await Promise.all([call("openPack"), new Promise(r => setTimeout(r, reduced() ? 0 : 500))]); }
  catch (e) { opening = false; HOLD = false; toast(errMsg(e)); renderPacks(); if (/need-quiz/.test(e.message || "")) openOb(); return; }
  const cards = [], isNew = [];
  res.cards.map(x => ({ c: BYK[x.id], nw: x.isNew })).filter(x => x.c).sort((a, b) => RO[b.c.r] - RO[a.c.r]).forEach(x => { cards.push(x.c); isNew.push(x.nw); });
  pack.classList.remove("shake"); pack.classList.add("open");
  const go2 = () => { opening = false; showCarousel(cards, isNew); renderChrome(); refreshProg(); };
  if (reduced()) { go2(); }
  else {
    setTimeout(() => pack.classList.add("exit"), 1150);
    setTimeout(() => sweep(cards.length), 1500);
    setTimeout(go2, 1950);
  }
  if (res.gold && window.EGG) window.EGG.gold(pack); // paquet doré (secret) : le paquet se dore pendant son ouverture
  if (res.streak) setTimeout(() => toast(t("streak_bonus")), 1800);
  if (res.ach && res.ach.length) ACHQ = ACHQ.concat(res.ach); // montré après la dernière carte (pas de spoil)
}
async function quickOpen() {
  const pk = packInfo();
  if (opening || (pk.stock || 0) + (pk.bonus || 0) < 1) { if (!opening) renderPacks(); return; }
  const st = $("#vg-stage"); if (!st) { renderPacks(); return; }
  opening = true; HOLD = true;
  st.classList.add("deal-out");
  let res;
  try { [res] = await Promise.all([call("openPack"), new Promise(r => setTimeout(r, reduced() ? 0 : 420))]); }
  catch (e) { opening = false; HOLD = false; st.classList.remove("deal-out"); toast(errMsg(e)); renderPacks(); if (/need-quiz/.test(e.message || "")) openOb(); return; }
  const cards = [], isNew = [];
  res.cards.map(x => ({ c: BYK[x.id], nw: x.isNew })).filter(x => x.c).sort((a, b) => RO[b.c.r] - RO[a.c.r]).forEach(x => { cards.push(x.c); isNew.push(x.nw); });
  st.classList.remove("deal-out"); opening = false;
  showCarousel(cards, isNew); renderChrome(); refreshProg();
  if (res.gold && window.EGG) window.EGG.gold(null);
  if (res.ach && res.ach.length) ACHQ = ACHQ.concat(res.ach);
}
/* hauts faits gagnés en ouvrant un paquet : gardés jusqu'à ce que la dernière carte soit vue */
let ACHQ = [];
const achFlush = (ms = 0) => { if (!ACHQ.length) return; clearTimeout(achFlush._t); achFlush._t = setTimeout(() => { const q = ACHQ; ACHQ = []; if (q.length) achToast(q); }, ms); };
/* haut fait débloqué : médaille dans une fenêtre */
function achToast(ids) {
  const defs = ids.map(id => ACH_DEFS.find(a => a.id === id)).filter(Boolean);
  if (!defs.length) return;
  const b = defs.reduce((s, a) => s + a.b, 0), lbl = defs.map(a => achLabel(a)).join(" · "), icn = defs[0].ic || "ach";
  document.querySelectorAll(".achx").forEach(x => x.remove());
  const d = document.createElement("div"), close = () => { d.classList.add("out"); setTimeout(() => d.remove(), 350); };
  d.className = "achx av3"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
  d.innerHTML = `<div class="ax-veil"></div><div class="ax-card"><span class="ax-stk">${ic(icn)}<em>${esc(lbl)}</em></span><small>${t("ax_unlock")}</small><b>${esc(lbl)}</b><p>${t("ax_added", b)}</p><div class="row ax-acts"><button class="cta" data-ax="x">OK</button><button class="ax-see" data-ax="ach">${t("ax_see")}</button></div></div>`;
  d.addEventListener("click", e => { const x = e.target.closest("[data-ax]"); if (!x) return; close(); if (x.dataset.ax === "ach") go("ach"); });
  ($("#app") || document.body).appendChild(d); // dans #app : mêmes styles de boutons que l'appli
}
if (new URLSearchParams(location.search).get("achdemo")) window.achDemo = (ids = ["pk10"]) => achToast(ids);
const againBtn = () => { const pk = packInfo(), n = (pk.stock || 0) + (pk.bonus || 0); return `<button class="cta" data-act="again">${n > 0 ? t("open_another", n) : t("back")}</button>`; };
const quizBtn = cards => { const n = cards.filter(c => hasQuiz(c.k) && !QS[c.k] && ACC.card !== c.k).length; return n ? `<button class="cta ghost" data-go="quiz">${t("quiz_unlocked", quizPending().length)}</button>` : ""; };
function showReveal(cards, isNew) {
  const st = $("#vg-stage");
  st.innerHTML = `<p class="hint">${t("flip_hint")}</p>
    <div class="reveal">${cards.map((c, i) => `<div class="slot${isNew[i] ? ` hint-${c.r === "M" ? "L" : c.r} is-new` : " dup"}" data-i="${i}" style="animation-delay:${i * .1}s" tabindex="0" role="button" aria-label="${t("flip_card", i + 1)}">
      <div class="card r-${c.r} fam-${c.fam}${c.look ? " lk-" + esc(c.look) : ""}" style="--tc:${esc(c.col)}"><div class="card-in"><div class="face front">${frontHTML(c)}</div><div class="face back cover-face">${coverHTML()}</div></div></div>
      <span class="badge ${isNew[i] ? "new" : "dup"}">${isNew[i] ? t("new") : t("double")}</span><span class="type-tag">${esc(loc((SECS[c.sec] || {}).name))}</span></div>`).join("")}</div>
    <div class="reveal-actions"><button class="cta ghost" id="vg-flipall">${t("flip_all")}</button>${quizBtn(cards)}${againBtn()}</div>`;
  const slots = [...st.querySelectorAll(".slot")];
  let busy = false;
  const flip = async s => {
    const c = cards[+s.dataset.i];
    if (s.classList.contains("shown")) { openModal(c.k, cards.map(x => x.k)); return; }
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
const XPR = { M: 100, L: 50, E: 20, R: 0, C: 0 }; // = XP réel d'une carte nouvelle (voir xpOf)
function sweep(n) { // écran de transition : autant de grandes cartes que dans le paquet passent devant l'écran, de bas en haut
  n = n || 3; const big = n > 3, w = document.createElement("div"); w.className = "sweep";
  w.innerHTML = Array.from({ length: n }, (_, i) => i).map(i => `<div class="sw-k" style="--i:${i};--x:${(i - (n - 1) / 2) * (big ? 18 : 26)}vw;--r:${(i - (n - 1) / 2) * (big ? 6 : 9)}deg"><div class="card"><div class="card-in"><div class="face cover-face">${coverHTML()}</div></div></div></div>`).join("");
  fxRoot().appendChild(w); setTimeout(() => w.remove(), 1500);
}
async function flyOut(pack, n) { // les cartes sortent du paquet et passent devant l'écran
  const b = pack.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.top + b.height * .25;
  for (let i = 0; i < n; i++) {
    const d = document.createElement("div"); d.className = "fly-k";
    d.innerHTML = `<div class="card"><div class="card-in"><div class="face cover-face">${coverHTML()}</div></div></div>`;
    const dx = (i - (n - 1) / 2) * 70 + (Math.random() - .5) * 30, rot = (i - (n - 1) / 2) * 14 + (Math.random() - .5) * 10;
    d.style.cssText = `left:${x0}px;top:${y0}px;--dx:${dx}px;--dy:${innerHeight * .5 - y0}px;--rt:${rot}deg;animation-delay:${i * .12}s`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1500 + i * 120);
  }
}
async function revealInline(slot, c, nw) { // Oldtimer en place ; Mythic : grande séquence ; les autres : petits éclats
  const mythic = c.r === "M" && nw, olt = c.r === "L" && nw;
  if ((mythic || olt) && !reduced()) { slot.classList.add("sus-" + c.r); await new Promise(r => setTimeout(r, 650)); slot.classList.remove("sus-" + c.r); }
  if (mythic) { await mythicReveal(c); slot.classList.add("shown"); }
  else {
    slot.classList.add("shown");
    if (olt && !reduced()) { slot.classList.add("ol"); slot.insertAdjacentHTML("beforeend", `<span class="olt">${RL("L").toUpperCase()} !</span>`); setTimeout(() => { const [x, y] = center(slot); sparks(x, y, ["#FCD900", "#fff", "#000"], 30, 170); }, 250); }
    else if (nw && (c.r === "E" || c.r === "R")) setTimeout(() => { const [x, y] = center(slot); sparks(x, y, ["#FCD900", "#E4EBFE", "#fff"], c.r === "E" ? 24 : 12, 110); }, 300);
  }
  if (nw && XPR[c.r]) setTimeout(() => xpFloat(slot.querySelector(".card"), `+${XPR[c.r]} XP`), 350);
}
function showRecap(cards, isNew) {
  HOLD = false; achFlush(900);
  const pk = packInfo(), n = (pk.stock || 0) + (pk.bonus || 0);
  $("#view").innerHTML = `${pageHead(t("recap_t"))}<section class="stage pk3" id="vg-stage"><p class="pk-sub">${t("recap_sub", cards.length)}</p>
    <div class="recap">${cards.map((c, i) => `<button class="rc" data-rk="${i}">${cardHTML(c)}<span class="badge ${isNew[i] ? "new" : "dup"}">${isNew[i] ? t("new") : t("double")}</span></button>`).join("")}</div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;margin-top:8px">${n > 0 ? `<button class="v3-next v3-btn" data-act="again">${t("open_another", n)}</button>` : ""}<button class="cta ghost" data-go="album">${t("see_album")}</button>${quizBtn(cards)}</div></section>`;
  hydratePhotos($("#view"));
  document.querySelectorAll("#view [data-rk]").forEach(b => b.addEventListener("click", () => openModal(cards[+b.dataset.rk].k, cards.map(x => x.k))));
}
function showCarousel(cards, isNew) {
  const st = $("#vg-stage"), h = $("#view .scr-h h1"); if (h) h.textContent = t("recap_t");
  document.querySelectorAll("#view > .v3-box.gold").forEach(x => x.remove());
  st.innerHTML = `<div class="car-dots" id="vg-dots">${cards.map(() => "<i></i>").join("")}</div>
    <div class="carousel" id="vg-car"><button class="car-arrow l" id="vg-carL" aria-label="‹">‹</button><button class="car-arrow r" id="vg-carR" aria-label="›">›</button><div class="car-track" id="vg-track">${cards.map((c, i) => `<div class="car-slot"><div class="slot${isNew[i] ? "" : " dup"}" data-i="${i}">
      <div class="card r-${c.r} fam-${c.fam}${c.look ? " lk-" + esc(c.look) : ""}" style="--tc:${esc(c.col)}"><div class="card-in"><div class="face front">${frontHTML(c)}</div><div class="face back cover-face">${coverHTML()}</div></div></div>
      <span class="badge ${isNew[i] ? "new" : "dup"}">${isNew[i] ? t("new") : t("double")}</span></div></div>`).join("")}</div></div>
    <button class="v3-next v3-btn" id="vg-carNext">${t("next_card2")}</button><button class="v3-skip" id="vg-skip">${t("reveal_all")}</button>`;
  hydratePhotos(st);
  const track = $("#vg-track"), slots = [...st.querySelectorAll(".car-slot .slot")], dots = [...st.querySelectorAll("#vg-dots i")];
  const seen = new Set(); let idx = -1, busy = false; const last = cards.length - 1;
  const btns = () => {
    if (!$("#vg-carL")) return; // écran quitté pendant la révélation
    $("#vg-carL").disabled = idx <= 0 || busy; $("#vg-carR").disabled = idx >= last || busy || !seen.has(idx);
    const nb = $("#vg-carNext"); nb.disabled = busy || !seen.has(idx);
    nb.textContent = idx === last ? ((p => (p.stock || 0) + (p.bonus || 0))(packInfo()) > 0 ? t("open_new_pack") : t("see_album")) : t("next_card2");
    dots.forEach((d, i) => { d.className = i === idx ? "on" : seen.has(i) ? "seen" : ""; });
    if (seen.has(last)) achFlush(1600);
  };
  const goI = async i => {
    if (busy || i < 0 || i > last || i === idx) return;
    idx = i; busy = true; btns();
    track.style.transform = `translateX(-${idx * 100}%)`;
    await new Promise(r => setTimeout(r, reduced() ? 0 : 500));
    if (!seen.has(idx)) { seen.add(idx); await revealInline(slots[idx], cards[idx], isNew[idx]); }
    busy = false; btns();
  };
  $("#vg-carL").addEventListener("click", e => { e.stopPropagation(); goI(idx - 1); });
  $("#vg-carR").addEventListener("click", e => { e.stopPropagation(); goI(idx + 1); });
  $("#vg-carNext").addEventListener("click", () => { if (busy) return; if (idx === last) { const p = packInfo(); if ((p.stock || 0) + (p.bonus || 0) > 0) renderPacks(); else go("album"); } else goI(idx + 1); });
  $("#vg-skip").addEventListener("click", () => showRecap(cards, isNew));
  const car = $("#vg-car");
  let x0 = null, dx = 0, moved = false;
  car.addEventListener("pointerdown", e => { if (busy || e.target.closest(".car-arrow")) return; x0 = e.clientX; dx = 0; moved = false; track.style.transition = "none"; });
  car.addEventListener("pointermove", e => { if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) > 6) moved = true; const d = (idx === 0 && dx > 0) || (idx === last && dx < 0) ? dx * .3 : dx; track.style.transform = `translateX(calc(-${idx * 100}% + ${d}px))`; });
  const endDrag = () => { if (x0 === null) return; x0 = null; track.style.transition = ""; const ni = idx + (dx < 0 ? 1 : -1); if (Math.abs(dx) > Math.min(70, car.clientWidth * .18) && ni >= 0 && ni <= last && (ni < idx || seen.has(idx))) { goI(ni); return; } track.style.transform = `translateX(-${idx * 100}%)`; };
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => car.addEventListener(ev, endDrag));
  car.addEventListener("click", e => { if (moved) { moved = false; return; } const s = e.target.closest(".slot.shown"); if (s && !busy) { if (+s.dataset.i === idx && idx < last) goI(idx + 1); else openModal(cards[+s.dataset.i].k, cards.map(x => x.k)); } });
  btns(); setTimeout(() => goI(0), reduced() ? 0 : 200);
}

/* ═════════ ALBUM (livre à pages qui tournent, repris de Happy Monday) ═════════ */
const secAZ = () => SECLIST.slice().sort((a, b) => String(loc(a.name) || a.id).localeCompare(String(loc(b.name) || b.id), LANG, { sensitivity: "base", numeric: true })); // sections triées A→Z (menus de choix de l'admin)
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
  // Couverture « 8 bis » : mur de cartes incliné, la carte du joueur au centre, logo ACL + Sticker Album
  const meC = ACC && ACC.card && BYK[ACC.card];
  const hero = meC || ALL.filter(c => myC()[c.k]).sort((a, b) => RO[a.r] - RO[b.r])[0] || ALL[0];
  const wall = ALL.length ? Array.from({ length: 63 }, (_, i) => ALL[(i * 7) % ALL.length]) : [];
  COVER = `<div class="cv8"><div class="cv-bg cv8-wall">${wall.map(c => `<div class="cv8-k">${cardHTML(c)}</div>`).join("")}</div><div class="cv8-vig"></div>
    ${hero ? `<div class="cv8-me">${cardHTML(hero)}</div>` : ""}<div class="cv8-t"><img class="acl-logo" src="logo.png" alt="ACL"><small>d'Kollek'</small></div></div>`;
  return COVER;
}
const spreadStart = i => single() ? i : i - (i % 2);
function pageHTML(p, i, side) {
  const cls = `page ${side}`, foot = label => `<div class="pg-num"><span>${esc(label)}</span><b>${i + 1}</b></div>`;
  if (!p) return `<div class="${cls} blank-pg"></div>`;
  if (p.kind === "cover") return `<div class="${cls} cover-pg">${coverInner()}</div>`;
  if (p.kind === "toc") return `<div class="${cls} toc"><h3>${t("toc")}</h3><p>${t("toc_hint")}</p>
    ${visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<button class="toc-row" data-pg="${s.page}" style="--sc:${esc(s.col)}"><span class="i">${ic(famIc(s.fam))}</span><span><b>${esc(loc(s.name))}</b><small>${esc(loc(s.sub))} · p. ${s.page + 1}</small></span><span class="pr">${got === s.items.length ? ic("check", "tc-ok") : ""}${got} / ${s.items.length}<i><u style="width:${got / s.items.length * 100}%"></u></i></span></button>`; }).join("")}${foot(t("toc"))}</div>`;
  if (p.kind === "blank") return `<div class="${cls} blank-pg">${foot("")}</div>`;
  const s = p.s, C = myC();
  const full = s.items.every(c => C[c.k]);
  const head = `<div class="sec-head"><small>${p.first ? t("section") : t("section_more")}</small><h2>${esc(loc(s.name))}</h2><p>${esc(loc(s.sub))}</p>${full ? secSeal() : ""}</div>`;
  const slots = p.items.map(c => C[c.k] && (PASTED.has(c.k) || !hideNew)
    ? `<button class="stk${PASTED.has(c.k) ? "" : " new"}" data-k="${esc(c.k)}" aria-label="${t("sticker")} ${c.no} : ${esc(c.n)}">${ownCard(c)}${qBadge(c)}${cntBadge(c.k, C)}</button>`
    : `<div class="stk-empty" style="--rc:var(--r${c.r})"><span class="wm">${ic(c.fam === "e" ? "user" : famIc(c.fam))}</span><span class="no">N° ${String(c.no).padStart(3, "0")}</span><span class="nm2">${name2(c)}</span><span class="rt">${RL(c.r)}</span></div>`).join("");
  const fill = Array.from({ length: per() - p.items.length }, () => `<div class="stk-blank"></div>`).join("");
  return `<div class="${cls}${full ? " sec-full" : ""}" style="--sc:${esc(s.col)}">${head}<div class="stk-grid">${slots}${fill}</div>${foot(loc(s.name))}${full ? secStars() : ""}</div>`;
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
let AMODE = (() => { try { return localStorage.getItem("acl_amode") || "book"; } catch (e) { return "book"; } })(), AQ = "", AF = "all";
const modeSwitch = () => `<div class="amode" role="tablist"><button role="tab" data-amode="book" aria-selected="${AMODE === "book"}">${ic("album")}${t("mode_book")}</button><button role="tab" data-amode="grid" aria-selected="${AMODE === "grid"}">${ic("layers")}${t("mode_grid")}</button></div>`;
function gridItems() {
  const q = trNorm(AQ.trim()), C = myC();
  const num = /^\d+$/.test(q) ? String(+q) : null; // chiffres seuls : recherche par numéro de carte (N° 12, puis 120…)
  return ALL.concat(NCS).filter(c => (!q || (num ? String(c.no).startsWith(num) : trNorm(c.n + " " + c.role).includes(q))) && (AF === "all" || (AF === "miss" ? !C[c.k] : AF === "dup" ? C[c.k] > 1 : AF === "quiz" ? !!C[c.k] && hasQuiz(c.k) && !QS[c.k] && !(ACC && ACC.card === c.k) : !!C[c.k])));
}
function renderGrid(onlyRes) { // onlyRes : pendant la frappe, on ne touche pas au champ de recherche (sinon le clavier du téléphone se remet à zéro)
  const C = myC(), items = gridItems(), secs = visSecs().map(s => ({ s, its: items.filter(c => secsOf(c).includes(s.id)).sort((a, b) => s.items.indexOf(a) - s.items.indexOf(b)) })).filter(x => x.its.length);
  const f = [["own", t("f_own")], ["miss", t("f_miss")], ["dup", t("f_dup")], ["quiz", t("qd_todo")]];
  const tools = `<div class="gtools"><label class="gsearch">${ic("search")}<input id="aq" value="${esc(AQ)}" placeholder="${t("album_search")}" autocomplete="off"></label>
    <div class="gfil">${f.map(([k, l]) => `<button data-af="${k}" aria-pressed="${AF === k}"${k === "quiz" ? ` aria-label="${l}" title="${l}"` : ""}>${k === "quiz" ? `<i class="qdot todo" aria-hidden="true"></i>${t("tab_quiz")}` : l}</button>`).join("")}<button class="gfx" data-af="all" aria-label="${t("f_all")}"${AF === "all" ? " hidden" : ""}>${ic("x")}</button></div></div>`;
  const res = `${secs.length ? secs.map(({ s, its }) => { const got = s.items.filter(c => C[c.k]).length; const full = got === s.items.length; return `<section class="gsec${full ? " sec-full" + secPop("g" + (s.id || s.page)) : ""}" style="--sc:${esc(s.col)}">${secBand(loc(s.name), got, s.items.length)}
      <div class="ggrid">${its.map(c => C[c.k] ? `<button class="gst" data-gk="${esc(c.k)}" style="--i:${its.indexOf(c)}">${ownCard(c)}${qBadge(c)}${cntBadge(c.k, C)}</button>` : `<div class="gempty"><span>N° ${String(c.no).padStart(3, "0")}</span><b>${name2(c)}</b><em>${RL(c.r)}</em></div>`).join("")}</div>${full ? secStars() : ""}</section>`; }).join("") : `<div class="empty">${t("album_none")}</div>`}`;
  if (onlyRes && $("#agres")) { $("#agres").innerHTML = res; hydratePhotos($("#agres")); return; }
  $("#agrid").innerHTML = tools + `<div id="agres">${res}</div>`;
}
function renderAlbumView() {
  PASTED = new Set(Object.keys(COL().pasted || {}));
  if (AMODE === "grid") {
    $("#view").innerHTML = `${pageHead(t("tab_album"))}${albumFill()}<div class="amode-row">${modeSwitch()}${sigTog()}</div>${qLegend()}<div id="agrid"></div>${bonusShelf()}`;
    renderGrid(); fillAnim(); hydratePhotos($("#view")); return;
  }
  $("#view").innerHTML = `${pageHead(t("tab_album"))}${albumFill()}<div class="amode-row">${modeSwitch()}${sigTog()}</div>${qLegend()}
    <div class="secs" id="vg-secs"></div>
    <div class="drops-top"><div class="sel"><select id="vg-secsel" aria-label="${t("go_section")}"></select></div></div>
    <div class="book-wrap"><button class="nav-btn prev" id="vg-prev" aria-label="‹">‹</button><div class="book" id="vg-book"></div><button class="nav-btn next" id="vg-next" aria-label="›">›</button></div>
    <div class="vg-foot"><span id="vg-pginfo"></span><span class="swipe">${t("turn_hint")}</span></div>${bonusShelf()}`;
  renderBook(); fillAnim(); hydratePhotos($("#view"));
}
function renderBook(opts = {}) {
  const b = $("#vg-book"); if (!b) return;
  PAGES = buildPages(); hideNew = !!opts.hideNew;
  b.classList.toggle("single", single());
  pg = spreadStart(Math.max(0, Math.min(pg, PAGES.length - 1)));
  b.innerHTML = single() ? pageHTML(PAGES[pg], pg, "S") : pageHTML(PAGES[pg], pg, "L") + pageHTML(PAGES[pg + 1], pg + 1, "R");
  if (opts.slide && b.firstElementChild) b.firstElementChild.classList.add(opts.slide > 0 ? "slide-r" : "slide-l");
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
  $("#vg-secs").innerHTML = visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<button class="sec-chip" data-pg="${s.page}" style="--sc:${esc(s.col)}" aria-current="${!!vis && vis.s === s}">${esc(loc(s.name))} <b>${got}/${s.items.length}</b></button>`; }).join("");
  $("#vg-secsel").innerHTML = `<option value="0"${vis ? "" : " selected"}>${t("cover_toc")}</option>` + visSecs().map(s => { const got = s.items.filter(c => myC()[c.k]).length; return `<option value="${s.page}"${vis && vis.s === s ? " selected" : ""}>${esc(loc(s.name))} · ${got}/${s.items.length}</option>`; }).join("");
  $("#vg-pginfo").textContent = single() ? t("page_of", pg + 1, PAGES.length) : t("pages_of", pg + 1, pg + 2, PAGES.length);
}
function turn(dir) {
  if (turning) return;
  const step = single() ? 1 : 2, target = pg + dir * step;
  if (target < 0 || target >= PAGES.length) return;
  if (reduced()) { pg = target; renderBook(); return; }
  if (single()) { turning = true; pg = target; renderBook({ slide: dir }); setTimeout(() => { turning = false; }, 480); return; }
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
  const done = () => { if (!turning || !leaf.isConnected) return; pg = target; turning = false; renderBook(); };
  leaf.addEventListener("animationend", e => { if (e.target === leaf) done(); });
  setTimeout(done, 1100); // si le navigateur ne signale pas la fin de l'animation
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
/* V4 : « Touche pour voir le verso » tant que la personne n'a jamais retourné de carte (mémorisé sur le compte) */
const flipSeen = () => { if (ACC && ACC.flipped) return true; try { return localStorage.getItem("acl_flipped") === "1"; } catch (e) { return false; } };
const flipHint = () => flipSeen() ? "" : `<div class="flip-hint" aria-hidden="true"><span class="fh-ic">↻</span>${t("flip_hint")}</div>`;
function flipDone() {
  if (flipSeen()) return;
  try { localStorage.setItem("acl_flipped", "1"); } catch (e) {}
  if (ACC) ACC.flipped = true;
  if (UID) db.ref(`accounts/${UID}/flipped`).set(true).catch(() => {});
  document.querySelectorAll(".flip-hint").forEach(h => { h.classList.add("bye"); setTimeout(() => h.remove(), 300); });
}
let MLIST = [], MI = 0;
const ownedOrder = () => ALL.filter(c => myC()[c.k]).map(c => c.k);
function openModal(k, list) {
  if (!BYK[k]) return;
  MLIST = (list && list.length ? list : ownedOrder()).filter(x => BYK[x]);
  if (!MLIST.includes(k)) MLIST = [k];
  MI = MLIST.indexOf(k);
  showModalCard(0);
  $("#vg-modal").hidden = false; lockScroll(true); $("#vg-modal-close").focus();
}
function showModalCard(dir) {
  const c = BYK[MLIST[MI]]; if (!c) return;
  const box = $("#vg-modal-card");
  box.innerHTML = ownCard(c) + flipHint();
  box.classList.remove("from-l", "from-r"); void box.offsetWidth; if (dir) box.classList.add(dir > 0 ? "from-r" : "from-l");
  const sec = SECS[c.sec] || {};
  $("#vg-modal-tip").innerHTML = `<b>${esc(c.n)}</b><span>${esc(loc(sec.name))} · ${RL(c.r)}${MLIST.length > 1 ? ` · ${MI + 1} / ${MLIST.length}` : ""}</span><small>${giftFacts(c).length ? t("modal_tip_gift") : t("modal_tip")}${sigOf(c) ? " · " + t("sig_tip") : ""}</small>`;
  if (isAdmin()) $("#vg-modal-tip").insertAdjacentHTML("beforeend", c.arch ? `<span class="arb on">${ic("lock")}${t("arch_on", fmtLong(c.arch.d))}</span><button class="arb-btn" data-arch="restore" data-k="${esc(c.k)}">${ic("refresh")}${t("arch_restore")}</button>` : `<button class="arb-btn" data-arch="ask" data-k="${esc(c.k)}">${ic("lock")}${t("arch_btn")}</button>`);
  if (isAdmin() && CARDS[c.k]) { const tip = $("#vg-modal-tip"), row = document.createElement("div"); row.className = "arb-row"; row.append(...tip.querySelectorAll(":scope > .arb-btn")); row.insertAdjacentHTML("beforeend", `<button class="arb-btn" data-adquick="${esc(c.k)}">${ic("pen")}${t("edit")}</button>`); tip.appendChild(row); } // admin : Archiver et Modifier côte à côte
  $("#vg-mprev").hidden = $("#vg-mnext").hidden = MLIST.length < 2;
  $("#vg-mprev").disabled = MI <= 0; $("#vg-mnext").disabled = MI >= MLIST.length - 1;
  const card = $("#vg-modal-card .card");
  { const bf = card.querySelector(".face.back"); if (bf) bf.innerHTML = backHTML(c, "q"); }
  let step = 0;
  card.addEventListener("click", async e => {
    const q = e.target.closest("[data-mq]");
    if (q) { e.stopPropagation(); if (!card.dataset.qlock) await modalAnswer(c, +q.dataset.mq, card, q); return; }
    if (card.dataset.qlock) return;
    step++;
    const F = [() => withSig(frontHTML(c), c), () => backHTML(c, "q")];
    if (giftFacts(c).length && !quizOpen(c)) F.push(() => backHTML(c, "gift"));
    if (sigOf(c)) F.push(() => sigBackHTML(c));
    card.querySelector(step % 2 ? ".face.back" : ".face.front").innerHTML = F[step % F.length]();
    card.classList.toggle("flipped", step % 2 === 1); card.querySelector(".card-in").style.transform = "";
    flipDone();
    hydratePhotos(card);
  });
  tilt(card);
}
async function modalAnswer(c, a, card, btn) { // répondre au quiz directement au verso de la carte
  card.dataset.qlock = "1"; card.querySelectorAll("[data-mq]").forEach(b => { b.style.pointerEvents = "none"; }); btn.classList.add("on");
  try {
    const r = await call("answerQuiz", { id: c.k, a });
    QS[c.k] = { a, ok: r.ok, lie: r.lie, at: now() }; JUSTQ[c.k] = r;
    const L = card.querySelectorAll("[data-mq]"); L.forEach(b => { const i = +b.dataset.mq; b.classList.add(i === r.lie ? "lie" : "truth"); });
    setTimeout(() => { const f = card.querySelector(".face.back"); if (f) { f.innerHTML = backHTML(c); hydratePhotos(card); } delete card.dataset.qlock; }, 900);
    if (r.ok) { const [x, y] = center(card); sparks(x, y, ["#FCD900", "#000", "#fff"], 30, 140); }
    if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 1500); // laisser voir le résultat d'abord
    renderChrome();
  } catch (er) { toast(errMsg(er)); card.querySelectorAll("[data-mq]").forEach(b => { b.style.pointerEvents = ""; }); btn.classList.remove("on"); delete card.dataset.qlock; }
}
function stepModal(d) { const n = MI + d; if (n < 0 || n >= MLIST.length) return; MI = n; showModalCard(d); }
function closeModal() { const m = $("#vg-modal"); if (m && !m.hidden) { m.hidden = true; lockScroll(false); } }
let _lockY = 0;
function lockScroll(on) {
  const b = document.body;
  if (on) { if (b.dataset.locked) return; _lockY = scrollY; b.dataset.locked = "1"; Object.assign(b.style, { position: "fixed", top: -_lockY + "px", left: "0", right: "0" }); }
  else if (b.dataset.locked && $("#sheet").hidden && $("#vg-modal").hidden) { delete b.dataset.locked; Object.assign(b.style, { position: "", top: "", left: "", right: "" }); scrollTo(0, _lockY); }
}
function openSheet(html) { $("#sheet-in").innerHTML = html; $("#sheet").hidden = false; lockScroll(true); }
function closeSheet() { const s = $("#sheet"); if (s && !s.hidden) { s.hidden = true; $("#sheet-in").innerHTML = ""; lockScroll(false); } if (TAB === "quiz") renderQuiz(); }

/* ═════════ QUIZ « 2 vérités, 1 mensonge » ═════════ */
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const qOrder = k => [0, 1, 2].sort((a, b) => hashStr(UID + k + a) - hashStr(UID + k + b)); // ordre propre à chaque joueur
const qLines = k => { const s = QUIZ[k].s, L = LANG === "fr" && Array.isArray(s.frt) && s.frt.filter(Boolean).length === 3 ? "frt" : LANG; return (s[L] && s[L].filter(Boolean).length === 3) ? s[L] : (s.fr || s.en || s.de || []); };
let QF = "todo";
function renderQuiz() {
  const pend = quizPending(), done = ALL.filter(c => QS[c.k]), soon = ALL.filter(c => myC()[c.k] && !hasQuiz(c.k) && ACC.card !== c.k);
  const P = PLAYERS[UID] || {}, ok = done.filter(c => QS[c.k].ok).length;
  const item = c => { const r = QS[c.k]; return `<button class="q-item" data-quiz="${esc(c.k)}"><div class="q-card">${cardHTML(c)}</div><span class="q-n"><b>${esc(c.n)}</b><small>${esc(c.role)}</small></span>${r ? `<span class="q-st ${r.ok ? "ok" : "ko"}">${r.ok ? "+1" : "0"}</span>` : `<span class="q-go">${t("answer")}${ic("chev")}</span>`}</button>`; };
  $("#view").innerHTML = `${pageHead(t("tab_quiz"), t("quiz_intro"))}
    <div class="q-score"><div><b>${P.qp || 0}</b><small>${t("points")}</small></div><div><b>${done.length ? Math.round(ok / done.length * 100) : 0} %</b><small>${t("success_rate")}</small></div><div><b>${P.qs || 0}</b><small>${t("streak")}</small></div><div><b>${pend.length}</b><small>${t("to_answer")}</small></div></div>
    <div class="seg" role="tablist"><button role="tab" data-qf="todo" aria-selected="${QF === "todo"}">${t("to_answer")} <span class="cnt">${pend.length}</span></button><button role="tab" data-qf="done" aria-selected="${QF === "done"}">${t("answered")} <span class="cnt">${done.length}</span></button></div>
    ${QF === "todo"
      ? (pend.length ? `<div class="q-list">${pend.map(item).join("")}</div>` : `<div class="empty with-m">${mascot("detective", "m-empty")}<span>${t("quiz_none")}</span></div>`)
      : (done.length ? `<div class="q-list">${done.slice().sort((a, b) => QS[b.k].at - QS[a.k].at).map(item).join("")}</div>` : `<div class="empty">${t("quiz_none_done")}</div>`)}`;
}
const qResult = ok => `<div class="q-res ${ok ? "win" : "lose"}"><span class="qr-ic">${ic(ok ? "check" : "x")}</span><span class="qr-t"><b>${ok ? t("res_win") : t("res_lose")}</b><small>${ok ? t("res_win_s") : t("res_lose_s")}</small></span><span class="qr-p">${ok ? "+1" : "0"}</span></div>`;
function flipCardsHTML(k, done) {
  const lines = qLines(k), ord = qOrder(k);
  return `<div class="fcs">${ord.map(i => `<button class="fc" data-qa="${i}" data-qk="${esc(k)}"${done ? " disabled" : ""}><span class="in"><span class="f"><span class="fl">${"ABC"[ord.indexOf(i)]}</span><span>${esc(lines[i])}</span></span><span class="b"></span></span></button>`).join("")}</div>`;
}
function revealFlip(k, a, ok, lie, animate) {
  const cards = [...document.querySelectorAll(`#sheet .fc[data-qk="${CSS.escape(k)}"]`)];
  cards.forEach(b => {
    const i = +b.dataset.qa, isLie = lie != null ? i === lie : null;
    b.disabled = true;
    if (isLie === true) { b.classList.add("lie"); b.querySelector(".b").innerHTML = `${ic("mask")}<span><b>${t("the_lie")}</b><small>${esc(qLines(k)[i])}</small></span>`; }
    else if (isLie === false) { b.classList.add("truth"); b.querySelector(".b").innerHTML = `${ic("check")}<span><b>${t("truth")}</b><small>${esc(qLines(k)[i])}</small></span>`; }
    if (i === a) b.classList.add("mine");
  });
  const mine = cards.find(b => +b.dataset.qa === a);
  const flipAll = () => cards.forEach(b => { if (b.classList.contains("lie") || b.classList.contains("truth")) b.classList.add("on"); });
  if (!animate) { flipAll(); return; }
  if (mine) mine.classList.add("on");
  setTimeout(flipAll, reduced() ? 0 : 650);
}
function openQuiz(k) {
  warmUp("quiz");
  const c = BYK[k]; if (!c || !hasQuiz(k)) return;
  const r = QS[k];
  openSheet(`<div class="q-sheet"><div class="q-big">${cardHTML(c)}</div><div class="q-body"><div class="lbl">${t("quiz_2t1l")}</div><h3>${esc(c.n)}</h3><p class="muted">${esc(c.role)}</p>
    <p class="q-ask">${r ? t("quiz_done_ask") : t("quiz_flip")}</p>${flipCardsHTML(k, !!r)}<div id="q-zone">${r ? qResult(r.ok) : `<p class="hint left">${t("quiz_once")}</p>`}</div>
    ${r ? "" : ""}</div></div>`);
  if (r) revealFlip(k, r.a, r.ok, r.lie != null ? r.lie : (r.ok ? r.a : null), false);
}
async function answerQuiz(k, a, btn) {
  document.querySelectorAll("#sheet .fc").forEach(b => { b.disabled = true; });
  btn.classList.add("picked");
  try {
    const r = await call("answerQuiz", { id: k, a });
    QS[k] = { a, ok: r.ok, lie: r.lie, at: now() };
    btn.classList.remove("picked");
    revealFlip(k, a, r.ok, r.lie, false);
    setTimeout(() => {
      $("#q-zone").innerHTML = qResult(r.ok) + `<div class="reveal-actions">${quizPending().length ? `<button class="cta" data-qnext>${t("quiz_next")}</button>` : ""}<button class="cta ghost" data-sheet-close>${t("ok")}</button></div>`;
      if (r.ok) { const z = $("#q-zone .q-res"); if (z) { const [x, y] = center(z); sparks(x, y, ["#FCD900", "#000", "#fff"], 30, 120); } }
      const sh = $("#sheet .sheet"); if (sh) sh.scrollTo({ top: sh.scrollHeight, behavior: "smooth" });
    }, 0);
    if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 1500); // laisser voir le résultat d'abord
    renderChrome();
  } catch (e) { toast(errMsg(e)); document.querySelectorAll("#sheet .fc").forEach(b => { b.disabled = false; }); btn.classList.remove("picked"); }
}

/* ═════════ ÉCHANGES (modèle Happy Monday : doubles, 3 max de chaque côté, dons, expiration) ═════════ */
const TR = { sub: "swap", partner: null, gSel: [], rSel: [], msg: "", busy: false, told: new Set() };
const ttl = () => (CFG.tradeTtlH || 72) * 36e5;
const pseudo = u => (PLAYERS[u] && PLAYERS[u].p) || "—";
const byRar = (a, b) => RO[BYK[a].r] - RO[BYK[b].r] || BYK[a].n.localeCompare(BYK[b].n);
const cardsOf = u => (ALLCOL[u] && ALLCOL[u].c) || {};
const nOf = (u, k) => cardsOf(u)[k] || 0;
const cntBadge = (k, C) => { const r = resv(UID, k), n = (C[k] || 0) - r; // les cartes engagées dans un échange en attente sortent des doubles
  return n > 1 ? `<span class="count">×${n}</span>` : ""; };
const dupsOf = u => Object.keys(cardsOf(u)).filter(k => BYK[k] && !noTrade(BYK[k]) && nOf(u, k) >= 2);
const trList = () => Object.entries(TRADES).map(([id, x]) => ({ id, ...x, give: x.give || [], get: x.get || [] }));
const trExpired = x => now() > (x.at || 0) + ttl();
const resv = (u, k) => trList().filter(x => x.status === "wait" && !trExpired(x)).reduce((a, x) => a + (x.from === u && x.give.includes(k) ? 1 : 0) + (x.to === u && x.get.includes(k) ? 1 : 0), 0);
const avail = (u, k) => Math.max(0, nOf(u, k) - 1 - resv(u, k));
const trGive = x => dupsOf(UID).filter(k => !nOf(x, k) && avail(UID, k) > 0).sort(byRar);
const trGet = x => dupsOf(x).filter(k => !nOf(UID, k) && avail(x, k) > 0).sort(byRar);
const ownedOf = u => { const c = cardsOf(u); return ALL.filter(x => c[x.k] > 0).length; }; // cartes de l'album seulement (hors bonus et sections hors complétion), comme « Mon album »
const trNorm = x => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const trPartners = () => Object.keys(PLAYERS).filter(u => u !== UID && PLAYERS[u].p && ownedOf(u)).sort((a, b) => pseudo(a).localeCompare(pseudo(b)));
const trValid = x => x.give.every(k => nOf(x.from, k) >= 2) && x.get.every(k => nOf(x.to, k) >= 2);
const trPending = () => UID ? trList().filter(x => x.to === UID && x.status === "wait" && !trExpired(x) && trValid(x)) : [];
const trLeft = x => { const ms = (x.at || 0) + ttl() - now(), h = Math.ceil(ms / 36e5); return h > 24 ? t("expires_d", Math.ceil(h / 24)) : t("expires_h", Math.max(1, h)); };
const trAv = u => `<span class="vt-av">${esc(ini(pseudo(u)))}</span>`;
const trMini = k => `<div class="vt-c" data-vt="zoom" data-k="${esc(k)}">${cardHTML(BYK[k])}</div>`;
const trLabel = k => BYK[k] ? BYK[k].n : "?";
function trPlRow(u) { const g = trGive(u).length, r = trGet(u).length; return `<button class="vt-pl" data-vt="partner" data-n="${esc(u)}">${trAv(u)}<span><b>${esc(pseudo(u))}</b><small>${t("tr_row", r, g)}</small></span><span class="go">›</span></button>`; }
/* l'échange tout prêt : sa carte la plus rare qui me manque, contre un de mes doubles de rareté proche */
const RANKN = { C: 0, R: 1, E: 2, L: 3, M: 4 };
function trDeal(u) {
  const r = trGet(u), g = trGive(u); if (!r.length || !g.length) return null;
  const get = r[0], w = RANKN[BYK[get].r], d = k => Math.abs(RANKN[BYK[k].r] - w);
  const give = g.slice().sort((a, b) => d(a) - d(b) || RANKN[BYK[a].r] - RANKN[BYK[b].r])[0];
  return { u, get, give, nr: r.length, ng: g.length };
}
const trHd = (dir, sub, n) => `<div class="vt-hd ${dir}"><b>${dir === "in" ? "↓ " + t("tr_in") : "↑ " + t("tr_out")}</b><small>${sub}</small>${n != null ? `<em>${n}</em>` : ""}</div>`;
const TR_DEALS = 10;
const txSide = (dir, html) => `<div class="tx-side ${dir}"><small>${t(dir === "in" ? "tx_in" : "tx_out")}</small>${html}</div>`;
const txArr = (big, icn) => `<span class="tx-arr${big ? " big" : ""}">${ic(icn || "trade")}</span>`;
function trSwapHTML() {
  const all = trPartners();
  if (!TR.partner) {
    if (!all.length) return `<div class="empty with-m"><span>${t("tr_nobody")}</span></div>`;
    const deals = all.map(trDeal).filter(Boolean).sort((a, b) => Math.min(b.nr, b.ng) - Math.min(a.nr, a.ng) || RANKN[BYK[b.get].r] - RANKN[BYK[a.get].r] || b.nr - a.nr).slice(0, TR_DEALS);
    const giv = all.filter(u => !trGet(u).length && trGive(u).length).sort((a, b) => trGive(b).length - trGive(a).length).slice(0, 10);
    const deal = x => `<div class="tx-deal"><div class="tx-dh">${trAv(x.u)}<span><b>${esc(pseudo(x.u))}</b><small>${t("tr_deal_sub", x.nr, x.ng)}</small></span></div>
      <div class="tx-swap">${txSide("in", trMini(x.get))}${txArr()}${txSide("out", trMini(x.give))}
      <div class="tx-acts"><button class="tx-btn" data-vt="quick" data-n="${esc(x.u)}" data-w="${esc(x.get)}" data-g="${esc(x.give)}">${ic("send")}${t("tr_propose")}</button><button class="tx-btn g" data-vt="partner" data-n="${esc(x.u)}" data-w="${esc(x.get)}" data-g="${esc(x.give)}">${ic("pen")}${t("tr_edit")}</button></div></div></div>`;
    return (deals.length ? `<h4 class="tx-h">${ic("trade")}${t("tr_deals")}</h4><div class="tx-deals">${deals.map(deal).join("")}</div>` : `<p class="vt-intro">${t("tr_no_deal")}</p>`)
      + (giv.length ? `<h4 class="tx-h">${ic("gift")}${t("tr_gift_sugg")}</h4><p class="tx-p">${t("tr_gift_sugg_p")}</p><div class="tx-gifts">${giv.map(u => `<div class="tx-gf">${trAv(u)}<b>${esc(pseudo(u))}</b><small>${t("tx_miss", trGive(u).length)}</small><button class="tx-btn sm" data-vt="partner" data-n="${esc(u)}">${ic("gift")}${t("tr_offer")}</button></div>`).join("")}</div>` : "");
  }
  const u = TR.partner, MAX = CFG.tradeMax || 3;
  const g = trGive(u), r = trGet(u);
  TR.gSel = TR.gSel.filter(k => g.includes(k)); TR.rSel = TR.rSel.filter(k => r.includes(k));
  const opt = (k, sel, side) => `<button class="tx-opt" data-vt="tog" data-side="${side}" data-k="${esc(k)}" aria-pressed="${sel.includes(k)}"><span class="tx-ck">${ic("check")}</span><div class="tx-c">${cardHTML(BYK[k])}</div><small>${(w => t("tr_dbl", avail(w, k)))(side === "g" ? UID : u)}</small></button>`;
  const mini = sel => sel.length ? sel.map(k => `<span class="tx-mc">${cardHTML(BYK[k])}</span>`).join("") : `<span class="tx-none">—</span>`;
  const gift = TR.gSel.length && !TR.rSel.length;
  const btn = `<button class="tx-btn big" data-vt="send"${TR.gSel.length ? "" : " disabled"}>${gift ? ic("gift") + t("tx_give_btn") : ic("send") + t("tx_send")}</button>`;
  return `<div class="tx-ph">${trAv(u)}<span><small>${t("tx_with")}</small><b>${esc(pseudo(u))}</b><em>${t("tr_partner_info", ownedOf(u), ALL.length, dupsOf(u).reduce((a, k) => a + avail(u, k), 0))}</em></span><button class="tx-x" data-vt="clear" aria-label="${t("close")}">${ic("x")}</button></div>
    <div class="tx-sec in"><div class="tx-sh"><b>${t("tx_in")}</b><small>${t("tr_in_s")}</small><em>${TR.rSel.length} / ${MAX}</em></div>
    ${r.length ? `<div class="vt-scroll tx-scroll">${r.map(k => opt(k, TR.rSel, "r")).join("")}</div>` : `<div class="vt-none">${t("tr_none_get", pseudo(u))}</div>`}</div>
    <div class="tx-sec out"><div class="tx-sh"><b>${t("tx_out")}</b><small>${t("tr_out_s")}</small><em>${TR.gSel.length} / ${MAX}</em></div>
    ${g.length ? `<div class="vt-scroll tx-scroll">${g.map(k => opt(k, TR.gSel, "g")).join("")}</div>` : `<div class="vt-none">${t("tr_none_give")}</div>`}</div>
    <label class="vt-msg tx-msg"><span>${ic("pen")}${t("tr_msg")}</span><textarea id="vt-msg" rows="2" maxlength="120" placeholder="${esc(t("tr_msg_ph"))}">${esc(TR.msg)}</textarea><small id="vt-msg-n">${TR.msg.length} / 120</small></label>
    <div class="tx-tray"><div class="tx-tr"><div class="tx-ts"><small>${t("tx_in")}</small><div class="tx-ms">${mini(TR.rSel)}</div></div>${txArr(false, gift ? "gift" : "trade")}<div class="tx-ts"><small>${t("tx_out")}</small><div class="tx-ms">${mini(TR.gSel)}</div></div></div>${btn}</div>`;
}
function trRecvHTML() {
  const L = trList().filter(x => x.to === UID && x.status === "wait" && !trExpired(x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!L.length) return `<div class="tx-empty">${ic("check")}<b>${t("tx_all_done")}</b><small>${t("tr_no_recv")}</small></div>`;
  return L.map(x => {
    const ok = trValid(x), gift = !x.get.length, left = (x.at || 0) + ttl() - now();
    const cards = ks => ks.filter(k => BYK[k]), G = cards(x.give), M = cards(x.get);
    return `<div class="tx-rc${ok ? "" : " dim"}"><div class="tx-rh">${trAv(x.from)}<span><b>${esc(pseudo(x.from))}</b><small>${gift ? t("tr_offers") : t("tr_proposes")}</small></span><em class="tx-left${left < 12 * 36e5 ? " soon" : ""}">${ic("clock")}${ok ? trLeft(x) : t("tr_void")}</em></div>
      ${MSGS[x.id] && MSGS[x.id].t ? `<div class="tx-bub">${esc(MSGS[x.id].t)}</div>` : ""}
      <div class="tx-big">${txSide("in", `<div class="tx-stack">${G.map(trMini).join("")}</div>`)}${txArr(false, gift ? "gift" : "trade")}${txSide("out", M.length ? `<div class="tx-stack">${M.map(trMini).join("")}</div>` : `<div class="tx-c gift">${ic("gift")}<b>${t("nothing")}</b></div>`)}</div>
      ${ok ? `<div class="tx-hacts"><button class="tx-btn g" data-vt="refuse" data-id="${x.id}">${t("refuse")}</button><button class="tx-btn" data-vt="accept" data-id="${x.id}">${ic("check")}${gift ? t("accept_gift") : t("accept")}</button></div>`
        : `<div class="vt-warn">${t("tr_stale")}</div><div class="tx-hacts"><button class="tx-btn g" data-vt="refuse" data-id="${x.id}">${t("remove")}</button></div>`}</div>`;
  }).join("");
}
function trSentHTML() { // compact : pas de cartes, juste les noms
  const L = trList().filter(x => x.from === UID && x.status === "wait" && !trExpired(x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!L.length) return `<div class="vt-none">${t("tr_no_sent")}</div>`;
  const names = ks => ks.length ? ks.map(trLabel).map(esc).join(", ") : t("nothing_l");
  return `<div class="vt-done">${L.map(x => {
    const gift = !x.get.length, stale = !trValid(x);
    return `<div class="vt-drow${stale ? " dim" : ""}"><div class="h"><b>${ic(gift ? "gift" : "trade")}<span>${esc(t("for_x", pseudo(x.to)))}</span></b><span class="vt-st ${stale ? "ko" : "wait"}">${stale ? t("tr_void") : t("waiting")}</span><small>${stale ? "" : trLeft(x)}</small></div>
      <div class="l">${t("you_give")} : <span>${names(x.give)}</span></div><div class="l">${t("you_get")} : <span>${gift ? t("nothing_gift") : names(x.get)}</span></div>
      <button class="vt-cancel" data-vt="cancel" data-id="${x.id}">${stale ? t("remove") : t("cancel_offer")}</button></div>`;
  }).join("")}</div>`;
}
function trDoneHTML() {
  const when = x => x.status === "wait" ? (x.at || 0) + ttl() : (x.doneAt || x.at || 0);
  const L = trList().filter(x => (x.from === UID || x.to === UID) && (x.status !== "wait" || trExpired(x)) && x.status !== "busy").sort((a, b) => when(b) - when(a)).slice(0, 60);
  if (!L.length) return `<div class="vt-none">${t("tr_no_done")}</div>`;
  const names = ks => ks.length ? ks.map(trLabel).map(esc).join(", ") : t("nothing_l");
  return `<div class="vt-done">${L.map(x => {
    const mine = x.from === UID, other = mine ? x.to : x.from, gift = !x.get.length;
    const [cls, lab] = x.status === "ok" ? ["ok", t("st_ok")] : x.status === "ko" ? ["ko", mine ? t("st_ko_by", pseudo(other)) : t("st_ko")] : x.status === "cancel" ? ["ko", t("st_cancel")] : x.status === "void" ? ["ko", t("tr_void")] : ["ko", t("st_exp")];
    return `<div class="vt-drow"><div class="h"><b>${ic(gift ? "gift" : "trade")}${esc(pseudo(other))}</b><span class="vt-st ${cls}">${lab}</span><small>${fmtDate(when(x))}</small></div>
      <div class="l">${mine ? t("you_give") : t("you_get")} : <span>${names(x.give)}</span></div>${gift ? "" : `<div class="l">${mine ? t("you_get") : t("you_give")} : <span>${names(x.get)}</span></div>`}</div>`;
  }).join("")}</div>`;
}
function renderTrades() {
  const mine = trList().filter(x => x.from === UID || x.to === UID);
  const own = ownedOf(UID), tot = ALL.length, dup = dupsOf(UID).reduce((a, k) => a + avail(UID, k), 0), pc = tot ? Math.round(own / tot * 100) : 0;
  const N = { swap: Math.min(TR_DEALS, trPartners().filter(u => trGet(u).length && trGive(u).length).length), recu: trPending().length, env: mine.filter(x => x.from === UID && x.status === "wait" && !trExpired(x)).length, done: mine.filter(x => (x.status !== "wait" || trExpired(x)) && x.status !== "busy").length };
  const tabs = [["swap", t("tr_swap")], ["recu", t("tr_recv")], ["env", t("tr_sent")], ["done", t("tr_done")]];
  $("#view").innerHTML = `${pageHead(t("tab_trades"))}<div class="vt-wrap tx">${TR.partner && TR.sub === "swap" ? "" : `<div class="tx-top"><div class="tx-stats"><div class="tx-st alb"><small>${t("my_album")}</small><b>${own}<i> / ${tot}</i></b><u><i style="width:${pc}%"></i></u></div><div class="tx-st dk"><small>${t("tx_dup")}</small><b>${dup}</b></div></div>
      <div class="tx-rules"><span>${ic("trade")}${t("tx_r1", CFG.tradeMax || 3)}</span><span>${ic("clock")}${t("tx_r2", Math.round(ttl() / 864e5))}</span><span>${ic("gift")}${t("tx_r3")}</span></div>
      <div class="fseg tx-tabs" role="tablist" style="--n:4">${tabs.map(([k, l]) => `<button type="button" role="tab" data-vt="sub" data-t="${k}" aria-pressed="${TR.sub === k}" class="${N[k] ? "" : "z"}${k === "recu" && N[k] && TR.sub !== k ? " hot" : ""}"><b>${N[k]}</b><span>${l}</span></button>`).join("")}</div></div>`}
    ${TR.sub === "swap" ? trSwapHTML() : TR.sub === "recu" ? trRecvHTML() : TR.sub === "env" ? trSentHTML() : trDoneHTML()}</div>`;
}
function trGot(title, sub, got, msg) {
  const o = document.createElement("div"); o.className = "vt-got"; o.setAttribute("role", "dialog");
  const own = ownedN();
  o.innerHTML = `<h4>${title}</h4><p>${sub}</p>${msg ? `<div class="vt-bubble">${esc(msg)}</div>` : ""}
    <div class="row">${got.filter(([k]) => BYK[k]).map(([k, isNew], i) => `<div class="it${isNew ? "" : " dup"}" style="animation-delay:${.15 + i * .25}s">${cardHTML(BYK[k])}<em>${isNew ? "✓ " + t("new") : t("double")}</em></div>`).join("")}</div>
    <div class="vt-prog"><div><span>${t("my_album")}</span><b>${own} / ${ALL.length}</b></div><u><i style="width:${ALL.length ? own / ALL.length * 100 : 0}%"></i></u></div>
    <button class="vt-btn" data-vt="gotok">${t("great")}</button>`;
  $("#app").appendChild(o);
}
async function trSend(u = TR.partner, give = [...TR.gSel], get = [...TR.rSel], msg = TR.msg.trim()) {
  if (!u || !give.length) return;
  TR.busy = true;
  try { await call("proposeTrade", { to: u, give, get, msg }); toast(get.length ? t("tr_sent_ok", pseudo(u)) : t("tr_gift_ok", pseudo(u))); Object.assign(TR, { sub: "env", partner: null, gSel: [], rSel: [], msg: "" }); }
  catch (e) { toast(errMsg(e)); }
  TR.busy = false; renderTrades();
}
async function trRespond(id, action) {
  TR.busy = true;
  try {
    const r = await call("respondTrade", { id, action });
    if (action === "accept" && r.got) {
      const gift = !(TRADES[id] && TRADES[id].get && TRADES[id].get.length);
      trGot(gift ? t("gift_received") : t("trade_done"), t("tr_got_sub", pseudo(r.from), r.got.length, gift), r.got, MSGS[id] && MSGS[id].t);
      if (r.ach && r.ach.length) setTimeout(() => achToast(r.ach), 2600); // laisser voir le résultat d'abord
    }
  } catch (e) { toast(errMsg(e)); }
  TR.busy = false; renderTrades(); renderChrome();
}
function trClick(el) {
  const a = el.dataset.vt;
  if (TR.busy && a !== "gotok") return;
  const sp = x => (x || "").split(",").filter(Boolean);
  if (a === "sub") Object.assign(TR, { sub: el.dataset.t, partner: null, gSel: [], rSel: [], msg: "" });
  else if (a === "partner") Object.assign(TR, { partner: el.dataset.n, gSel: sp(el.dataset.g), rSel: sp(el.dataset.w), msg: "" });
  else if (a === "quick") { trSend(el.dataset.n, sp(el.dataset.g), sp(el.dataset.w), ""); return; }
  else if (a === "clear") Object.assign(TR, { partner: null, gSel: [], rSel: [], msg: "" });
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
/* ═════════ notifications (cloche) ═════════ */
const seenAt = () => (ACC && ACC.notifSeen) || 0;
const isNew = n => n.ts > seenAt() && !((ACC && ACC.notifRead) || {})[n.id];
function notifs() {
  if (!UID) return [];
  const L = [], pk = packInfo(), pn = (pk.stock || 0) + (pk.bonus || 0);
  if (pn) { const d = new Date(); d.setHours(0, 0, 0, 0); L.push({ id: "pk" + dayNum(), kind: "pack", go: "packs", ts: Math.max(d.getTime(), (ACC && ACC.lastPackAt) || 0), txt: t("nt_pack", pn) }); }
  trPending().forEach(x => L.push({ id: "o" + x.id, kind: "offer", go: "trades", ts: x.at || 0, txt: x.get.length ? t("nt_offer", pseudo(x.from)) : t("nt_gift", pseudo(x.from), x.give.length) }));
  const lim = now() - 14 * 864e5;
  trList().filter(x => x.from === UID && (x.status === "ok" || x.status === "ko") && (x.doneAt || 0) > lim)
    .forEach(x => L.push({ id: "d" + x.id, kind: "done", go: "trades", ts: x.doneAt || 0, ok: x.status === "ok", txt: x.status === "ok" ? t("tr_accepted_by", pseudo(x.to), !x.get.length) : t("nt_refused", pseudo(x.to), !x.get.length) }));
  if (goldLive() && !goldGot()) L.push({ id: "g" + GOLD.wk, kind: "gold", go: "home", ts: GOLD.from, txt: t("gold_t") });
  { const w = ACC && ACC.week; if (w && dayNum(w.at) === dayNum()) { /* résumé : visible seulement le jour de son envoi (lundi) */ const sm = [["own", "wk_own"], ["qp", "wk_qp"], ["tr", "wk_tr"], ["pk", "wk_pk"]].filter(([k]) => w[k] > 0).map(([k, l]) => t(l, w[k])).join(" · "); if (sm) L.push({ id: "w" + w.wk, kind: "week", go: "home", ts: w.at, txt: t("nt_week", sm) }); } }
  { const c = lastCup(); if (c && c.at > now() - 4 * 864e5 && SECS[c.sec]) L.push({ id: "c" + c.wk, kind: "cup", go: "rank", ts: c.at, txt: t("nt_cup", loc(SECS[c.sec].name)) }); }
  ALL.filter(c => myC()[c.k] && hasQuiz(c.k) && QUIZ[c.k].at && !QS[c.k] && !(ACC && ACC.card === c.k)).forEach(c => L.push({ id: "q" + c.k, kind: "quiz", go: "quiz", ts: QUIZ[c.k].at, txt: t("nt_quiz", c.n) }));
  return L.sort((a, b) => b.ts - a.ts).slice(0, 20);
}
function bellHTML(L) {
  const un = L.filter(isNew).length;
  return `<div class="menu-h nt-h"><b>${t("notif_title")}</b>${un ? `<button class="nt-all" data-nt-all>${ic("check")}${t("notif_read_all")}</button>` : ""}</div>` + (L.length ? L.map(n => `<button role="menuitem" class="nt nt-${n.kind}${isNew(n) ? " new" : ""}" data-go="${n.go}" data-nt="${esc(n.id)}"><span class="nt-ic">${ic({ pack: "pack", quiz: "quiz", offer: "trade", gold: "star", week: "album", cup: "rank" }[n.kind] || (n.ok ? "check" : "x"))}</span><span class="nt-t"><b>${esc(n.txt)}</b><small>${n.kind === "pack" ? t("open_pack") : n.kind === "gold" ? t("gold_sub", fmtHM(GOLD.to)) : ago(n.ts)}</small></span></button>`).join("") : `<p class="nt-none">${t("notif_none")}</p>`)
    + (pushOn() ? "" : `<div class="nt-push">${pushSwitch()}</div>`);
}
function openBell() { $("#bell-menu").innerHTML = bellHTML(notifs()); }
function markRead(id) { // une notification (id) ou toutes (sans id)
  if (!UID) return;
  if (id) { ACC.notifRead = { ...(ACC.notifRead || {}), [id]: true }; db.ref(`accounts/${UID}/notifRead/${id}`).set(true).catch(() => {}); }
  else { ACC.notifSeen = now(); ACC.notifRead = null; db.ref(`accounts/${UID}`).update({ notifSeen: firebase.database.ServerValue.TIMESTAMP, notifRead: null }).catch(() => {}); }
  renderChrome(); const m = $("#bell-menu"); if (m && !m.hidden) m.innerHTML = bellHTML(notifs());
}
function ago(ts) {
  const m = Math.max(1, Math.round((now() - ts) / 6e4));
  return m < 60 ? t("ago_m", m) : m < 1440 ? t("ago_h", Math.round(m / 60)) : t("ago_d", Math.round(m / 1440));
}

/* ═════════ notifications push (FCM) ═════════ */
const pushHelp = () => !MSG || !("Notification" in window) ? (/iPhone|iPad/.test(navigator.userAgent) ? "notif_ios" : "notif_unsupported") : "notif_hint";
const tokKey = tk => { let h = 2166136261; for (let i = 0; i < tk.length; i++) { h ^= tk.charCodeAt(i); h = Math.imul(h, 16777619); } return "t" + (h >>> 0).toString(36); };
async function pushToken() {
  const reg = await navigator.serviceWorker.register("firebase-messaging-sw.js");
  return MSG.getToken({ serviceWorkerRegistration: reg });
}
async function setPush(on) {
  try {
    if (on) {
      if (!MSG || !("Notification" in window)) { toast(t(pushHelp())); return; }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { toast(t("notif_denied")); return; }
      const tk = await pushToken(); if (!tk) throw new Error("token");
      await db.ref(`push/${UID}/${tokKey(tk)}`).set({ t: tk, at: firebase.database.ServerValue.TIMESTAMP, ua: navigator.userAgent.slice(0, 120) });
      localStorage.setItem("acl_push", "1"); toast(t("notif_on"));
    } else {
      localStorage.setItem("acl_push", "0");
      if (MSG) { try { const tk = await pushToken(); if (tk) { await db.ref(`push/${UID}/${tokKey(tk)}`).remove(); await MSG.deleteToken(); } } catch (e) {} }
      toast(t("notif_off"));
    }
  } catch (e) { console.warn(e); toast(t("err_generic")); }
  renderChrome(); if (TAB === "account") renderAll();
}
async function refreshPush() { // garde le jeton à jour à chaque ouverture
  if (!pushOn() || !MSG) return;
  try { const tk = await pushToken(); if (tk) await db.ref(`push/${UID}/${tokKey(tk)}`).update({ t: tk, at: firebase.database.ServerValue.TIMESTAMP }); } catch (e) {}
}
/* écran « active les notifications » : seulement dans l'appli installée, si on n'a encore ni accepté ni refusé, au plus une fois par semaine */
/* « Télécharger l'app » (menu) : marche à suivre selon le téléphone ; sur Android/Chrome, installation directe quand le navigateur le propose */
let BIP = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); BIP = e; if ($("#inst")) instShow(); });
addEventListener("appinstalled", () => { BIP = null; if ($("#inst")) closeSheet(); toast(t("inst_ok")); });
const devOS = () => { const u = navigator.userAgent || ""; return /iPad|iPhone|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "ios" : /Android/i.test(u) ? "and" : "pc"; };
const isSafari = () => { const u = navigator.userAgent || ""; return /Safari/.test(u) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(u); };
let INST_OS = null;
function instShow(os) {
  const me = devOS(); INST_OS = os || INST_OS || (me === "pc" ? "ios" : me);
  const o = INST_OS, steps = t("inst_" + o), here = o === me;
  const qr = me === "pc" && typeof qrcode === "function" ? (() => { try { const q = qrcode(0, "M"); q.addData(location.origin + location.pathname); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { return ""; } })() : "";
  openSheet(`<div class="inst" id="inst"><span class="inst-ic">${ic("dl")}</span><h3>${t("inst_t")}</h3><p class="inst-why">${t("inst_why")}</p>
    <div class="seg two inst-seg" role="tablist">${[["ios", "iPhone / iPad"], ["and", "Android"]].map(([k, l]) => `<button role="tab" data-inst="${k}" aria-selected="${o === k}">${l}</button>`).join("")}</div>
    ${o === "and" && here && BIP ? `<button class="cta inst-go" data-inst="go">${ic("dl")}${t("inst_go")}</button><p class="inst-or">${t("inst_or")}</p>` : ""}
    ${o === "ios" && here && !isSafari() ? `<p class="inst-warn">${t("inst_safari")}</p>` : ""}
    <ol class="inst-st">${steps.map((x, i) => `<li style="--i:${i}"><b>${i + 1}</b><span>${x}</span></li>`).join("")}</ol>
    ${me === "pc" ? `<div class="inst-pc">${qr ? `<div class="inst-qr">${qr}</div>` : ""}<p>${t("inst_pc")}</p></div>` : ""}
    <button class="cta ghost" data-sheet-close>${t("ax_close")}</button></div>`);
}
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-install], [data-inst]"); if (!b) return;
  if (b.hasAttribute("data-install")) { const m = $("#me-menu"); if (m) m.hidden = true; INST_OS = null; instShow(); if (devOS() === "pc" && typeof qrcode !== "function") loadLib("vendor/qrcode.js", "qrcode").then(() => { if ($("#inst")) instShow(); }).catch(() => {}); return; }
  const k = b.dataset.inst;
  if (k !== "go") return instShow(k);
  if (!BIP) return; const ev = BIP; BIP = null; ev.prompt(); try { await ev.userChoice; } catch (er) {} instShow();
});
const isApp = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
/* écran d'autorisations (1re connexion, puis tous les 7 jours tant qu'il manque quelque chose) : notifications + position */
const geoState = async () => { try { if (!navigator.geolocation) return "denied"; if (navigator.permissions && navigator.permissions.query) return (await navigator.permissions.query({ name: "geolocation" })).state; } catch (e) {} try { return localStorage.getItem("acl_geo") === "1" ? "granted" : "prompt"; } catch (e) { return "prompt"; } };
const pushState = () => { try { return !MSG || !("Notification" in window) ? "denied" : pushOn() ? "granted" : Notification.permission === "denied" ? "denied" : "prompt"; } catch (e) { return "denied"; } };
async function pushAsk(force) {
  if ($("#pask")) return;
  const [gs, ps] = [await geoState(), pushState()];
  try { if (!force && ((gs !== "prompt" && ps !== "prompt") || now() - (+localStorage.getItem("acl_pushask") || 0) < 7 * 864e5)) return; } catch (e) { return; }
  const row = (icn, k) => `<li><span class="pa-i">${ic(icn)}</span><span>${t(k)}</span></li>`;
  const btn = (k, st) => st === "granted" ? `<span class="pa-ok">${ic("check")}${t("pa_on")}</span>` : st === "denied" ? `<span class="pa-off">${t("pa_blocked")}</span>` : `<button class="v3-btn pa-yes" data-pask="${k}">${t("pa_allow")}</button>`;
  const d = document.createElement("div"); d.id = "pask"; d.className = "pask"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
  d.innerHTML = `<div class="pa-in"><h2>${t("pa_t")}</h2><p>${t("pa_intro")}</p>
    <div class="pa-blk"><div class="pa-hd"><span class="pa-bell">${ic("bell")}</span><b>${t("pa_n_t")}</b></div><ul>${row("pack", "pa_1")}${row("star", "pa_2")}${row("trade", "pa_3")}${row("quiz", "pa_4")}</ul><div class="pa-act" data-pa="push">${btn("push", ps)}</div></div>
    <div class="pa-blk"><div class="pa-hd"><span class="pa-bell">${ic("pin")}</span><b>${t("pa_g_t")}</b></div><p>${t("pa_g_p")}</p><small>${t("pa_g_priv")}</small><div class="pa-act" data-pa="geo">${btn("geo", gs)}</div></div>
    <button class="pa-no" data-pask="0">${t(gs === "granted" && ps === "granted" ? "pa_done" : "pa_no")}</button></div>`;
  document.body.appendChild(d);
}
async function pushAnswer(k) {
  try { localStorage.setItem("acl_pushask", String(now())); } catch (e) {}
  const d = $("#pask");
  if (k === "0" || !d) { if (d) d.remove(); if (WELCOME) { const w = WELCOME; WELCOME = null; setTimeout(w, 250); } return; }
  const slot = d.querySelector(`[data-pa="${k}"]`), done = ok => { if (slot) slot.innerHTML = ok ? `<span class="pa-ok">${ic("check")}${t("pa_on")}</span>` : `<span class="pa-off">${t("pa_blocked")}</span>`; const no = d.querySelector(".pa-no"); if (no && !d.querySelector(".pa-yes")) no.textContent = t("pa_done"); };
  if (k === "push") { await setPush(true); done(pushOn()); }
  if (k === "geo") { try { await getPos(); try { localStorage.setItem("acl_geo", "1"); } catch (e) {} done(true); } catch (e) { done(false); } }
}
if (MSG) MSG.onMessage(p => { const n = (p && p.notification) || {}; if (n.title) toast(n.body ? `${n.title} · ${n.body}` : n.title); });

function watchTradeNews() { // mes propositions acceptées depuis l'ouverture
  trList().forEach(x => {
    if (x.from === UID && x.status === "ok" && (x.doneAt || 0) > SINCE && !TR.told.has(x.id)) { TR.told.add(x.id); toast(t("tr_accepted_by", pseudo(x.to), !x.get.length)); }
  });
}

/* ═════════ CLASSEMENTS ═════════ */
let RK = "xp";
const rankSeg = () => `<div class="rk-tabs" role="tablist">${[["xp", "star", t("rk_xp")], ["col", "album", t("rk_col")], ["quiz", "quiz", t("rk_quiz")], ["tr", "trade", t("rk_tr")], ["svc", "people", t("rk_svc")]].map(([id, icn, l]) => `<button role="tab" data-rk="${id}" aria-selected="${RK === id}">${ic(icn)}<span>${l}</span></button>`).join("")}</div>`;
/* podium des 3 premiers : 2e · 1er · 3e */
const rkPodium = (top, av, name, val, sub, rows) => `${rows ? rkTop3(top, av, name, val, sub) : ""}<div class="rk-pod${rows ? " has-rows" : ""}">${[1, 0, 2].map(i => top[i] ? `<div class="rk-pd p${i + 1}${top[i].me ? " me" : ""}"><span class="rk-pd-av">${av(top[i])}<i>${i + 1}</i></span><div class="rk-pd-bar"><b>${name(top[i])}</b><span class="rk-pd-v">${val(top[i])}</span>${sub ? `<small>${sub(top[i])}</small>` : ""}</div></div>` : `<div class="rk-pd"></div>`).join("")}</div>`;
/* téléphone : les 3 premiers en grandes lignes graphiques */
const rkTop3 = (top, av, name, val, sub) => `<div class="rk-top3">${top.map((x, i) => `<div class="rk-t3 p${i + 1}${x.me ? " me" : ""}"><span class="rk-t3-n">${i + 1}</span><span class="rk-t3-av">${av(x)}</span><span class="rk-t3-tx"><b>${name(x)}</b>${sub ? `<small>${sub(x)}</small>` : ""}</span><span class="rk-t3-v">${val(x)}</span></div>`).join("")}</div>`;
/* avatar d'un joueur : photo de sa carte si elle est affichée, sinon les initiales de la carte (ou du pseudo) */
const rkAv = p => { const c = p.ck && BYK[p.ck]; return c && c.ph ? `<span class="rk-ph">${photo(c)}</span>` : esc(ini(c ? c.n : p.p)); };
const firstName = p => esc(String(p.p || "").trim().split(/\s+/)[0] || p.p);
const THEMES = ["light", "dark"];
function rankSvcHTML() {
  const B = cupBoard(), lc = lastCup(), mine = (PLAYERS[UID] || {}).sec, wins = {};
  Object.values(CUP || {}).forEach(x => { if (x && x.sec) wins[x.sec] = (wins[x.sec] || 0) + 1; });
  const nm = x => esc(svcShort(x.s)), cup = x => wins[x.s] ? `<em class="cup-w">${ic("rank")}${wins[x.s]}</em>` : "";
  const top = B.slice(0, 3).map(x => ({ ...x, me: x.s === mine }));
  const row = (x, i) => `<div class="rk-row svc${x.s === mine ? " me" : ""}"><span class="rk-pos">${i + 1}</span><span class="vt-av cup-av">${ic("people")}</span><span class="rk-n"><b>${nm(x)}${cup(x)}</b><small>${t("cup_mem", x.n)}</small><span class="rk-bar-w" title="${esc(t("cup_sub", x.n, x.pct))}"><span class="rk-bar"><i style="width:${Math.min(100, x.pct)}%"></i></span><em>${x.pct} %</em></span></span><span class="rk-v">+${num1(x.avg)}<small>${t("cup_unit")}</small></span></div>`;
  return `${B.length ? `${B.length ? rkPodium(top, () => ic("people"), x => `${nm(x)}${cup(x)}`, x => `+${num1(x.avg)}<small class="rk-u">${t("cup_unit")}</small>`, x => `${t("cup_mem", x.n)} ${x.pct} %`, 1) : ""}
    ${B.length > 3 ? `<div class="rk-list">${B.map(row).slice(3).join("")}</div>` : ""}` : `<div class="empty">${t("rk_empty")}</div>`}
    ${mine ? "" : `<p class="hint">${t("cup_none")}</p>`}
    <div class="cup-foot">${lc && SECS[lc.sec] ? `<p class="cup-last2">${ic("rank")}<span>${t("cup_last", `<b>${esc(svcShort(lc.sec))}</b>`, num1(lc.avg || 0))}</span></p>` : ""}<p class="cup-i2">${t("cup_intro")}</p></div>`;
}
function renderRank() {
  if (RK === "svc") { $("#view").innerHTML = `${pageHead(t("tab_rank"), t("rk_intro"))}${rankSeg()}${rankSvcHTML()}`; return; }
  const L = Object.entries(PLAYERS).filter(([, p]) => p && p.p).map(([u, p]) => ({ u, ...p, xp: RK === "xp" ? xpOf(u) : 0 }));
  const tot = ALL.length || 1;
  const conf = {
    xp: { sort: (a, b) => b.xp - a.xp || (b.own || 0) - (a.own || 0), main: p => `${String(p.xp).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")} XP`, sub: p => { const l = lvlOf(p.xp).l; return t("lvl_n", l, t("lvl_name_" + Math.min(l, 8))); }, on: p => p.xp > 0 },
    col: { sort: (a, b) => (b.own || 0) - (a.own || 0) || (b.lg || 0) - (a.lg || 0), main: p => `${Math.round((p.own || 0) / tot * 100)}%`, sub: p => t("rk_col_sub", p.own || 0, tot, p.lg || 0), on: p => p.own },
    tr: { sort: (a, b) => (b.tr || 0) - (a.tr || 0) || (b.pa || 0) - (a.pa || 0), main: p => p.tr || 0, sub: p => t("rk_tr_sub", p.pa || 0), on: p => p.tr },
    quiz: { sort: (a, b) => (b.qp || 0) - (a.qp || 0) || ((b.qp || 0) / (b.qn || 1)) - ((a.qp || 0) / (a.qn || 1)), main: p => `${p.qp || 0} pt${(p.qp || 0) > 1 ? "s" : ""}`, sub: p => t("rk_q_sub", p.qn || 0, p.qn ? Math.round((p.qp || 0) / p.qn * 100) : 0), on: p => p.qn },
  }[RK];
  const list = L.filter(conf.on).sort(conf.sort), meI = list.findIndex(p => p.u === UID);
  const row = (p, i) => `<div class="rk-row${p.u === UID ? " me" : ""}"><span class="rk-pos">${i + 1}</span><span class="vt-av">${rkAv(p)}</span><span class="rk-n"><b>${esc(p.p)}</b><small>${conf.sub(p)}</small></span><span class="rk-v">${conf.main(p)}</span></div>`;
  const pod = list.length >= 1, top = list.slice(0, 3).map(p => ({ ...p, me: p.u === UID })), rest = list.slice(pod ? 3 : 0, 50);
  $("#view").innerHTML = `${pageHead(t("tab_rank"), t("rk_intro"))}
    ${rankSeg()}
    ${list.length ? `${pod ? rkPodium(top, rkAv, firstName, conf.main, conf.sub, 1) : ""}${rest.length || meI >= 50 ? `<div class="rk-list">${rest.map((p, i) => row(p, i + (pod ? 3 : 0))).join("")}${meI >= 50 ? `<div class="rk-gap">⋯</div>${row(list[meI], meI)}` : ""}</div>` : ""}` : `<div class="empty">${t("rk_empty")}</div>`}`;
}

/* ═════════ HAUTS FAITS ═════════ */
const ACH_DEFS = [
  { id: "pk10", k: "pk", n: 10, b: 1, ic: "pack" }, { id: "pk25", k: "pk", n: 25, b: 1, ic: "pack" }, { id: "pk50", k: "pk", n: 50, b: 2, ic: "pack" }, { id: "pk100", k: "pk", n: 100, b: 3, ic: "pack" },
  { id: "al25", k: "pct", n: 25, b: 1, ic: "album" }, { id: "al50", k: "pct", n: 50, b: 2, ic: "album" }, { id: "al75", k: "pct", n: 75, b: 2, ic: "album" }, { id: "al90", k: "pct", n: 90, b: 3, ic: "album" }, { id: "al100", k: "pct", n: 100, b: 3, ic: "check" },
  { id: "lg1", k: "lg", n: 1, b: 1, ic: "star" }, { id: "lg5", k: "lg", n: 5, b: 2, ic: "star" }, { id: "lg10", k: "lg", n: 10, b: 3, ic: "star" },
  { id: "q10", k: "qp", n: 10, b: 1, ic: "quiz" }, { id: "q50", k: "qp", n: 50, b: 1, ic: "quiz" }, { id: "q100", k: "qp", n: 100, b: 2, ic: "brain" }, { id: "qs10", k: "qbest", n: 10, b: 1, ic: "flame" },
  { id: "tr1", k: "tr", n: 1, b: 1, ic: "trade" }, { id: "tr10", k: "tr", n: 10, b: 1, ic: "trade" }, { id: "pa10", k: "pa", n: 10, b: 1, ic: "people" },
  { id: "svc1", k: "svc", n: 1, b: 1, ic: "puzzle" },
];
const ACH_GROUPS = [["pk", "ach_g_pk"], ["pct", "ach_g_al"], ["lg", "ach_g_lg"], ["qp", "ach_g_q"], ["tr", "ach_g_tr"], ["svc", "ach_g_svc"]];
const ACH_GIC = { pk: "pack", pct: "album", lg: "star", qp: "quiz", tr: "trade", svc: "people" }; // icône de chaque partie des hauts faits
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
  $("#view").innerHTML = `${pageHead(t("tab_ach"), t("ach_intro"))}
    <div class="q-score"><div><b>${got} / ${ACH_DEFS.length}</b><small>${t("ach_unlocked")}</small></div><div><b>${earned}</b><small>${t("ach_bonus_earned")}</small></div></div>
    <div class="achs-wrap">${ACH_GROUPS.map(([g, lk]) => { const L = ACH_DEFS.filter(a => groupOf(a.k) === g); if (!L.length) return ""; const gn = L.filter(a => ACHS[a.id]).length;
      return `<section class="achs${gn === L.length ? " full" : ""}"><div class="achs-h"><span class="achs-ic">${ic(ACH_GIC[g] || L[0].ic)}</span><b>${t(lk)}</b><em>${gn} / ${L.length}</em></div><div class="achs-bar"><u style="width:${gn / L.length * 100}%"></u></div><div class="achs-l">${L.map(a => {
      const v = achVal(a.k), done = !!ACHS[a.id], pct = Math.min(100, v / a.n * 100);
      return `<div class="ach${done ? " done" : ""}"><span class="ach-ic">${ic(a.ic)}</span><span class="ach-t"><b>${achLabel(a)}</b><small>${done ? t("ach_done_on", fmtDate(ACHS[a.id])) : `${Math.min(v, a.n)} / ${a.n}`}</small><i><u style="width:${done ? 100 : pct}%"></u></i></span><span class="ach-b">${ic("gift")}+${a.b}</span></div>`;
    }).join("")}</div></section>`; }).join("")}<div id="egg-ach" class="achs-egg"></div></div>`;
  if (window.EGG && window.EGG.ach) window.EGG.ach($("#egg-ach"));
}

/* ═════════ MON COMPTE ═════════ */
let ACCT = 0;
function renderAccount() {
  HOLD = false;
  const myCard = ACC.card && BYK[ACC.card];
  if (!myCard) ACCT = 1;
  $("#view").innerHTML = `${pageHead(t("tab_account"))}
    ${myCard ? `<div class="seg acc-tabs" role="tablist"><button role="tab" data-acct="0" aria-selected="${ACCT === 0}">${t("me_title")}</button><button role="tab" data-acct="1" aria-selected="${ACCT === 1}">${t("acc_settings")}</button></div>` : ""}
    <div class="acc-grid acc-t${ACCT}">
      <div class="panel acc-p1">${myCard ? `<div class="acc-card">${cardHTML(myCard)}</div>${phToggle("acc-ph")}<p class="hint">${t("my_card_hint")}</p>` : `<div class="empty">${t("no_my_card")}</div>`}</div>
      <div class="panel acc-p2">
        <form id="f-pseudo" class="form"><label>${t("pseudo")}<input name="pseudo" maxlength="24" minlength="2" required value="${esc(ACC.pseudo || "")}"></label><p class="hint left">${t("pseudo_hint")}</p><button class="cta">${t("save")}</button></form>
        <div class="form">${themeSwitch()}${pushSwitch()}<p class="hint left">${t(pushHelp())}</p></div>
        <div class="form"><label>${t("language")}<select id="acc-lang">${LANGS.map(l => `<option value="${l}"${LANG === l ? " selected" : ""}>${LANG_NAMES[l]}</option>`).join("")}</select></label></div>
        <form id="f-pw" class="form"><label>${t("current_pw")}<input type="password" name="cur" autocomplete="current-password" required></label><label>${t("new_pw")}<input type="password" name="pw" minlength="6" autocomplete="new-password" required></label><button class="cta ghost">${t("change_pw")}</button></form>
        <p class="hint left">${t("email")} : <b>${esc(USER.email)}</b></p>
        <button class="cta ghost acc-out" data-act="logout">${ic("logout")}${t("logout")}</button>
        <p class="ver">ACL d'Kollek' · ${VERSION}</p>
      </div>
      ${myCard ? meForm(myCard) : ""}</div>`;
  if (myCard) bindMe(myCard);
  $("#view").querySelectorAll("[data-acct]").forEach(b => b.addEventListener("click", () => { ACCT = +b.dataset.acct; renderAccount(); }));
  { const ls = $("#acc-lang"); if (ls) ls.addEventListener("change", () => { const b = document.createElement("button"); b.dataset.lang = ls.value; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }); }
  $("#f-pseudo").addEventListener("submit", async e => {
    e.preventDefault(); const p = e.target.pseudo.value.trim();
    if (p.length < 2) return;
    try { await withBusy(db.ref().update({ [`accounts/${UID}/pseudo`]: p, [`players/${UID}/p`]: p })); toast(t("saved")); } catch (er) { toast(t("err_generic")); }
  });
  $("#f-pw").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target;
    try { await withBusy(USER.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(USER.email, f.cur.value)).then(() => USER.updatePassword(f.pw.value))); f.reset(); toast(t("pw_changed")); }
    catch (er) { toast(/wrong-password|invalid-credential|invalid-login/.test(er.code || "") ? t("err_bad_pw") : t("err_generic")); }
  });
}

/* Fiches en accordéon : groupes repliables avec résumé + compteur, traductions FR/EN/DE via un sélecteur de langue */
const accOpen = (id, ic_, title, open) => `<details class="acc" data-acc="${id}"${open ? " open" : ""}><summary><span class="acc-ic">${ic_}</span><span class="acc-t"><b>${title}</b><small class="acc-sum"></small></span><span class="acc-st"></span><i class="acc-chev" aria-hidden="true"></i></summary><div class="acc-in">`;
const accClose = `</div></details>`;
const lgPills = () => `<span class="lgp" role="group">${LANGS.map(l => `<button type="button" data-lgp="${l}" aria-pressed="${l === "fr"}">${l.toUpperCase()}</button>`).join("")}<small class="lgp-h">${t("lg_same")}</small></span>`;
function accRefresh(f, spec) { // spec : { id: () => [fait, total, résumé] }
  Object.entries(spec).forEach(([id, fn]) => { const d = f.querySelector(`[data-acc="${id}"]`); if (!d) return; const [a, n, sum] = fn();
    d.querySelector(".acc-sum").textContent = sum || ""; const b = d.querySelector(".acc-st"); b.className = "acc-st" + (n && a >= n ? " ok" : a ? " part" : ""); b.textContent = n ? (a >= n ? "✓" : `${a}/${n}`) : ""; });
  f.querySelectorAll(".lgw").forEach(w => w.querySelectorAll("[data-lgp]").forEach(b => { const l = b.dataset.lgp, ins = [...w.querySelectorAll(`[data-l="${l}"] input, input[data-l="${l}"]`)]; b.classList.toggle("miss", l !== "fr" && ins.length > 0 && !ins.some(i => i.value.trim())); }));
}
document.addEventListener("click", e => { const b = e.target.closest("[data-lgp]"); if (!b) return; const w = b.closest(".lgw"); if (!w) return; w.dataset.lg = b.dataset.lgp; w.querySelectorAll("[data-lgp]").forEach(x => x.setAttribute("aria-pressed", x === b)); const i = w.querySelector(`input[data-l="${b.dataset.lgp}"], [data-l="${b.dataset.lgp}"] input`); if (i) i.focus(); });

/* Anniversaire et langues : la date complète et les choix restent privés (cardPriv), la carte ne reçoit que ce qui est public */
const profPub = p => ({ bd: p.bd && p.bdv !== "none" ? p.bd.slice(5) : null, by: p.bd && p.bdv === "full" ? +p.bd.slice(0, 4) : null, lg: p.lgv && p.lg.length ? p.lg : null });
const profFromCard = c => ({ bd: c.bd ? `${c.by || 2000}-${c.bd}` : "", bdv: c.bd ? (c.by ? "full" : "dm") : "full", lg: c.lg || [], lgv: true, guess: !c.by });
const profFields = p => `<label>${t("bd")}<input name="bd" type="date" min="1920-01-01" max="${new Date().getFullYear() - 14}-12-31" value="${esc(p.guess ? "" : p.bd || "")}"></label>
  <div class="pf-l">${t("bd_show")}</div><div class="pf-seg" role="radiogroup">${["full", "dm", "none"].map(v => `<label class="pf-o"><input type="radio" name="bdv" value="${v}"${(p.bdv || "full") === v ? " checked" : ""}><span>${t("bdv_" + v)}</span></label>`).join("")}</div>
  <p class="hint left pf-prev" data-bdprev></p>
  <div class="pf-l">${t("langs")}</div><div class="lgdd"><button type="button" class="lgdd-b" data-lgdd aria-haspopup="listbox" aria-expanded="false"><span class="lgdd-v"></span><i></i></button>
    <div class="lgdd-p" hidden><div class="lgdd-s">${ic("search")}<input type="search" data-lgq placeholder="${esc(t("lg_search"))}" autocomplete="off"></div>
    <div class="lgdd-l" role="listbox" aria-multiselectable="true">${SPOKEN.map(l => `<button type="button" role="option" class="lgo" data-lgc="${l}" data-q="${esc((LG_NAT[l] + " " + lgLoc(l) + " " + l).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())}" aria-pressed="${(p.lg || []).includes(l)}" aria-selected="${(p.lg || []).includes(l)}"><span class="lgo-c"></span>${lflag(l)}<span class="lgo-n">${esc(LG_NAT[l])}</span></button>`).join("")}<p class="lgdd-0" hidden>${t("lg_none")}</p></div>
    <div class="lgdd-f"><button type="button" class="cta small" data-lgok>OK</button></div></div></div>
  <button type="button" class="tgl pf-tgl" data-lgv role="switch" aria-checked="${p.lgv !== false}"><span>${t("lgv")}</span><i><b></b></i></button>`;
const profRead = f => ({ bd: /^\d{4}-\d\d-\d\d$/.test(f.bd.value) ? f.bd.value : "", bdv: (f.querySelector('input[name="bdv"]:checked') || {}).value || "full", lg: [...f.querySelectorAll('[data-lgc][aria-pressed="true"]')].map(b => b.dataset.lgc), lgv: f.querySelector("[data-lgv]").getAttribute("aria-checked") === "true" });
function profBind(f, onChange) {
  const prev = () => { const p = profRead(f), el = f.querySelector("[data-bdprev]"); if (el) el.textContent = !p.bd ? t("bd_prev_empty") : p.bdv === "none" ? t("bd_prev_none") : t("bd_prev", fmtBd(p.bd.slice(5), p.bdv === "full" ? +p.bd.slice(0, 4) : 0)); if (onChange) onChange(); };
  const dd = f.querySelector(".lgdd"), pan = dd.querySelector(".lgdd-p"), btn = dd.querySelector("[data-lgdd]"), q = dd.querySelector("[data-lgq]");
  const showV = () => { const L = profRead(f).lg; dd.querySelector(".lgdd-v").innerHTML = L.length ? `<span class="lgdd-fl">${L.slice(0, 5).map(lflag).join("")}</span><span class="lgdd-t">${esc(L.map(l => LG_NAT[l]).join(", "))}</span>` : `<span class="lgdd-ph">${t("lg_pick")}</span>`; };
  const openDd = o => { pan.hidden = !o; btn.setAttribute("aria-expanded", o); if (o) { q.value = ""; filt(); setTimeout(() => q.focus(), 30); } };
  const filt = () => { const v = q.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); let n = 0; dd.querySelectorAll(".lgo").forEach(o => { const ok = !v || o.dataset.q.includes(v); o.hidden = !ok; n += ok; }); dd.querySelector(".lgdd-0").hidden = n > 0; };
  q.addEventListener("input", filt); q.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); const o = dd.querySelector(".lgo:not([hidden])"); if (o) o.click(); } if (e.key === "Escape") openDd(false); });
  document.addEventListener("click", e => { if (!dd.isConnected) return; if (!pan.hidden && !dd.contains(e.target)) openDd(false); });
  showV();
  f.addEventListener("click", e => { if (e.target.closest("[data-lgdd]")) { openDd(pan.hidden); return; } if (e.target.closest("[data-lgok]")) { openDd(false); return; }
    const b = e.target.closest("[data-lgc]"); if (b) { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.setAttribute("aria-selected", on); showV(); prev(); }
    const g = e.target.closest("[data-lgv]"); if (g) { g.setAttribute("aria-checked", g.getAttribute("aria-checked") !== "true"); prev(); } });
  f.addEventListener("input", e => { if (e.target.name === "bd" || e.target.name === "bdv") prev(); }); f.addEventListener("change", e => { if (e.target.name === "bdv") prev(); });
  prev();
}
const profSum = p => [p.bd ? fmtBd(p.bd.slice(5), p.bdv === "full" ? +p.bd.slice(0, 4) : 0) + (p.bdv === "none" ? " (" + t("bd_hidden") + ")" : "") : "", p.lg.length ? p.lg.map(l => LG_NAT[l]).join(", ") : ""].filter(Boolean).join(" · ");

/* Ma fiche : infos du verso + quiz « 2 vérités 1 mensonge » */
let ME_INFO = null;
const meRow = (grp, k, v) => `<div class="me-row" data-grp="${grp}"><div class="me-dd"><input type="hidden" class="me-sel" value="${k}"><button type="button" class="me-ddb" aria-haspopup="listbox" aria-label="${t("me_pick_q")}"><span>${t("fact_" + k)}</span><i></i></button><div class="me-ddl" role="listbox" hidden>${(grp === "gift" ? ME_GIFT : ME_KNOW).map(x => `<button type="button" role="option" class="me-ddo${x === k ? " on" : ""}" data-v="${x}">${t("fact_" + x)}<em>${t("ob_taken")}</em></button>`).join("")}</div></div><input class="me-val" maxlength="60" value="${esc(v || "")}" placeholder="${esc(t("me_ph_" + k))}"><button type="button" class="me-del" aria-label="${t("me_remove")}">✕</button></div>`;
function meForm(c) {
  const F = Object.fromEntries((CARDS[c.k].facts || []).filter(f => f && f.k).map(f => [f.k, loc(f.a)]));
  const Q = (QUIZ[c.k] && QUIZ[c.k].s && (QUIZ[c.k].s[LANG] || QUIZ[c.k].s.fr)) || ["", "", ""];
  return `<form id="f-me" class="panel me-panel form${myFacts() < 3 || !hasQuiz(c.k) ? " todo" : ""}">
    <h3>${t("me_title")}</h3><p class="hint left">${t("me_intro")}</p>
    ${qqBtn(c.k)}
    <h4 class="grp qq-or">${t("qq_or")}</h4>
    ${isAdmin() ? `${accOpen("post", ic("tools"), t("me_post_t"), false)}
      <div class="lgw" data-lg="fr"><label class="lgh">${t("ad_post")}${lgPills()}</label>${LANGS.map(l => `<input data-l="${l}" name="role_${l}" maxlength="60" value="${esc(trv(CARDS[c.k].role, l))}"${l === "fr" ? "" : ` placeholder="${t("ad_tr_ph", l.toUpperCase())}"`}>`).join("")}</div>
      <label>${t("ad_since")}<input name="since" type="date" value="${esc(okSince(CARDS[c.k].since) ? CARDS[c.k].since : "")}"></label>
      <button type="button" class="cta ghost small" data-mefull>${ic("pen")}${t("me_post_full")}</button>${accClose}` : ""}
    ${accOpen("prof", ic("cake"), t("prof_t"), false)}<div id="me-prof">${profFields(profFromCard(CARDS[c.k]))}</div>${accClose}
    ${accOpen("know", ic("user"), t("me_facts_t"), myFacts() < 3)}<span class="me-n" id="me-n" hidden></span>
    <div class="me-rows" id="me-know">${(() => { const done = ME_KNOW.filter(k => F[k]), rest = ME_KNOW.filter(k => !F[k]), rows = done.slice(); while (rows.length < 3 && rest.length) rows.push(rest.shift()); return rows.map(k => meRow("know", k, F[k] || "")).join(""); })()}</div>
    <button type="button" class="me-add" data-meadd="know">+ ${t("me_add_q")}</button>${accClose}
    ${accOpen("gift", ic("gift"), t("me_gift_t"), false)}<p class="hint left">${t("me_gift_p")}</p>
    <div class="me-rows" id="me-gift">${ME_GIFT.filter(k => F[k]).map(k => meRow("gift", k, F[k])).join("")}</div>
    <button type="button" class="me-add" data-meadd="gift">+ ${t("me_add_gift")}</button>${accClose}
    ${accOpen("quiz", ic("quiz"), t("me_quiz_t"), myFacts() >= 3 && !hasQuiz(c.k))}<p class="hint left">${t("me_quiz_p")}</p>
    <div id="me-lock"></div>
    ${[0, 1, 2].map(i => `<div class="me-q"><label>${t("me_q", i + 1)}<input name="q_${i}" maxlength="120" value="${esc(Q[i] || "")}"></label><label class="chk"><input type="radio" name="lie" value="${i}"> ${t("me_lie")}</label></div>`).join("")}${accClose}
    <button class="cta" id="me-save">${t("save")}</button></form>`;
}
function bindMe(c) {
  const f = $("#f-me"); if (!f) return;
  const rows = grp => [...f.querySelectorAll(`.me-row[data-grp="${grp}"]`)];
  const sync = () => { // une question ne peut être choisie qu'une fois ; boutons « ajouter » masqués quand tout est pris
    ["know", "gift"].forEach(grp => { const R = rows(grp), used = R.map(r => r.querySelector(".me-sel").value), all = grp === "gift" ? ME_GIFT : ME_KNOW;
      R.forEach(r => { const me = r.querySelector(".me-sel").value; [...r.querySelectorAll(".me-ddo")].forEach(o => { o.disabled = o.dataset.v !== me && used.includes(o.dataset.v); o.classList.toggle("on", o.dataset.v === me); o.setAttribute("aria-selected", o.dataset.v === me); }); });
      const add = f.querySelector(`[data-meadd="${grp}"]`); if (add) add.hidden = R.length >= all.length; });
    const n = [...f.querySelectorAll(".me-val")].filter(i => i.value.trim()).length, el = f.querySelector("#me-n"); if (!f.isConnected) return; if (el) { el.textContent = t("me_count", n); el.classList.toggle("ok", n >= 3); }
    const filled = grp => rows(grp).filter(r => r.querySelector(".me-val").value.trim()), labs = grp => filled(grp).map(r => t("fact_" + r.querySelector(".me-sel").value)).join(", ");
    const qn = [0, 1, 2].filter(i => f["q_" + i] && f["q_" + i].value.trim()).length, lie = !!f.querySelector('input[name="lie"]:checked');
    accRefresh(f, { know: () => [Math.min(3, filled("know").length), 3, labs("know") || t("acc_none")], gift: () => [filled("gift").length ? 1 : 0, 1, labs("gift") || t("acc_opt")], quiz: () => [qn + (lie ? 1 : 0), 4, t("acc_quiz_sum", qn, lie)],
      prof: () => { const p = profRead(f); return [(p.bd ? 1 : 0) + (p.lg.length ? 1 : 0), 2, profSum(p) || t("acc_opt")]; },
      ...(f.role_fr ? { post: () => { const r = f.role_fr.value.trim(), d = okSince(f.since.value) ? f.since.value : ""; return [[r, d].filter(Boolean).length, 2, [r, d ? fmtLong(d) : ""].filter(Boolean).join(" · ") || t("acc_none")]; } } : {}) });
  };
  f.addEventListener("input", sync); setTimeout(sync); profBind(f, () => setTimeout(sync));
  f.addEventListener("change", e => { const sel = e.target.closest(".me-sel"); if (sel) { sel.parentNode.querySelector(".me-val").placeholder = t("me_ph_" + sel.value); sync(); } });
  const closeDd = keep => f.querySelectorAll(".me-ddl").forEach(l => { if (l !== keep) l.hidden = true; });
  f.addEventListener("click", e => {
    const ddb = e.target.closest(".me-ddb");
    if (ddb) { const l = ddb.nextElementSibling; closeDd(l); l.hidden = !l.hidden; if (!l.hidden) { const on = l.querySelector(".on"); if (on) l.scrollTop = on.offsetTop - l.clientHeight / 2 + on.offsetHeight / 2; } return; }
    const ddo = e.target.closest(".me-ddo");
    if (ddo) { if (ddo.disabled) return; const r = ddo.closest(".me-row"), k = ddo.dataset.v; r.querySelector(".me-sel").value = k; r.querySelector(".me-ddb span").textContent = t("fact_" + k); r.querySelector(".me-val").placeholder = t("me_ph_" + k); closeDd(); sync(); r.querySelector(".me-val").focus(); return; }
    if (!e.target.closest(".me-dd")) closeDd();
    if (e.target.closest("[data-mefull]") && isAdmin()) { adCardSheet(c.k); return; }
    if (e.target.closest("[data-qqgo]")) { qqOpen(c.k); return; }
    const add = e.target.closest("[data-meadd]"), del = e.target.closest(".me-del");
    if (add) { const grp = add.dataset.meadd, used = rows(grp).map(r => r.querySelector(".me-sel").value), k = (grp === "gift" ? ME_GIFT : ME_KNOW).find(x => !used.includes(x)); if (k) { f.querySelector(grp === "gift" ? "#me-gift" : "#me-know").insertAdjacentHTML("beforeend", meRow(grp, k, "")); sync(); const inp = f.querySelector(`.me-row[data-grp="${grp}"]:last-child .me-val`); if (inp) inp.focus(); } }
    if (del) { del.closest(".me-row").remove(); sync(); }
  });
  sync();
  const apply = r => {
    if (r.prof) { $("#me-prof").innerHTML = profFields({ bd: "", bdv: "full", lg: [], lgv: true, ...r.prof }); profBind(f, () => setTimeout(sync)); sync(); }
    if (r.lie != null && f.lie[r.lie]) f.lie[r.lie].checked = true;
    if (r.played) { $("#me-lock").innerHTML = `<p class="hint left me-lock">${t("me_locked", r.played)}</p>`; f.querySelectorAll(".me-q input").forEach(i => { i.disabled = true; }); }
  };
  if (ME_INFO && ME_INFO.card === c.k) apply(ME_INFO);
  else call("myCard").then(r => { ME_INFO = r; if ($("#f-me") === f) apply(r); }).catch(() => {});
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const facts = Object.fromEntries(ME_KEYS.map(k => [k, ""])); f.querySelectorAll(".me-row").forEach(r => { const k = r.querySelector(".me-sel").value, v = r.querySelector(".me-val").value.trim(); if (v) facts[k] = v; });
    const s = [0, 1, 2].map(i => f["q_" + i].value.trim()), lie = f.lie.value;
    if (s.some(Boolean) && (!s.every(Boolean) || lie === "")) { toast(t("me_quiz_bad")); return; }
    const b = $("#me-save"); b.disabled = true;
    try { await call("myCard", { action: "save", facts, quiz: { s, lie: lie === "" ? null : +lie }, prof: profRead(f) }); ME_INFO = null;
      if (isAdmin() && f.role_fr) { const cd = CARDS[c.k] || {}, since = okSince(f.since.value) ? f.since.value : null, yr = since ? +since.slice(0, 4) : (cd.yr || null);
        await db.ref(`cards/${c.k}`).update({ role: tri(f.role_fr.value.trim(), f.role_en.value.trim(), f.role_de.value.trim()), since, yr, ...(cd.rf || (cd.fam || "e") !== "e" ? {} : { r: rarOf(yr) }) }); }
      toast(t("saved")); }
    catch (er) { toast(/locked/.test(er.message || "") ? t("me_locked", 1) : /min3/.test(er.message || "") ? t("me_min3") : t("err_generic")); }
    b.disabled = false;
  });
}

/* « Réponds en 1 minute » : une question à la fois, idées tirées des réponses des collègues, enregistrement à chaque réponse */
/* « Réponds en 1 minute » : nombre de questions répondues sur le total ; bouton grisé quand tout est rempli */
const qqCount = k => { const F = new Set(((CARDS[k] || {}).facts || []).filter(f => f && f.k && loc(f.a)).map(f => f.k)), all = [...new Set(ME_KNOW.concat(ME_GIFT))]; return [all.filter(x => F.has(x)).length, all.length]; };
function qqBtn(k) {
  const [d, n] = qqCount(k), full = d >= n;
  return `<button type="button" class="qq-go${full ? " all" : ""}" data-qqgo${full ? " disabled" : ""}><span class="qq-ring" style="--p:${Math.round(d / (n || 1) * 100)}"><b>${d}/${n}</b></span><span class="qq-t"><b>${t("qq_go")}</b><small>${full ? t("qq_all") : myFacts() >= 3 ? t("qq_go_more") : t("qq_go_h", 3 - myFacts())}</small></span>${full ? "" : ic("chev")}</button>`;
}
function qqOpen(k) {
  const cur = () => Object.fromEntries((CARDS[k].facts || []).filter(f => f && f.k && loc(f.a)).map(f => [f.k, loc(f.a)]));
  const have = cur(), keys = ["dreamcar", "dish", "talent", "movie", "holiday", "song", "sport", "hobby", "firstcar", "color", "pet", "season", "nickname"].filter(x => ME_KNOW.includes(x) && !have[x]).concat(ME_KNOW.filter(x => !have[x]), ME_GIFT.filter(x => !have[x])).filter((x, i, a) => a.indexOf(x) === i);
  if (!keys.length) { toast(t("qq_all")); return; }
  const ideas = q => { const n = {}; ALL.forEach(c => { if (c.k === k) return; ((CARDS[c.k] || {}).facts || []).forEach(f => { if (f && f.k === q) { const a = loc(f.a); if (a && a.length <= 28) n[a] = (n[a] || 0) + 1; } }); }); return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]); };
  const w = document.createElement("div"); w.className = "ob qq"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.innerHTML = `<div class="ob-pop"></div>`; ($("#app") || document.body).appendChild(w); lockScroll(true);
  const pop = w.firstChild, mine = { ...have }; let i = 0, got = 0, rew = false, busy = false;
  const close = () => { w.remove(); lockScroll(false); if (TAB === "account") renderAccount(); };
  const draw = () => {
    const n0 = Object.keys(mine).filter(x => ME_KNOW.includes(x) || ME_GIFT.includes(x)).length;
    if (i >= keys.length) { pop.innerHTML = `<div class="ob-scr mid"><p class="ob-kick">${t("me_title")}</p><h2>${t("qq_done_t")}</h2><p class="ob-big">${t("qq_done", got)}</p><p class="ob-sub">${t("qq_done_h")}</p><button class="ob-btn" data-qqx>${t("qq_end")}</button></div>`; return; }
    const q = keys[i], id = ideas(q);
    pop.innerHTML = `<div class="ob-scr qq-s"><div class="qq-top"><div class="qq-bar"><i style="width:${i / keys.length * 100}%"></i></div><small>${i + 1}/${keys.length}</small><button class="qq-x" data-qqx aria-label="${t("qq_close")}">${ic("x")}</button></div>
      ${rew ? `<p class="qq-rew ok">${t("qq_rew")}</p>` : n0 < 3 ? `<p class="qq-rew">${t("qq_left", 3 - n0)}</p>` : ""}
      <p class="ob-kick">${ME_GIFT.includes(q) ? t("me_gift_t") : t("me_facts_t")}</p><h2>${esc(t("fact_" + q))}</h2>
      <input class="qq-in" maxlength="60" placeholder="${esc(t("me_ph_" + q))}" aria-label="${esc(t("fact_" + q))}">
      ${id.length ? `<small class="qq-lab">${t("qq_ideas")}</small><div class="qq-ideas">${id.map(x => `<button type="button" class="qq-chip" data-qqi="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
      <div class="qq-nav"><button class="ob-link" data-qqskip>${t("qq_skip")}</button><button class="ob-btn" data-qqnext>${i === keys.length - 1 ? t("qq_end") : t("qq_next")}</button></div><small class="qq-auto">${t("qq_auto")}</small></div>`;
    rew = false; const inp = pop.querySelector(".qq-in"); setTimeout(() => inp.focus(), 50); inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); pop.querySelector("[data-qqnext]").click(); } });
  };
  pop.addEventListener("click", async e => {
    if (e.target.closest("[data-qqx]")) return close();
    const id = e.target.closest("[data-qqi]"); if (id) { pop.querySelector(".qq-in").value = id.dataset.qqi; return; }
    if (e.target.closest("[data-qqskip]")) { i++; return draw(); }
    if (e.target.closest("[data-qqnext]") && !busy) {
      const v = pop.querySelector(".qq-in").value.trim();
      if (v) { busy = true; const before = Object.keys(mine).length, facts = Object.fromEntries(ME_KEYS.map(x => [x, ""])); Object.assign(facts, mine, { [keys[i]]: v });
        try { await call("myCard", { action: "save", facts }); mine[keys[i]] = v; got++; if (before < 3 && before + 1 >= 3) rew = true; } catch (er) { toast(t("err_generic")); busy = false; return; }
        busy = false; }
      i++; draw();
    }
  });
  draw();
}

/* ═════════ PREMIÈRE CONNEXION : quiz obligatoire, ta carte, +2 cartes avec 3 infos ═════════ */
let OB = null, WELCOME = null; // WELCOME : feuille de bienvenue, ouverte après l'écran d'autorisations
const needOb = () => !!(UID && ACC && ACC.card && BYK[ACC.card] && LOADED.has("quiz") && LOADED.has("cards") && !hasQuiz(ACC.card));
function maybeOb() { if (!OB && needOb()) openOb(); }
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function openOb() {
  if (OB || !ACC || !ACC.card || !BYK[ACC.card]) return;
  const have = Object.fromEntries((CARDS[ACC.card].facts || []).filter(f => f && f.k).map(f => [f.k, loc(f.a)]));
  const pref = ["dreamcar", "talent", "song", "holiday", "dish", "hobby"].concat(ME_KNOW).filter((k, i, a) => a.indexOf(k) === i && !have[k]);
  const w = document.createElement("div"); w.className = "ob"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="ob-pop"></div>`; ($("#app") || document.body).appendChild(w);
  OB = { w, pop: w.firstChild, ans: ["", "", ""], ex: pref.slice(0, 3).map(k => [k, ""]), have, ideas: shuf(t("ob_ideas")), ii: 0, cur: "hello", busy: false, edit: 0 };
  lockScroll(true);
  w.addEventListener("input", obInput); w.addEventListener("click", obClick); w.addEventListener("keydown", obKey);
  obGo("hello");
}
const obBar = i => `<div class="ob-bar">${[0, 1, 2].map(k => `<i class="${k < i ? "on" : k === i ? "cur" : ""}"></i>`).join("")}</div>`;
function obGo(s) {
  const O = OB; if (!O) return; O.cur = s;
  const me = BYK[ACC.card], ps = esc((ACC.pseudo || "").split(" ")[0] || "");
  let h;
  if (s === "hello") h = `<div class="ob-scr mid"><h2>${t("ob_hello", ps)}</h2><p class="ob-big">${t("ob_lead")}</p><p class="ob-sub">${t("ob_sub")}</p><button class="ob-btn" data-ob="t0">${t("ob_start")}</button></div>`;
  else if (s[0] === "t") { const i = +s[1]; h = `<div class="ob-scr"><div class="ob-top"><button class="ob-back" data-ob="${i ? "t" + (i - 1) : "hello"}" aria-label="${t("ob_back")}">${ic("back")}</button>${obBar(i)}</div><p class="ob-kick">${t("ob_k", i)}</p><h3>${t("ob_q", i)}</h3><textarea class="ob-in" rows="3" maxlength="120" placeholder="${esc(t("ob_ph", i))}">${esc(O.ans[i])}</textarea><button class="ob-idea" data-idea>${t("ob_idea")}</button><div class="ob-grow"></div><button class="ob-btn" data-next${O.ans[i].trim() ? "" : " disabled"}>${i < 2 ? t("ob_next") : t("ob_vq")}</button></div>`; }
  else if (s === "card") { const full = myFacts() >= 3; h = `<div class="ob-scr mid"><div class="ob-rays"></div><p class="ob-kick">${t("ob_savedk")}</p><h2 class="sm">${t("ob_card")}</h2><div class="ob-card wo-card" data-obflip>${cardHTML(me)}${flipHint()}</div>${phToggle("wo-ph")}<span class="ob-badge">${t("ob_n", packN())}</span><button class="ob-btn" data-ob="${full ? "play" : "more"}">${full ? t("ob_go") : t("ob_cont")}</button></div>`; }
  else if (s === "more") h = `<div class="ob-scr"><h2 class="sm">${t("ob_more_t")}</h2><p class="ob-big">${t("ob_more_p")}</p><p class="ob-sub">${t("ob_more_s")}</p><p class="ob-kick">${t("ob_back_k")}</p><div class="ob-b2"><div class="ob-bh"><b>${esc(me.n)}</b><small>${t("ob_back_s")}</small></div>${[0, 1, 2].map(obLine).join("")}</div><div class="ob-grow"></div><button class="ob-btn ob-prog" data-xval></button><button class="ob-link" data-ob="skip">${t("ob_later")}</button></div>
    <div class="ob-shbg" data-shclose></div><div class="ob-sh"><div class="ob-dd"><button class="ob-ddb" data-dd aria-haspopup="listbox"><small>${t("ob_yourq")}</small><span></span><i></i></button><div class="ob-ddl" role="listbox" hidden></div></div><input class="ob-sin" maxlength="60"><div class="ob-shr"><button class="ob-btn" data-shok>OK</button></div></div>`;
  else if (s === "done") h = `<div class="ob-scr mid"><div class="ob-rays"></div><h2>${t("ob_bravo")}</h2><p class="ob-big">${t("ob_bravo_p", CFG.packSize, CFG.packSize * CFG.packsPerDay)}</p><p class="ob-sub">${t("ob_edit")}</p><button class="ob-btn" data-ob="play">${t("ob_go")}</button></div>`;
  else if (s === "skip") h = `<div class="ob-scr mid"><h2 class="sm">${t("ob_skip_t")}</h2><p class="ob-big">${t("ob_skip_p")}</p><span class="ob-badge">${t("ob_n", packN())}</span><button class="ob-btn" data-ob="tour">${t("ob_show")}</button><button class="ob-link" data-ob="play">${t("ob_go")}</button></div>`;
  O.pop.innerHTML = h; O.pop.classList.remove("sh-open");
  if (s === "more") obProg();
  const inp = O.pop.querySelector(".ob-in"); if (inp) { inp.focus({ preventScroll: true }); const l = inp.value.length; try { inp.setSelectionRange(l, l); } catch (e) {} }
}
const obAvail = () => ME_KNOW.filter(q => !OB.have[q]);
const obLine = i => { const [k, v] = OB.ex[i]; return `<button class="ob-bl${v ? " done" : ""}" data-l="${i}"><small>${t("fact_" + k)}</small><span>${v ? esc(v) : t("ob_tap")}</span></button>`; };
function obProg() { const n = OB.ex.filter(e => e[1]).length, b = OB.pop.querySelector("[data-xval]"); if (!b) return; b.disabled = n < 3; b.style.setProperty("--p", n / 3 * 100 + "%"); b.textContent = n < 3 ? t("ob_left", 3 - n) : t("ob_unlock"); }
function obPick(i) { const O = OB, sh = O.pop.querySelector(".ob-sh"), k = O.ex[i][0]; sh.querySelector(".ob-ddb span").textContent = t("fact_" + k); const l = sh.querySelector(".ob-ddl"); l.hidden = true; l.innerHTML = obAvail().map(q => { const used = O.ex.some((e, j) => j !== i && e[0] === q); return `<button class="ob-ddo${q === k ? " on" : ""}" role="option" aria-selected="${q === k}" data-q="${q}"${used ? " disabled" : ""}>${t("fact_" + q)}${used ? `<em>${t("ob_taken")}</em>` : ""}</button>`; }).join(""); sh.querySelector(".ob-sin").placeholder = t("me_ph_" + k); }
function obOpen(i) { const O = OB; O.edit = i; obPick(i); const inp = O.pop.querySelector(".ob-sin"); inp.value = O.ex[i][1]; O.pop.classList.add("sh-open"); setTimeout(() => inp.focus({ preventScroll: true }), 250); }
function obShOk() { const O = OB, i = O.edit; O.ex[i][1] = O.pop.querySelector(".ob-sin").value.trim(); O.pop.classList.remove("sh-open"); O.pop.querySelector(`[data-l="${i}"]`).outerHTML = obLine(i); obProg(); }
async function obSaveFacts() {
  const O = OB; if (O.busy) return; const facts = Object.assign({}, O.have); O.ex.forEach(([k, v]) => { if (v.trim()) facts[k] = v.trim(); });
  O.busy = true;
  try { await call("myCard", { action: "save", facts }); O.busy = false; obGo("done"); }
  catch (er) { O.busy = false; toast(errMsg(er)); }
}
function obVal(v) { const O = OB, i = +O.cur[1]; if (O.cur[0] === "t") O.ans[i] = v; else O.ex[i][1] = v; const b = O.pop.querySelector("[data-next]"); if (b) b.disabled = !v.trim(); }
function obInput(e) { if (e.target.matches(".ob-in")) obVal(e.target.value); }
function obKey(e) { if (e.key === "Enter" && !e.shiftKey && e.target.matches(".ob-in")) { e.preventDefault(); if (e.target.value.trim()) obNext(); } if (e.key === "Enter" && e.target.matches(".ob-sin")) { e.preventDefault(); obShOk(); } }
async function obNext() {
  const O = OB; if (!O || O.busy) return; const i = +O.cur[1];
  if (O.cur[0] === "t") {
    if (i < 2) return obGo("t" + (i + 1));
    const order = shuf([0, 1, 2]); // on mélange : le mensonge n'est pas toujours le 3e
    O.busy = true;
    try { await call("myCard", { action: "save", quiz: { s: order.map(k => O.ans[k].trim()), lie: order.indexOf(2) } }); ME_INFO = null; db.ref(`accounts/${UID}/giftSeen`).set(true).catch(() => {}); O.busy = false; obGo("card"); }
    catch (er) { O.busy = false; toast(errMsg(er)); }
    return;
  }
}
function obClose() { if (!OB) return; OB.w.remove(); OB = null; lockScroll(false); go("home"); try { if (!localStorage.getItem("acl_pushask")) setTimeout(() => pushAsk(true), 900); } catch (e) {} }
function obClick(e) {
  const O = OB; if (!O) return;
  const n = e.target.closest("[data-ob]");
  if (n) { const s = n.dataset.ob; if (s === "play") return obClose(); if (s === "tour") { obClose(); return obTour(); } return obGo(s); }
  const b = e.target.closest("[data-next]"); if (b && !b.disabled) return obNext();
  const fl = e.target.closest("[data-obflip] .card"); if (fl) { fl.classList.toggle("flipped"); hydratePhotos(fl); return flipDone(); }
  const l = e.target.closest("[data-l]"); if (l) return obOpen(+l.dataset.l);
  if (e.target.closest("[data-dd]")) { const dl = O.pop.querySelector(".ob-ddl"); dl.hidden = !dl.hidden; if (!dl.hidden) { const on = dl.querySelector(".on"); if (on) dl.scrollTop = on.offsetTop - dl.clientHeight / 2 + on.offsetHeight / 2; } return; }
  if (e.target.closest("[data-shclose]")) return O.pop.classList.remove("sh-open");
  if (e.target.closest("[data-shok]")) return obShOk();
  const xv = e.target.closest("[data-xval]"); if (xv && !xv.disabled) return obSaveFacts();
  if (e.target.closest("[data-idea]")) { const inp = O.pop.querySelector(".ob-in"); inp.value = O.ideas[O.ii++ % O.ideas.length]; obVal(inp.value); inp.focus(); const l = inp.value.length; try { inp.setSelectionRange(l, l); } catch (er) {} return; }
  const c = e.target.closest("[data-q]");
  if (c && !c.disabled) { O.ex[O.edit][0] = c.dataset.q; obPick(O.edit); O.pop.querySelector(".ob-sin").focus(); }
}
function obTour() { // montre où se trouve « Mon compte » : doigt sur l'avatar, ouverture du menu, « Mon compte » mis en avant
  const f = document.createElement("div"); f.className = "ob-finger"; f.innerHTML = `<svg viewBox="0 0 48 48"><path d="M18 44c-3-4-9-11-10-14-1-2 1-4 3-3l5 4V8a3 3 0 0 1 6 0v14l2-1a3 3 0 0 1 5 1l2-1a3 3 0 0 1 5 1l1 0a3 3 0 0 1 4 3v8c0 6-3 9-5 12z" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg><b></b>`;
  document.body.appendChild(f);
  const to = (el, txt) => { if (!el) return; const r = el.getBoundingClientRect(); f.style.left = r.left + r.width / 2 + "px"; f.style.top = r.top + r.height * .6 + "px"; f.querySelector("b").textContent = txt; };
  const tap = () => { f.classList.add("tap"); setTimeout(() => f.classList.remove("tap"), 200); };
  f.style.left = innerWidth / 2 + "px"; f.style.top = innerHeight * .6 + "px";
  setTimeout(() => to($("#me-btn"), t("ob_tip_av")), 300);
  setTimeout(() => { tap(); const m = $("#me-menu"); if (m) m.hidden = false; }, 1500);
  setTimeout(() => { const a = $('#me-menu [data-go="account"]'); if (a) a.classList.add("ob-hl"); to(a, t("ob_tip_acc")); }, 2000);
  setTimeout(tap, 3000);
  setTimeout(() => { f.remove(); const m = $("#me-menu"); if (m) m.hidden = true; document.querySelectorAll(".ob-hl").forEach(x => x.classList.remove("ob-hl")); toast(t("ob_ready")); }, 4300);
}

/* ═════════ AIDE ═════════ */
/* ═════════ aide illustrée : mini-téléphone animé qui montre où aller et où toucher ═════════ */
// repères en % de l'écran du mini-téléphone (162 × 294 px)
const HDX = { av: [90.7, 5.8], bell: [63.6, 5.8], qr: [77.2, 5.8], qrb: [50, 63], home: [13, 91.2], album: [31.5, 91.2], fab: [50, 89], quiz: [68.5, 91.2], trade: [87, 91.2],
  m0: [65.4, 22.8], m1: [65.4, 29.6], m2: [65.4, 36.4], row0: [50, 26.2], card0: [20.4, 29.3], pack: [50, 44.2], qbox: [50, 70.7], face3: [66, 48.3], prop: [71.6, 57.4] };
const hdLn = (w, cls = "") => `<i class="hx-ln ${cls}" style="width:${w}%"></i>`;
const hdTitle = txt => `<b class="hx-tt">${esc(txt)}</b>`;
const hdMini = (cls = "") => `<span class="hx-mc ${cls}"></span>`;
const HDS = {
  home: (lvl = "") => `${hdTitle(t("hello2", "").replace(/<br>/g, " ").replace(/\s+!/, " !"))}
    <div class="hx-bx" style="top:22px;height:24px"><em class="hx-gem">5</em><i class="hx-bar${lvl}"><u></u></i></div>
    <div class="hx-bx y" style="top:54px;height:24px">${hdLn(46, "k c")}</div>
    <div class="hx-bx" style="top:86px;height:50px">${hdMini("big")}<span class="hx-col">${hdLn(40, "k")}${hdLn(64)}${hdLn(52, "y")}</span></div>
    <div class="hx-bx b" style="top:144px;height:52px"><span class="hx-ic">${ic("quiz")}</span><span class="hx-col">${hdLn(70, "k")}${hdLn(50)}</span></div>`,
  menu: on => `<div class="hx-dim"></div><div class="hx-menu"><b>${esc((ACC && ACC.pseudo) || "Camille")}</b>${[["user", "tab_account"], ["rank", "tab_rank"], ["ach", "tab_ach"], ["help", "tab_help"]].map(([i, k], j) => `<span class="${j === on ? "on" : ""}">${ic(i)}${t(k)}</span>`).join("")}</div>`,
  notif: () => `<div class="hx-menu nt">${[["pack", 60], ["quiz", 72], ["trade", 54]].map(([i, w]) => `<span>${ic(i)}<span class="hx-col">${hdLn(w, "k")}${hdLn(w - 20)}</span></span>`).join("")}</div>`,
  grid: () => `${hdTitle(t("tab_album"))}<div class="hx-grid">${[1, 1, 0, 1, 0, 1].map(o => hdMini(o ? "" : "e")).join("")}</div>`,
  big: () => `<div class="hx-dim k"></div><div class="hx-big"><div class="hx-fl"><span class="f"><em>ACL</em><b>BM</b></span><span class="b">${hdLn(60, "k")}${hdLn(80)}${hdLn(70)}${hdLn(50, "k")}${hdLn(76)}</span></div></div>`,
  qlist: () => `${hdTitle(t("tab_quiz"))}${[0, 1, 2].map(i => `<div class="hx-row" style="top:${22 + i * 40}px">${hdMini("sm")}<span class="hx-col">${hdLn(66, "k")}${hdLn(40)}</span><i class="hx-dot"></i></div>`).join("")}`,
  qplay: () => `<div class="hx-sheet">${hdMini("sm c")}${hdLn(56, "k c")}${[0, 1, 2].map(i => `<span class="hx-opt${i === 1 ? " pick" : ""}">${"ABC"[i]}${hdLn(60 - i * 8)}</span>`).join("")}</div>`,
  trades: () => `<b class="hx-lb" style="top:4px">${ic("trade")}${t("tr_deals")}</b><div class="hx-deal"><div class="hx-dh"><span class="hx-av">BM</span><span class="hx-col">${hdLn(56, "k")}${hdLn(74)}</span></div>
    <div class="hx-dl"><span><small>${t("tr_in_s")}</small>${hdMini("sm")}</span><span><small>${t("tr_out_s")}</small>${hdMini("sm")}</span></div><div class="hx-da"><i class="g">${t("tr_edit")}</i><i class="k">${t("tr_propose")}</i></div></div>`,
  tsent: () => `${HDS.trades()}<span class="hx-toast">${ic("check")}${esc(t("tr_sent_ok", "BM"))}</span>`,
  pack: () => `<div class="hx-dim k"></div><div class="hx-pack"><em>ACL</em></div>`,
  sig: () => `<div class="hx-dim k"></div><div class="hx-sig"><span class="hx-sc"><em>ACL</em><b>BM</b><svg viewBox="0 0 60 30" aria-hidden="true"><path pathLength="1" d="M4 22c6-14 10-16 11-10s-3 10 1 8 7-14 10-12-2 12 2 11 6-9 9-8 0 8 4 7 6-5 9-6l6-1"/></svg></span><i class="hx-sok">✍ ${esc(t("sig_done"))}</i></div>`,
  qr: () => `${hdTitle(t("meet_t"))}<div class="hx-qr"><i></i></div><div class="hx-mg">${[1, 0, 0].map(o => `<i class="${o ? "on" : ""}"></i>`).join("")}<b>1/3</b></div><span class="hx-scan">${ic("qr")}${esc(t("fp_scan"))}</span>`,
  fan: () => `<div class="hx-dim k"></div><div class="hx-fan">${hdMini("a")}${hdMini("b")}${hdMini("c")}</div>`,
  acc: kind => `${hdTitle(t("tab_account"))}<div class="hx-acc">${hdMini("sm")}<span class="hx-col">${hdLn(60, "k")}${hdLn(40)}</span></div>
    ${kind === "quiz" ? [0, 1, 2].map(i => `<span class="hx-in${i === 2 ? " lie" : ""}" style="top:${86 + i * 32}px">${hdLn(64 - i * 10)}</span>`).join("")
      : kind === "fiche" ? [0, 1].map(i => `<span class="hx-sel" style="top:${80 + i * 56}px">${hdLn(56, "k")}</span><span class="hx-in" style="top:${104 + i * 56}px">${hdLn(48)}</span>`).join("")
      : `<span class="hx-in" style="top:86px">${hdLn(40)}</span><span class="hx-flags" style="top:124px"><i class="on"></i><i></i><i></i></span><span class="hx-in" style="top:160px">${hdLn(30)}</span>`}`,
  rank: () => `${hdTitle(t("tab_rank"))}${[0, 1, 2, 3].map(i => `<div class="hx-row${i === 3 ? " me" : ""}" style="top:${22 + i * 40}px"><i class="hx-pos p${i + 1}">${i + 1}</i><span class="hx-av">${["BM", "LS", "OK", "CM"][i]}</span><span class="hx-col">${hdLn(56, "k")}${hdLn(40)}</span></div>`).join("")}`,
  ach: () => `${hdTitle(t("tab_ach"))}<div class="hx-badges">${[1, 1, 0, 1, 0, 0, 1, 0, 0].map(o => `<span class="${o ? "on" : ""}">${ic(o ? "star" : "lock")}</span>`).join("")}</div>`,
  faces: on => `<div class="hx-bx b" style="top:4px;height:30px"><span class="hx-ic">${ic("quiz")}</span><span class="hx-col">${hdLn(70, "k")}${hdLn(46)}</span></div><div class="hx-faces">${["BM", "LS", "OK", "CW"].map((x, i) => `<span class="${on && i === 3 ? "on" : ""}">${x}</span>`).join("")}</div>${on ? `<em class="hx-pt">+1</em>` : ""}`
};
// chaque rubrique de l'aide, dans l'ordre : écran de départ, 1er toucher → écran 2, 2e toucher → écran 3
const hdDemos = () => [
  { a: "av", l2: HDS.home() + HDS.menu(0), b: "m0", l3: HDS.acc("quiz") },   // le principe : écrire son quiz
  { a: "fab", l2: HDS.pack(), b: "pack", l3: HDS.fan() },                     // les paquets
  { a: "av", l2: HDS.home() + HDS.menu(0), b: "m0", l3: HDS.acc("fiche") },  // ta carte et ta fiche
  { a: "album", l2: HDS.grid(), b: "card0", l3: HDS.grid() + HDS.big() },     // l'album : agrandir puis retourner
  { a: "quiz", l2: HDS.qlist(), b: "row0", l3: HDS.qlist() + HDS.qplay() },   // les quiz
  { a: "trade", l2: HDS.trades(), b: "prop", l3: HDS.tsent() },               // les échanges
  { a: "home", l2: HDS.home(" fill") },                                       // niveau et défis
  { a: "av", l2: HDS.home() + HDS.menu(1), b: "m1", l3: HDS.rank() },        // les classements
  { a: "av", l2: HDS.home() + HDS.menu(2), b: "m2", l3: HDS.ach() },         // les hauts faits
  { a: "qbox", l2: HDS.faces(false), b: "face3", l3: HDS.faces(true) },       // les rendez-vous : la question du jour
  { a: "bell", l2: HDS.home() + HDS.notif() },                                // les notifications
  { a: "av", l2: HDS.home() + HDS.menu(0), b: "m0", l3: HDS.acc("me") }      // mon compte
];
function hdPhone(d) {
  const [x1, y1] = HDX[d.a], [x2, y2] = HDX[d.b || d.a], bar = ["home", "album", "pack", "quiz", "trade"];
  return `<div class="hx-w"><div class="hx${d.b ? "" : " one"}" aria-hidden="true" style="--x1:${x1}%;--y1:${y1}%;--x2:${x2}%;--y2:${y2}%">
    <div class="hx-top"><img src="logo.png" alt=""><span class="hb">${ic("bell")}</span><span class="hb">${ic(d.qr ? "qr" : "help")}</span><span class="hb av">${esc(ini((ACC && ACC.pseudo) || "C"))}</span></div>
    <div class="hx-l l1">${HDS.home()}</div><div class="hx-l l2">${d.l2}</div>${d.b ? `<div class="hx-l l3">${d.l3}</div>` : ""}
    <div class="hx-nav">${bar.map(n => `<span class="${n === "pack" ? "fab" : ""}">${ic(n)}</span>`).join("")}</div>
    <span class="hx-f"></span></div><small class="hx-cap">${t("hd_tap")}</small></div>`;
}
/* ═════════ PREMIERS PAS : 5 étapes animées (où trouver + principe en 3 mots) ; l'animation tourne en boucle, on avance à la main ═════════ */
const FP_D = 7000;
const fpSteps = () => [
  { d: { a: "fab", l2: HDS.pack(), b: "pack", l3: HDS.fan() } },
  { d: { a: "album", l2: HDS.grid(), b: "card0", l3: HDS.grid() + HDS.big() } },
  { d: { a: "quiz", l2: HDS.qlist(), b: "row0", l3: HDS.qlist() + HDS.qplay() } },
  { d: { a: "qr", qr: 1, l2: HDS.qr(), b: "qrb", l3: HDS.sig() } },
  { d: { a: "trade", l2: HDS.trades(), b: "prop", l3: HDS.tsent() } }
].map((x, i) => ({ ...x, ...t("fp_s")[i] }));
let FP = null;
function fpOpen() {
  if (FP) return;
  const w = document.createElement("div"); w.className = "fp"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", t("fp_btn"));
  ($("#app") || document.body).appendChild(w); lockScroll(true);
  FP = { w, i: 0, tm: 0, S: fpSteps() };
  w.addEventListener("click", e => { const b = e.target.closest("[data-fp]"); if (!b) return; const a = b.dataset.fp; if (a === "x") fpClose(); else if (a === "n") fpGo(FP.i + 1); else if (a === "p") fpGo(FP.i - 1); else fpGo(+a); });
  document.addEventListener("keydown", fpKey);
  fpGo(0);
}
function fpKey(e) { if (!FP) return; if (e.key === "Escape") fpClose(); else if (e.key === "ArrowRight") fpGo(FP.i + 1); else if (e.key === "ArrowLeft") fpGo(FP.i - 1); }
function fpGo(i) {
  const F = FP; if (!F) return; clearTimeout(F.tm);
  if (i >= F.S.length) return fpClose(true); F.i = i = Math.max(0, i);
  const s = F.S[i], last = i === F.S.length - 1;
  F.w.innerHTML = `<div class="fp-pop">
    <div class="fp-top"><div class="fp-bars">${F.S.map((_, j) => `<button type="button" data-fp="${j}" class="${j < i ? "on" : j === i ? "cur" : ""}" aria-label="${j + 1}"><i></i></button>`).join("")}</div><button type="button" class="fp-x" data-fp="x" aria-label="${t("fp_quit")}">×</button></div>
    <div class="fp-ph" style="--d:${FP_D}ms">${hdPhone(s.d)}</div>
    <p class="fp-k">${t("fp_n", i + 1, F.S.length)}</p><h2 class="fp-t">${esc(s.t)}</h2>
    <p class="fp-w"><b>${t("fp_where")}</b>${esc(s.w)}</p>
    <div class="fp-kw">${s.k.map((k, j) => `<span style="--i:${j}">${esc(k)}</span>`).join("")}</div>
    <div class="fp-act"><button type="button" class="fp-q" data-fp="x">${t("fp_quit")}</button><button type="button" class="cta fp-n" data-fp="n">${last ? t("fp_go") : t("fp_next")}</button></div></div>`;
}
function fpClose(done) {
  if (!FP) return; clearTimeout(FP.tm); FP.w.remove(); FP = null; lockScroll(false); document.removeEventListener("keydown", fpKey);
  if (done) toast(t("ob_ready"));
}
function renderHelp() {
  const W = CFG.weights || DEF.weights, tw = RARS.reduce((s, r) => s + (W[r] || 0) * ALL.filter(c => c.r === r).length, 0) || 1;
  const odds = RARS.map(r => { const n = ALL.filter(c => c.r === r).length; return `<div class="odd r-${r}"><span class="dot"></span><b>${RL(r)}</b><small>${t("rar_desc_" + r)}</small><em>${n ? (n * (W[r] || 0) / tw * 100).toFixed(1).replace(".", LANG === "en" ? "." : ",") + " %" : "—"}</em></div>`; }).join("");
  $("#view").innerHTML = `<div class="help-h">${pageHead(t("tab_help"), t("help_intro"))}${mascot("detective", "m-help")}</div>
    <button type="button" class="fp-btn" data-fpopen><span class="fp-play">${ic("star")}</span><span><b>${t("fp_btn")}</b><small>${t("fp_btn_s")}</small></span><i aria-hidden="true">›</i></button>
    <div class="help">${t("help_html", { ...CFG, admin: isAdmin() })}
      <details class="hq" open><summary>${t("help_rar_t")}</summary><p>${t("help_rar_p")}</p><div class="odds-grid">${odds}</div></details>
      <details class="hq"><summary>${t("help_install_t")}</summary>${t("help_install_p")}</details>
    </div>
    <p class="ver help-ver">ACL d'Kollek' · ${VERSION}</p>`;
  const EMO = ["🎯", "🎁", "🙋", "📒", "❓", "🔄", "🔥", "🏆", "🏅", "📅", "🔔", "👤", "✨", "📱"], D = [...document.querySelectorAll("#view .hq")], DM = hdDemos();
  D.forEach((d, i) => { const sm = d.querySelector("summary"); if (DM[i] && i < 12) sm.insertAdjacentHTML("afterend", hdPhone(DM[i])); sm.innerHTML = `<span class="emo" aria-hidden="true">${EMO[i] || "💡"}</span>` + sm.innerHTML.replace(/^\s*(❓|\p{Extended_Pictographic})\uFE0F?\s*/u, ""); d.open = i === 0;
    d.addEventListener("toggle", () => { if (d.open) D.forEach(o => { if (o !== d) o.open = false; }); }); });
}

/* ═════════ ADMINISTRATION ═════════ */
let AD = "home", EDIT = null;
function renderAdmin() {
  if (!isAdmin()) { go("packs"); return; }
  if (!REFS.some(r => r.key === "accounts")) watch("accounts", "accounts", v => { ACCOUNTS = v || {}; });
  const L = { users: t("ad_people"), cards: t("ad_cards"), secs: t("ad_secs"), tr: t("trl_t"), data: t("tab_data"), cfg: t("ad_cfg"), arch: t("arch_t") };
  if (AD === "home" || !L[AD]) { AD = "home"; $("#view").innerHTML = `${pageHead(t("tab_admin"))}${adHome()}`; return; }
  $("#view").innerHTML = `<div class="scr-h${HD_ART[TAB] ? " has-art" : ""}"><button class="sq-back" data-ad="home" aria-label="${t("ad_home")}">${ic("back")}</button><h1>${L[AD]}</h1><span></span>${hdArt(TAB)}</div><div id="ad-body"></div>`;
  ({ users: adUsers, cards: adCards, secs: adSecs, tr: adTr, data: adData, cfg: adCfg, arch: () => { $("#ad-body").innerHTML = archHTML(); bindArch(); } }[AD])();
}
/* tableau de bord : une tuile par rubrique principale, avec ce qui reste à faire */
function adHome() {
  const emp = ALL.filter(c => c.fam === "e"), byCard = new Set(Object.values(ACCOUNTS).map(a => a.card).filter(Boolean));
  const noAcc = emp.filter(c => !byCard.has(c.k)).length, noQz = emp.filter(c => !hasQuiz(c.k)).length, noPh = emp.filter(c => !(CARDS[c.k] || {}).ph).length;
  const open = meetOpenNow();
  const tile = (k, icn, n, todo) => `<button class="ad-tile${todo[1] === 1 ? " hot" : ""}" data-ad="${k}"><span class="ad-ti">${ic(icn)}</span><b>${{ users: t("ad_people"), cards: t("ad_cards"), cfg: t("ad_cfg"), secs: t("ad_secs") }[k]}</b>${n !== "" ? `<em>${n}</em>` : ""}<span class="ad-todo${todo[1] === 1 ? "" : todo[1] === "live" ? " ok live" : " ok"}">${todo[0]}</span></button>`;
  const row = (k, icn, title, sub, hot) => `<button class="ad-arow${hot ? " hot" : ""}" data-ad="${k}"><span class="ad-ti">${ic(icn)}</span><span class="ad-at"><b>${title}</b><small>${hot ? `<span class="ad-todo">${sub}</span>` : sub}</small></span>${ic("chev")}</button>`;
  return `<div class="ad-tiles">
      ${tile("users", "people", emp.length, noAcc ? [t("ad_t_noacc", noAcc), 1] : [t("ad_t_ok"), 0])}
      ${tile("cards", "album", Object.keys(CARDS).length, noQz ? [t("ad_t_noqz", noQz), 1] : noPh ? [t("ad_t_noph", noPh), 1] : [t("ad_t_ok"), 0])}
      ${tile("cfg", "tools", "", [open ? t("ad_t_meet_on") : t("ad_t_meet_off"), open ? "live" : 0])}
      ${tile("secs", "layers", SECLIST.length, [t("ad_t_secs"), 0])}</div>
    <h4 class="grp">${t("ad_other")}</h4>
    <div class="ad-alist">${row("tr", "pen", t("trl_t"), t("trl_sub", trTodo()), trTodo() > 0)}${row("data", "chart", t("tab_data"), t("ad_t_data"))}${row("arch", "box", t("arch_t"), t("ad_t_arch"))}</div>`;
}
/* ═════════ V4 : page « Datas » (admins) : une question à la fois, réponses regroupées ═════════ */
let DQK = "dreamcar", DMERGE = {};
function daAnswers(k) { // [{ c, a, g, how }] : how = "manual" | "auto" | "unk"
  const M = DMERGE[k] || {};
  return ALL.filter(c => c.fam === "e").flatMap(c => (c.facts || []).filter(f => f && f.k === k && loc(f.a)).map(f => {
    const a = loc(f.a), m = M[DATAS.slug(a)];
    if (m) return { c, a, g: m, how: "manual" };
    const x = DATAS.auto(k, a) || {};
    return x.unk ? { c, a, g: t("da_unk"), how: "unk" } : { c, a, g: x.g, how: x.guess ? "auto" : "" };
  }));
}
function adData() {
  if (!REFS.some(r => r.key === "dmerge")) watch("dmerge", "config/dataMerge", v => { DMERGE = v || {}; });
  const cnt = k => ALL.filter(c => c.fam === "e").reduce((n, c) => n + (c.facts || []).filter(f => f && f.k === k && loc(f.a)).length, 0);
  const keys = ME_KEYS.slice().sort((a, b) => cnt(b) - cnt(a));
  if (!keys.includes(DQK)) DQK = keys[0];
  const A = daAnswers(DQK), groups = {};
  A.forEach(x => { (groups[x.g] = groups[x.g] || []).push(x); });
  const G = Object.entries(groups).sort((a, b) => (a[0] === t("da_unk")) - (b[0] === t("da_unk")) || b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const max = G.length ? Math.max(...G.map(g => g[1].length)) : 1;
  $("#ad-body").innerHTML = `<p class="hint left">${t("da_intro")}</p>
    <label class="da-q"><select id="da-k">${keys.map(k => `<option value="${k}"${k === DQK ? " selected" : ""}>${esc(t("fact_" + k))} (${cnt(k)})</option>`).join("")}</select></label>
    ${A.length ? `<div class="panel da-box"><div class="da-h"><b>${DQK === "movie" ? t("da_genre") : t("da_rank")}</b><small>${t("da_n", A.length)}</small></div>
      <div class="da-bars">${G.map(([g, L], i) => `<div class="da-bar${i === 0 && g !== t("da_unk") ? " top" : ""}${g === t("da_unk") ? " unk" : ""}"><span class="l">${esc(g)}</span><span class="t"><u style="width:${Math.max(3, L.length / max * 100)}%"></u></span><em>${L.length}</em></div>`).join("")}</div></div>
    <div class="panel da-box"><div class="da-h"><b>${t("da_raw")}</b><small>${t("da_n", A.length)}</small></div>
      ${A.slice().sort((a, b) => a.g.localeCompare(b.g) || a.a.localeCompare(b.a)).map(x => `<button class="da-row" data-dam="${esc(x.a)}"><span class="a">« ${esc(x.a)} »<small>${esc(x.c.n)}</small></span><span class="da-g ${x.how}">${esc(x.g)}${x.how === "manual" ? ` · ${t("da_manual")}` : x.how === "auto" ? ` · ${t("da_auto")}` : ""}</span></button>`).join("")}</div>`
    : `<div class="empty">${t("da_none")}</div>`}`;
  $("#da-k").addEventListener("change", e => { DQK = e.target.value; adData(); });
}
function daMergeSheet(a) {
  const k = DQK, cur = ((DMERGE[k] || {})[DATAS.slug(a)]) || "", L = [...new Set(daAnswers(k).map(x => x.g).filter(g => g !== t("da_unk")))].sort((x, y) => x.localeCompare(y));
  openSheet(`<div class="da-sh"><h3>${t("da_merge_t")}</h3><p class="hint left">« ${esc(a)} »</p><p class="hint left">${t("da_merge_p")}</p>
    <form id="da-f" class="form"><input id="da-in" list="da-dl" maxlength="40" value="${esc(cur)}" placeholder="${esc(t("da_merge_ph"))}" autocomplete="off"><datalist id="da-dl">${L.map(g => `<option value="${esc(g)}">`).join("")}</datalist>
    <div class="da-chips">${L.slice(0, 14).map(g => `<button type="button" class="chip" data-dapick="${esc(g)}">${esc(g)}</button>`).join("")}</div>
    <button class="cta">${t("da_merge_ok")}</button>${cur ? `<button type="button" class="link" data-dareset>${t("da_merge_reset")}</button>` : ""}</form></div>`);
  const save = v => db.ref(`config/dataMerge/${k}/${DATAS.slug(a)}`).set(v || null).then(() => { closeSheet(); if (TAB === "admin" && AD === "data") adData(); }).catch(() => toast(t("err_generic")));
  $("#da-f").addEventListener("submit", e => { e.preventDefault(); const v = $("#da-in").value.trim(); if (v) save(v); });
  $("#da-f").addEventListener("click", e => { const p = e.target.closest("[data-dapick]"); if (p) { $("#da-in").value = p.dataset.dapick; return; } if (e.target.closest("[data-dareset]")) save(null); });
}
const cardOpts = sel => `<option value="">—</option>` + ALL.filter(c => c.fam === "e").map(c => `<option value="${esc(c.k)}"${sel === c.k ? " selected" : ""}>${esc(c.n)}</option>`).join("");
const newUserForm = card => `<form id="f-new-user" class="form"><h3>${t("ad_new_user")}</h3>
      <label>${t("email")}<input name="email" type="email" required></label><label>${t("pseudo")}<input name="pseudo" maxlength="24"></label>
      <label>${t("ad_role")}<select name="urole"><option value="player">${t("role_player")}</option>${isSuper() ? `<option value="admin">${t("role_admin")}</option><option value="super">${t("role_super")}</option>` : ""}</select></label>
      <label>${t("ad_linked_card")}<select name="card">${cardOpts(card || "")}</select></label>
      <label>${t("ad_pw_opt")}<input name="password" type="text" minlength="6" autocomplete="off" placeholder="${t("ad_pw_ph")}"></label>
      <button class="cta">${t("ad_create")}</button><p class="hint left">${t("ad_create_hint")}</p></form>`;
function newUserSheet(card) {
  openSheet(newUserForm(card));
  $("#f-new-user").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector("button"); b.disabled = true;
    const d = { email: f.email.value.trim(), pseudo: f.pseudo.value.trim(), role: f.urole.value, card: f.card.value || null, password: f.password.value || null };
    try {
      await call("adminCreateUser", d);
      if (!d.password) { await auth.sendPasswordResetEmail(d.email).catch(() => {}); toast(t("ad_created_mail")); } else toast(t("ad_created"));
      closeSheet();
    } catch (er) { toast(errMsg(er)); b.disabled = false; }
  });
}
/* Personnes : une ligne par employé (carte) + les comptes sans carte, avec leur état */
let PPF = "";
function peopleList() {
  const acc = {}; Object.entries(ACCOUNTS).forEach(([u, a]) => { if (a.card) acc[a.card] = { u, ...a }; });
  const P = ALL.filter(c => c.fam === "e").map(c => { const a = acc[c.k], cd = CARDS[c.k] || {}; return { k: c.k, n: c.n, sub: loc((SECS[cd.sec] || {}).name) || "", a, st: a ? (a.lastSeen ? "on" : "off") : "none", qz: hasQuiz(c.k), fx: (cd.facts || []).filter(f => f && f.k && loc(f.a)).length, nocard: false }; });
  Object.entries(ACCOUNTS).filter(([, a]) => !a.card || !BYK[a.card]).forEach(([u, a]) => P.push({ k: null, n: a.pseudo || a.email, sub: a.email || "", a: { u, ...a }, st: a.lastSeen ? "on" : "off", qz: true, fx: 3, nocard: true }));
  return P.sort((x, y) => (x.nocard - y.nocard) || String(x.n).localeCompare(String(y.n), LANG, { sensitivity: "base" }));
}
const ppLive = a => !!(a && a.lastSeen && Date.now() - a.lastSeen < 120000); // point vert : connexion il y a moins de 2 min
const ppPill = (cls, txt) => `<span class="pp-pill ${cls}">${txt}</span>`;
const ppAcc = st => st === "on" ? ppPill("ok", t("pp_on")) : st === "off" ? ppPill("", t("pp_off")) : ppPill("", t("pp_none"));
function adUsers() {
  const P = peopleList(), n = f => P.filter(p => f === "qz" ? !p.qz : p.st === f && !p.nocard).length;
  const F = [["", t("f_all"), P.length], ["none", t("pp_none"), n("none")], ["off", t("pp_off"), n("off")], ["qz", t("pp_noqz"), n("qz")]];
  $("#ad-body").innerHTML = `<div class="panel pp"><div class="row-h"><h3>${t("pp_count", P.filter(p => !p.nocard).length)}</h3><button class="cta small" data-ppnew>${ic("plus")}${t("pp_add")}</button></div>
    <input class="vt-search pp-q" id="ad-q" type="search" placeholder="${t("search")}">
    ${fseg(F, PPF, "data-ppf")}
    <div class="pp-rows" id="ad-users">${P.map(p => `<button class="pp-row" ${p.k ? `data-ppk="${esc(p.k)}"` : `data-u="${esc(p.a.u)}" data-au="edit"`} data-st="${p.nocard ? "x" : p.st}" data-qz="${p.qz ? 1 : 0}" data-s="${esc(trNorm(p.n + " " + ((p.a && p.a.email) || "") + " " + ((p.a && p.a.pseudo) || "")))}">
      <span class="vt-av">${esc(ini(p.n))}${ppLive(p.a) ? `<i class="pp-live" title="${t("pp_live")}"></i>` : ""}</span><span class="pp-t"><b>${esc(p.n)}</b><span class="pp-pills">${p.nocard ? ppPill("", t("pp_nocard")) : p.st === "on" ? "" : ppAcc(p.st)}${p.nocard ? "" : ppPill(p.qz ? "ok" : "", p.qz ? t("pp_qz_ok") : t("pp_noqz")) + ppPill(p.fx >= 3 ? "ok" : "", t("pp_facts", Math.min(3, p.fx)))}</span></span>${ic("chev")}</button>`).join("")}</div></div>`;
  const flt = () => { const q = trNorm($("#ad-q").value); document.querySelectorAll("#ad-users .pp-row").forEach(r => { r.hidden = !((!PPF || (PPF === "qz" ? r.dataset.qz === "0" : r.dataset.st === PPF)) && (!q || r.dataset.s.includes(q))); }); };
  $("#ad-q").addEventListener("input", flt);
  $("#ad-body").addEventListener("click", e => {
    const f = e.target.closest("[data-ppf]"); if (f) { PPF = f.dataset.ppf; document.querySelectorAll("[data-ppf]").forEach(x => x.setAttribute("aria-pressed", x === f)); flt(); return; }
    if (e.target.closest("[data-ppnew]")) { newUserSheet(""); return; }
    const r = e.target.closest("[data-ppk]"); if (r) personSheet(r.dataset.ppk);
  });
  flt();
}
function personSheet(k) {
  const p = peopleList().find(x => x.k === k); if (!p) return;
  openSheet(`<div class="pp-sh"><div class="pp-sh-h"><span class="vt-av">${esc(ini(p.n))}</span><span><h3>${esc(p.n)}</h3><small>${esc(p.sub)}</small></span></div>
    <h4 class="grp">${t("pp_account")}</h4><div class="pp-blk">${p.a ? `<p>${esc(p.a.email || "")} ${ppAcc(p.st)}</p><button class="cta small ghost" data-u="${esc(p.a.u)}" data-au="edit">${ic("user")}${t("pp_manage")}</button>` : `<p>${t("pp_none_p")}</p><button class="cta small" data-ppinv="${esc(k)}">${ic("mail")}${t("pp_invite")}</button>`}</div>
    <h4 class="grp">${t("pp_card")}</h4><div class="pp-blk"><p>${ppPill(p.qz ? "ok" : "", p.qz ? t("pp_qz_ok") : t("pp_noqz"))} ${ppPill(p.fx >= 3 ? "ok" : "", t("pp_facts", Math.min(3, p.fx)))}</p><button class="cta small" data-ppcard="${esc(k)}">${ic("pen")}${t("pp_edit_card")}</button></div></div>`);
  $("#sheet-in").addEventListener("click", e => { const i = e.target.closest("[data-ppinv]"); if (i) { newUserSheet(i.dataset.ppinv); return; } const c = e.target.closest("[data-ppcard]"); if (c) { closeSheet(); adCardSheet(c.dataset.ppcard); } });
}
function adUserSheet(u) {
  const a = ACCOUNTS[u]; if (!a) return;
  openSheet(`<form id="f-user" class="form"><h3>${esc(a.pseudo || a.email)}</h3><p class="muted">${esc(a.email)}</p>
    <label>${t("pseudo")}<input name="pseudo" maxlength="24" value="${esc(a.pseudo || "")}"></label>
    <label>${t("ad_linked_card")}<select name="card">${cardOpts(a.card)}</select></label>
    ${isSuper() ? `<label>${t("ad_role")}<select name="urole">${["player", "admin", "super"].map(r => `<option value="${r}"${(a.role || "player") === r ? " selected" : ""}>${t("role_" + r)}</option>`).join("")}</select></label>` : ""}
    <button class="cta">${t("save")}</button></form>
    <form id="f-upw" class="form"><label>${t("ad_set_pw")}<input name="pw" type="text" minlength="6" autocomplete="off" required></label><button class="cta ghost">${t("ad_set_pw_btn")}</button></form>
    <div class="form row"><button class="cta ghost" data-au2="reset">${ic("mail")}${t("ad_send_reset")}</button><button class="cta ghost" data-au2="toggle">${a.disabled ? t("ad_enable") : t("ad_disable")}</button>${isSuper() && u !== UID ? `<button class="cta danger" data-au2="del">${ic("trash")}${t("delete")}</button>` : ""}</div>`);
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
/* filtres : compteur en gros au-dessus d'un petit libellé, cases de même largeur */
const fseg = (items, cur, attr) => `<div class="fseg" role="group" style="--n:${items.length}">${items.map(([k, l, n]) => `<button type="button" ${attr}="${esc(k)}" aria-pressed="${k === cur}"${n === 0 ? ' class="z"' : ""}><b>${n == null ? "·" : n}</b><span>${esc(l)}</span></button>`).join("")}</div>`;
let ADCQ = "", ADCF = "";
function adCards() {
  const famOf = c => c.fam || (SECS[c.sec] || {}).fam || "e";
  const kind = c => c.jub ? "jub" : c.ev ? "ev" : ({ e: "e", v: "v", l: "l" })[famOf(c)] || "x"; // employés, garage, jubilés, lieux, événements, divers
  const GK = ["e", "v", "jub", "l", "ev", "x"], az = (a, b) => (a.name || "").localeCompare(b.name || "", "fr", { sensitivity: "base", numeric: true });
  const list = Object.entries(CARDS).filter(([, c]) => c).map(([k, c]) => ({ k, ...c }));
  const groups = GK.map(g => [g, list.filter(c => kind(c) === g).sort(g === "e" ? byLast : g === "jub" ? (a, b) => (+a.jub || 0) - (+b.jub || 0) : az)]).filter(([, L]) => L.length), all = groups.flatMap(([, L]) => L);
  const noPh = c => kind(c) === "e" && !c.ph, noQz = c => kind(c) === "e" && !hasQuiz(c.k), off = c => c.active === false;
  const F = [["", t("adc_all"), all.length], ["ph", t("adc_noph"), all.filter(noPh).length], ["qz", t("adc_noqz"), all.filter(noQz).length], ["off", t("adc_off"), all.filter(off).length]];
  $("#ad-body").innerHTML = `<form class="panel adc" onsubmit="return false"><div class="adc-bar"><button type="button" class="cta ghost small" data-adc="rar">${ic("refresh")}${t("adc_rar")}</button><button type="button" class="cta ghost small" data-adc="stats">${ic("chart")}${t("adc_stats")}</button><button type="button" class="cta small" data-adc="new">${ic("plus")}${t("adc_new")}</button></div>
    <input class="vt-search adc-q" id="adc-q" type="search" placeholder="${t("adc_q")}" value="${esc(ADCQ)}" aria-label="${t("adc_q")}">
    ${fseg(F, ADCF, "data-adcf")}
    ${groups.map(([g, L]) => `<div class="adc-grp" data-g="${g}"><h4 class="grp">${t("adc_k_" + g)} · <span>${L.length}</span></h4><div class="ad-cards adc-g">${L.map(c => `<button type="button" class="ad-card${off(c) ? " off" : ""}" data-adc="edit" data-k="${esc(c.k)}" data-n="${esc(trNorm(c.name || ""))}" data-f="${[noPh(c) ? "ph" : "", noQz(c) ? "qz" : "", off(c) ? "off" : ""].join(" ")}">${BYK[c.k] ? cardHTML(BYK[c.k]) : `<div class="stk-empty"><span class="nm2">${esc(c.name)}</span><span class="rt">${t("inactive")}</span></div>`}${noPh(c) || noQz(c) ? `<i class="ad-dot" title="${esc([noPh(c) ? t("adc_noph") : "", noQz(c) ? t("adc_noqz") : ""].filter(Boolean).join(" · "))}"></i>` : ""}</button>`).join("")}</div></div>`).join("")}
    <p class="hint left adc-none" hidden>${t("adc_none")}</p>
    <p class="hint left adc-leg"><i class="ad-dot"></i>${t("adc_leg")}</p></form>`;
  const body = $("#ad-body"), flt = () => { const q = trNorm(ADCQ.trim()); let n = 0; body.querySelectorAll(".adc-g .ad-card").forEach(b => { const ok = (!ADCF || b.dataset.f.split(" ").includes(ADCF)) && (!q || b.dataset.n.includes(q)); b.hidden = !ok; n += ok; }); body.querySelectorAll(".adc-grp").forEach(g => { const v = g.querySelectorAll(".ad-card:not([hidden])").length; g.hidden = !v; g.querySelector("h4 span").textContent = v; }); body.querySelector(".adc-none").hidden = n > 0; };
  body.querySelector("#adc-q").addEventListener("input", e => { ADCQ = e.target.value; flt(); });
  body.querySelectorAll("[data-adcf]").forEach(b => b.addEventListener("click", () => { ADCF = b.dataset.adcf; body.querySelectorAll("[data-adcf]").forEach(x => x.setAttribute("aria-pressed", x === b)); flt(); }));
  flt();
}
/* menu rapide (depuis la carte en grand) : photo affichée/masquée, nom, poste, sections ; « Plus » ouvre la fiche complète */
function adQuickSheet(k) {
  const c = CARDS[k]; if (!c) return;
  const fam = c.fam || (SECS[c.sec] || {}).fam || "e", emp = fam === "e", role = typeof c.role === "string" ? { fr: c.role } : (c.role || {});
  let vis = phVis({ ...c, ph: true });
  const secOpt = (cur, none) => `${none ? `<option value="">${t("ad_section_none")}</option>` : ""}${secAZ().map(s => `<option value="${esc(s.id)}"${cur === s.id ? " selected" : ""}>${esc(s.ic || "")} ${esc(loc(s.name))}</option>`).join("")}`;
  openSheet(`<form id="f-quick" class="form wide adq"><h3>${esc(c.name || k)}</h3>
    ${BYK[k] ? `<div class="adc-pv"><div class="adc-pc">${cardHTML(BYK[k])}</div></div>` : ""}
    ${c.ph ? `<button type="button" class="adc-eye" id="adq-eye"></button>` : ""}
    ${emp ? `<div class="row"><label>${t("ad_fn")}<input name="fn" maxlength="30" value="${esc(fnOf(c))}"></label><label>${t("ad_ln")}<input name="ln" maxlength="30" value="${esc(lnOf(c))}"></label></div>` : `<label>${t("adq_name")}<input name="name" maxlength="40" value="${esc(c.name || "")}"></label>`}
    ${fam === "v" ? "" : `<label>${emp ? t("role") : t("ty_desc")}<input name="role" maxlength="60" value="${esc(role.fr || "")}"></label>`}
    <label class="ad-sec-hl">${t("ad_section")}<select name="sec">${secOpt(c.sec)}</select></label>
    <div class="row">${["sec2", "sec3"].map((n, i) => `<label>${t("ad_section_n", i + 2)}<select name="${n}">${secOpt(c[n], true)}</select></label>`).join("")}</div>
    <div class="row adq-acts"><button class="cta">${t("save")}</button><button type="button" class="cta ghost" id="adq-more">${ic("tools")}${t("adq_more")}</button></div></form>`);
  const f = $("#f-quick"), eye = $("#adq-eye");
  const paint = () => { if (!eye) return; eye.setAttribute("aria-pressed", vis); eye.innerHTML = `${ic(vis ? "eye" : "eyeoff")}<span><b>${t(vis ? "adc_ph_on" : "adc_ph_off")}</b><small>${t(vis ? "adc_ph_on_h" : "adc_ph_off_h")}</small></span>`; };
  if (eye) { eye.onclick = () => { vis = !vis; paint(); }; paint(); }
  $("#adq-more").onclick = () => adCardSheet(k);
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const name = emp ? fullName(f.fn.value, f.ln.value) : f.name.value.trim(); if (!name) { toast(t("adq_noname")); return; }
    const xs = [f.sec2.value, f.sec3.value].filter((x, i, a) => x && x !== f.sec.value && a.indexOf(x) === i);
    const u = { name, sec: f.sec.value, sec2: xs[0] || null, sec3: xs[1] || null };
    if (emp) { u.fn = capFn(f.fn.value) || null; u.ln = f.ln.value.trim().replace(/\s+/g, " ").toUpperCase() || null; }
    if (f.role) { const v = f.role.value.trim(), keep = l => role[l] && role[l] !== role.fr ? role[l] : v; u.role = { fr: v, en: keep("en"), de: keep("de") }; }
    if (c.ph) { if (emp) u.phOn = vis ? true : null; else u.phOff = vis ? null : true; }
    try { await db.ref(`cards/${k}`).update(u); toast(t("saved")); closeSheet(); } catch (er) { toast(t("err_generic")); }
  });
}
/* fiche d'une carte : l'essentiel d'abord (aperçu, photo, nom, section, poste), le reste sous « Plus d'options » ; français seulement (les traductions ont leur page) */
function adEss(f, k) {
  const first = f.querySelector("details.acc"); if (!first) return;
  const ess = document.createElement("div"); ess.className = "adc-ess";
  if (k && BYK[k]) ess.innerHTML = `<div class="adc-pv"><div class="adc-pc">${cardHTML(BYK[k])}</div><small>${t("adc_live")}</small></div>`;
  const row = document.createElement("div"); row.className = "adc-phrow"; ess.appendChild(row);
  const box = f.querySelector(".ph-box"), lab = box && box.previousElementSibling, phv = f.querySelector('[name="phvis"]');
  if (lab && lab.tagName === "LABEL") lab.hidden = true;
  if (box) { const file = box.querySelector("#ph-file"), img = box.querySelector("#ph-prev"), del = box.querySelector("#ph-del");
    box.classList.add("adc-ph"); file.classList.add("vh");
    const pick = document.createElement("button"); pick.type = "button"; pick.className = "cta ghost small"; pick.onclick = () => file.click(); box.insertBefore(pick, del);
    del.className = "cta ghost small adc-del"; del.textContent = t("adc_ph_del");
    const paint = () => { pick.innerHTML = `${ic("camera")}${img.hidden ? t("adc_ph_add") : t("adc_ph_chg")}`; box.classList.toggle("empty", img.hidden); };
    img.addEventListener("load", paint); del.addEventListener("click", () => setTimeout(paint)); paint(); row.appendChild(box); }
  if (phv) { phv.closest("label").hidden = true;
    const eye = document.createElement("button"); eye.type = "button"; eye.className = "adc-eye";
    const paint = () => { eye.setAttribute("aria-pressed", phv.checked); eye.innerHTML = `${ic(phv.checked ? "eye" : "eyeoff")}<span><b>${t(phv.checked ? "adc_ph_on" : "adc_ph_off")}</b><small>${t(phv.checked ? "adc_ph_on_h" : "adc_ph_off_h")}</small></span>`; };
    eye.onclick = () => { phv.checked = !phv.checked; phv.dispatchEvent(new Event("change", { bubbles: true })); paint(); }; paint(); row.appendChild(eye); }
  const hint = box && box.closest(".acc-in") && [...box.closest(".acc-in").querySelectorAll(":scope > p.hint")][0]; if (hint) row.after(hint);
  [f.cfn && f.cfn.closest(".row"), f.sec && f.sec.closest("label"), f.role_fr && f.role_fr.closest(".lgw")].filter(Boolean).forEach(n => ess.appendChild(n));
  first.before(ess);
  const h = document.createElement("h4"); h.className = "grp adc-more"; h.textContent = t("adc_more"); first.before(h);
  const idA = f.querySelector('[data-acc="id"]'); if (idA) { idA.open = false; idA.querySelector(".acc-t b").textContent = t("adc_secs2"); idA.dataset.acc = "id2"; idA.querySelector(".acc-st").hidden = true; idA.querySelector(".acc-ic").innerHTML = ic("layers");
    const sum = () => { idA.querySelector(".acc-sum").textContent = [f.sec2, f.sec3].map(x => x && x.value ? x.selectedOptions[0].textContent.trim() : "").filter(Boolean).join(" · ") || t("acc_none"); }; sum(); f.addEventListener("change", sum); }
  const nm = () => { const i = ess.querySelector(".pc-nm i"), b = ess.querySelector(".pc-nm b"); if (i && f.cfn) i.textContent = f.cfn.value.trim(); if (b && f.cln) b.textContent = f.cln.value.trim(); };
  f.addEventListener("input", e => { if (e.target === f.cfn || e.target === f.cln) nm(); });
}
/* page Traductions : chaque texte une seule fois, la traduction s'applique partout où il apparaît */
let TRK = "role", TRHIDE = true;
const TRKS = ["role", "fact", "quiz", "desc"];
function trItems() {
  const G = new Map(), cl = v => typeof v === "string" ? v.trim() : "";
  const add = (kind, o, ref, who) => { const fr = cl(o.fr); if (!fr) return; const key = kind + "|" + fr; let g = G.get(key); if (!g) G.set(key, g = { kind, fr, en: "", de: "", refs: [], who: [] });
    g.refs.push(ref); if (!g.who.includes(who)) g.who.push(who); ["en", "de"].forEach(l => { const v = cl(o[l]); if (v && v !== cl(o.fr) && !g[l]) g[l] = v; }); };
  Object.entries(CARDS).forEach(([k, c]) => { if (!c) return; const who = c.name || k, fam = c.fam || (SECS[c.sec] || {}).fam || "e";
    const r = typeof c.role === "string" ? { fr: c.role } : c.role || {}; add(fam === "e" ? "role" : "desc", r, { p: `cards/${k}/role`, str: typeof c.role === "string" }, who);
    Object.entries(c.facts || {}).forEach(([i, x]) => { if (x && x.k && x.k !== "plate" && x.a) add("fact", typeof x.a === "string" ? { fr: x.a } : x.a, { p: `cards/${k}/facts/${i}/a`, str: typeof x.a === "string" }, who); });
    const s = (QUIZ[k] || {}).s; if (s && Array.isArray(s.fr)) s.fr.forEach((x, i) => add("quiz", { fr: x, en: (s.en || [])[i], de: (s.de || [])[i] }, { q: k, i }, who)); });
  /* traduction validée identique au français (nom propre, marque…) : marquée dans config/trok */
  G.forEach(g => { const ok = TROK[trKey(g)] || {}; ["en", "de"].forEach(l => { if (!g[l] && ok[l]) g[l] = g.fr; }); });
  return [...G.values()];
}
let TROK = {};
const trKey = g => { let h = 5381; const x = g.kind + "|" + g.fr; for (let i = 0; i < x.length; i++) h = ((h * 33) ^ x.charCodeAt(i)) >>> 0; return g.kind + "_" + h.toString(36); };
const trTodo = () => trItems().filter(g => !g.en || !g.de).length;
const TRD = {}; // brouillons non validés (survivent aux rafraîchissements)
function adTr() {
  const T = trItems(), uses = T.reduce((a, g) => a + g.refs.length, 0), todo = g => !g.en || !g.de;
  if (!T.some(g => g.kind === TRK)) TRK = TRKS.find(k => T.some(g => g.kind === k)) || "role";
  const rows = T.map((g, i) => ({ g, i })).filter(({ g }) => g.kind === TRK && (!TRHIDE || todo(g)));
  const F = TRKS.filter(k => T.some(g => g.kind === k)).map(k => [k, t("trl_k_" + k), T.filter(g => g.kind === k && todo(g)).length]);
  $("#ad-body").innerHTML = `<form class="panel trl" onsubmit="return false"><p class="trl-in">${t("trl_intro", T.length, uses)}</p>
    ${fseg(F, TRK, "data-trk")}
    <button type="button" class="tgl trl-hide" role="switch" aria-checked="${TRHIDE}" data-trhide><span><b>${t("trl_hide")}</b></span><i><b></b></i></button>
    <div class="trl-l">${rows.length ? rows.map(({ g, i }) => `<div class="trl-r${todo(g) ? "" : " done"}" data-i="${i}"><span class="trl-fr"><em>FR</em>${esc(g.fr)}</span>
      ${g.who.length > 1 ? `<button type="button" class="trl-uses" aria-expanded="false" data-truses>${t("trl_many", g.who.length)} ▾</button><span class="trl-who" hidden>${g.who.map(esc).join(" · ")}</span>` : `<span class="trl-uses">${t("trl_one", esc(g.who[0] || ""))}</span>`}
      ${["en", "de"].map(l => { const k = g.kind + "|" + g.fr, d = TRD[k] && TRD[k][l] != null ? TRD[k][l] : g[l]; return `<label class="trl-in2"><em>${l.toUpperCase()}</em><input data-l="${l}" maxlength="120" value="${esc(d)}" placeholder="${t("trl_" + l)}" aria-label="${l.toUpperCase()} : ${esc(g.fr)}" enterkeyhint="done"></label>`; }).join("")}
      <button type="button" class="cta small trl-ok" data-trok${TRD[g.kind + "|" + g.fr] ? "" : " hidden"}>${ic("check")}${t("trl_save")}</button></div>`).join("") : `<p class="empty">${t("trl_empty")}</p>`}</div>
    <div class="trl-all"${Object.keys(TRD).length > 1 ? "" : " hidden"}><button type="button" class="cta trl-allb" data-trall>${ic("check")}<span>${t("trl_save_all", Object.keys(TRD).length)}</span></button></div></form>`;
  const body = $("#ad-body");
  body.querySelectorAll("[data-trk]").forEach(b => b.onclick = () => { TRK = b.dataset.trk; adTr(); });
  body.querySelector("[data-trhide]").onclick = () => { TRHIDE = !TRHIDE; adTr(); };
  body.querySelectorAll("[data-truses]").forEach(b => b.onclick = () => { const w = b.nextElementSibling; w.hidden = !w.hidden; b.setAttribute("aria-expanded", !w.hidden); });
  const keyOf = g => g.kind + "|" + g.fr;
  /* un texte validé quitte la liste « à faire » (et les compteurs se mettent à jour) */
  let goneT = null;
  const trGone = () => { if (TRHIDE) body.querySelectorAll(".trl-r.done").forEach(r => r.classList.add("gone")); clearTimeout(goneT); goneT = setTimeout(() => { if ($("#ad-body") === body && body.querySelector(".trl")) adTr(); }, TRHIDE ? 380 : 50); };
  const syncAll = () => { const n = Object.keys(TRD).length, w = body.querySelector(".trl-all"); if (!w) return; w.hidden = n < 2; w.querySelector("span").textContent = t("trl_save_all", n); };
  const save = async (g, vals) => { // vals : { en, de } validés pour ce texte
    const upd = {};
    ["en", "de"].forEach(l => { const v = vals[l]; if (v == null || v === g[l]) return;
      g.refs.forEach(ref => {
        if (ref.q) { const s = (QUIZ[ref.q] || {}).s || {}; if (!Array.isArray(s.fr)) return; const cur = upd[`quiz/${ref.q}/s/${l}`] || (Array.isArray(s[l]) && s[l].length === s.fr.length ? s[l].slice() : s.fr.slice()); cur[ref.i] = v || s.fr[ref.i]; upd[`quiz/${ref.q}/s/${l}`] = cur; }
        else if (ref.str) upd[ref.p] = tri(g.fr, vals.en != null ? vals.en : g.en, vals.de != null ? vals.de : g.de);
        else upd[`${ref.p}/${l}`] = v || g.fr; }); });
    ["en", "de"].forEach(l => { if (vals[l] != null) upd[`config/trok/${trKey(g)}/${l}`] = vals[l] ? true : null; });
    if (Object.keys(upd).length) await db.ref().update(upd);
    Object.entries(upd).forEach(([p, v]) => { const m = p.match(/^quiz\/([^/]+)\/s\/(en|de)$/); if (m && QUIZ[m[1]]) QUIZ[m[1]].s[m[2]] = v; });
    ["en", "de"].forEach(l => { if (vals[l] != null) g[l] = vals[l]; }); delete TRD[keyOf(g)];
  };
  const rowSave = async r => { const g = T[+r.dataset.i], d = TRD[keyOf(g)]; const b = r.querySelector("[data-trok]");
    if (!d) return true; if (b) b.disabled = true;
    try { await save(g, d); r.classList.toggle("done", !todo(g)); if (b) { b.hidden = true; b.disabled = false; } syncAll(); trGone(); return true; }
    catch (er) { if (b) b.disabled = false; toast(t("err_generic")); return false; } };
  body.oninput = e => { const inp = e.target.closest("input[data-l]"); if (!inp) return;
    const r = inp.closest(".trl-r"), g = T[+r.dataset.i], k = keyOf(g), v = inp.value.trim();
    const d = TRD[k] || {}; if (v === g[inp.dataset.l]) delete d[inp.dataset.l]; else d[inp.dataset.l] = v;
    if (Object.keys(d).length) TRD[k] = d; else delete TRD[k];
    r.querySelector("[data-trok]").hidden = !TRD[k]; syncAll(); };
  body.onkeydown = async e => { const inp = e.target.closest("input[data-l]"); if (!inp || e.key !== "Enter") return; e.preventDefault();
    const r = inp.closest(".trl-r"); if (TRD[keyOf(T[+r.dataset.i])] && await rowSave(r)) toast(t("trl_ok", T[+r.dataset.i].refs.length)); };
  body.onclick = async e => {
    const b = e.target.closest("[data-trok]"); if (b) { const r = b.closest(".trl-r"); if (await rowSave(r)) toast(t("trl_ok", T[+r.dataset.i].refs.length)); return; }
    const a = e.target.closest("[data-trall]"); if (!a) return; a.disabled = true; let n = 0;
    for (const r of body.querySelectorAll(".trl-r")) if (TRD[keyOf(T[+r.dataset.i])] && await rowSave(r)) n++;
    for (const g of T) if (TRD[keyOf(g)]) { try { await save(g, TRD[keyOf(g)]); n++; } catch (er) {} } // brouillons d'autres catégories
    a.disabled = false; syncAll(); if (n) toast(t("trl_ok_all", n)); };
}
const slug = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
/* type de carte : menu déroulant et champs propres à chaque type */
const famIc = f => ({ v: "car", l: "pin", x: "star" })[f] || "people";
const TYPES = ["e", "v", "l", "x"];
const KINDS = { v: ["tow", "patrol", "moto", "van", "car", "flat", "other"], motor: ["elec", "hyb", "petrol", "diesel"], l: ["hq", "agency", "tech", "ctrl", "track", "other"], x: ["logo", "mascot", "object", "event", "archive", "other"] };
const kindLbl = (g, k, l) => (I18N[l] && I18N[l]["kd_" + g + "_" + k]) || I18N.fr["kd_" + g + "_" + k] || k;
const factOf = (c, k) => ((c.facts || []).find(f => f && f.k === k) || {}).a || {};
function kindDD(name, g, cur) { // menu déroulant ; cur = libellé FR enregistré
  const ks = KINDS[g], hit = ks.find(k => kindLbl(g, k, "fr") === cur), oth = ks.includes("other"), free = cur && !hit, val = hit || (free ? (oth ? "other" : "=" + cur) : ""), lbl = hit ? t("kd_" + g + "_" + hit) : free ? (oth ? t("kd_" + g + "_other") : cur) : t("kd_pick");
  const o = (v, l) => `<button type="button" role="option" class="lgo kdd-o" data-v="${esc(v)}" aria-selected="${v === val}">${esc(l)}</button>`;
  return `<div class="kdd"><input type="hidden" name="${name}" value="${esc(val)}"><button type="button" class="lgdd-b kdd-b${val ? "" : " ph"}" aria-expanded="false"><span class="kdd-v">${esc(lbl)}</span><i></i></button>
    <div class="ts4-p kdd-p" hidden><div role="listbox">${o("", "—")}${ks.map(k => o(k, t("kd_" + g + "_" + k))).join("")}${free && !oth ? o("=" + cur, cur) : ""}</div></div>${oth ? `<input class="kdd-x" name="${name}_o" maxlength="40" placeholder="${t("kd_other_ph")}" value="${esc(free ? cur : "")}"${val === "other" ? "" : " hidden"}>` : ""}</div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest(".kdd-b"), op = e.target.closest(".kdd-o");
  document.querySelectorAll(".kdd-p:not([hidden]), .ts4-p:not([hidden])").forEach(p => { if (!p.parentNode.contains(e.target) || op) { p.hidden = true; const bb = p.parentNode.querySelector(".lgdd-b"); if (bb) bb.setAttribute("aria-expanded", "false"); } });
  if (b) { const p = b.parentNode.querySelector(".kdd-p"), o = p.hidden; p.hidden = !o; b.setAttribute("aria-expanded", o); return; }
  if (op) { const d = op.closest(".kdd"), inp = d.querySelector("input"); inp.value = op.dataset.v; d.querySelectorAll(".kdd-o").forEach(x => x.setAttribute("aria-selected", x === op));
    const bb = d.querySelector(".kdd-b"); bb.querySelector(".kdd-v").textContent = op.dataset.v ? op.textContent : t("kd_pick"); bb.classList.toggle("ph", !op.dataset.v); { const x = d.querySelector(".kdd-x"); if (x) { x.hidden = op.dataset.v !== "other"; if (!x.hidden) x.focus(); } } inp.dispatchEvent(new Event("input", { bubbles: true })); }
});
const kindFact = (f, name, g, fk) => { const v = f[name].value, x = f[name + "_o"] && f[name + "_o"].value.trim(); if (!v) return null;
  if (v === "other" && x) return { k: fk, a: tri(x) };
  return { k: fk, a: v[0] === "=" ? tri(v.slice(1)) : { fr: kindLbl(g, v, "fr"), en: kindLbl(g, v, "en"), de: kindLbl(g, v, "de") } }; };
const tri = (fr, en, de) => ({ fr, en: en || fr, de: de || fr }); // traductions vides : même texte dans les 3 langues
const trv = (o, l) => { o = o || {}; return l !== "fr" && o[l] === o.fr ? "" : o[l] || ""; }; // à l'édition, une copie du FR s'affiche vide
function typeSel(fam) {
  const L = f => t("ty_" + f), H = f => t("ty_" + f + "_h");
  return `<div class="tsel ts4"><div class="ts-k">${t("ty_t")}</div><div class="ts4-dd"><button type="button" class="lgdd-b ts4-b" aria-expanded="false"><span class="ts-i">${ic(famIc(fam))}</span><span class="ts4-v"><b>${L(fam)}</b><small>${H(fam)}</small></span><i></i></button>
    <div class="ts4-p" hidden><div role="listbox">${TYPES.map(f => `<button type="button" role="option" class="lgo ts4-o" data-ty="${f}" aria-selected="${f === fam}"><span class="ts-i">${ic(famIc(f))}</span><span class="ts4-v"><b>${L(f)}</b><small>${H(f)}</small></span></button>`).join("")}</div></div></div></div>`;
}
function typeBind(f, onChange) {
  const box = f.querySelector(".tsel"), p4 = box.querySelector(".ts4-p"), b4 = box.querySelector(".ts4-b");
  const set = fam => { f.fam.value = fam;
    box.querySelectorAll("[data-ty]").forEach(b => b.setAttribute("aria-selected", b.dataset.ty === fam));
    if (b4) { b4.querySelector(".ts-i").innerHTML = ic(famIc(fam)); b4.querySelector(".ts4-v").innerHTML = `<b>${t("ty_" + fam)}</b><small>${t("ty_" + fam + "_h")}</small>`; }
    const so = f.sec.selectedOptions[0]; if (!so || so.dataset.fam !== fam) { const o = [...f.sec.options].find(x => x.dataset.fam === fam); if (o) f.sec.value = o.value; }
    onChange(); };
  box.addEventListener("click", e => {
    if (e.target.closest(".ts4-b")) { const op = p4.hidden; p4.hidden = !op; b4.setAttribute("aria-expanded", op); return; }
    const b = e.target.closest("[data-ty]"); if (!b) return; set(b.dataset.ty); if (p4) { p4.hidden = true; b4.setAttribute("aria-expanded", "false"); } });
}
async function adCardSheet(k) {
  const c = k ? { k, ...CARDS[k] } : { sec: (SECLIST[0] || {}).id, fam: (SECLIST[0] || {}).fam || "e", yr: new Date().getFullYear(), active: true, rf: false, role: {} };
  const q = (k && QUIZ[k] && QUIZ[k].s) || {};
  let key = null;
  if (k) { try { key = (await db.ref(`quizKey/${k}`).once("value")).val(); } catch (e) {} }
  const ql = l => [0, 1, 2].map(i => `<input name="q_${l}_${i}" value="${esc(l !== "fr" && (q[l] || [])[i] === (q.fr || [])[i] ? "" : (q[l] || [])[i] || "")}" placeholder="${t("statement")} ${"ABC"[i]}${l === "fr" ? "" : ` (${l.toUpperCase()})`}">`).join("");
  const priv = k ? await db.ref(`cardPriv/${k}`).once("value").then(s => s.val()).catch(() => null) : null;
  const prof = { bd: "", bdv: "full", lg: [], lgv: true, ...(priv || (k ? profFromCard(CARDS[k]) : {})) };
  const curPh = k && CARDS[k].ph ? await db.ref(`cardPhotos/${k}`).once("value").then(s => s.val()).catch(() => null) : null;
  const fam0 = c.fam || (SECS[c.sec] || {}).fam || "e", FO = (fs, h) => `<span data-fam-only="${fs}">${h}</span>`;
  openSheet(`<form id="f-card" class="form wide"><h3>${k ? esc(c.name) : t("ad_new_card")}</h3><input type="hidden" name="fam" value="${fam0}">${typeSel(fam0)}
    ${accOpen("id", ic("user"), t("acc_id"), !k)}
      <label>${t("ad_photo")}</label><div class="ph-box"><img id="ph-prev" alt=""${curPh ? ` src="${curPh}"` : " hidden"}><input type="file" accept="image/*" id="ph-file"><button type="button" class="mini-btn" id="ph-del"${curPh ? "" : " hidden"}>${t("ad_photo_del")}</button></div><label class="chk"><input type="checkbox" name="phvis"${k ? (phVis({ ...CARDS[k], ph: true }) ? " checked" : "") : ""}> ${t("ad_phvis")}</label>
      <p class="hint left">${FO("e v l", t("ad_photo_hint"))}${FO("x", t("ty_ph_x"))}</p>
      <div class="row"><label data-fam-only="v">${t("fact_brand")}<input name="vbrand" maxlength="30" value="${esc(factOf(c, "brand").fr || "")}" placeholder="Renault, Ford…"></label><label data-fam-only="v l x">${FO("v", t("ty_n_v"))}${FO("l", t("ty_n_l"))}${FO("x", t("ty_n_x"))}<input name="cname" required maxlength="40" value="${esc(c.name || "")}"></label><label data-fam-only="e">${t("ad_fn")}<input name="cfn" maxlength="30" value="${esc(k && fam0 === "e" ? fnOf(c) : "")}"></label><label data-fam-only="e">${t("ad_ln")}<input name="cln" maxlength="30" value="${esc(k && fam0 === "e" ? lnOf(c) : "")}"></label></div>
      <label class="ad-sec-hl">${t("ad_section")}<select name="sec">${secAZ().map(s => `<option value="${esc(s.id)}" data-fam="${esc(s.fam || "e")}"${c.sec === s.id ? " selected" : ""}>${esc(s.ic || "")} ${esc(loc(s.name))}</option>`).join("")}</select></label>
      <div class="row">${["sec2", "sec3"].map((n, i) => `<label>${t("ad_section_n", i + 2)}<select name="${n}"><option value="">${t("ad_section_none")}</option>${secAZ().map(s => `<option value="${esc(s.id)}"${c[n] === s.id ? " selected" : ""}>${esc(s.ic || "")} ${esc(loc(s.name))}</option>`).join("")}</select></label>`).join("")}</div>
      <div data-fam-only="v"><label>${t("fact_type")}</label>${kindDD("vkind", "v", factOf(c, "type").fr)}<label>${t("fact_motor")}</label>${kindDD("vmotor", "motor", factOf(c, "motor").fr)}</div>
      <div data-fam-only="l"><label>${t("fact_place")}</label>${kindDD("lkind", "l", factOf(c, "place").fr)}<label>${t("fact_city")}<input name="lcity" maxlength="60" value="${esc(factOf(c, "city").fr || "")}" placeholder="${t("ty_city_ph")}"></label>
        <div class="row"><label>${t("pl_gps")}<small>${t("pl_gps_h")}</small><input name="lgeo" maxlength="120" value="${esc(c.geo && c.geo.lat != null ? c.geo.lat + ", " + c.geo.lng : "")}" placeholder="49.60163, 6.06859"></label><label>${t("pl_rad")}<small>${t("pl_rad_h")}</small><input name="lrad" type="number" min="10" max="5000" value="${esc((c.geo && c.geo.rad) || 50)}"></label></div>
        ${k ? `<button type="button" class="cta ghost small" id="pl-qr">${ic("qr")}${t("pl_qr")}</button>` : `<small>${t("pl_qr_later")}</small>`}</div>
      <div data-fam-only="x"><label>${t("fact_cat")}</label>${kindDD("xcat", "x", factOf(c, "cat").fr)}</div>
      <div class="lgw" data-lg="fr" data-fam-only="e l x"><label class="lgh">${FO("e", t("role"))}${FO("l x", t("ty_desc"))}${lgPills()}</label>${LANGS.map(l => `<input data-l="${l}" name="role_${l}" maxlength="60" value="${esc(trv(c.role, l))}"${l === "fr" ? "" : ` placeholder="${t("ad_tr_ph", l.toUpperCase())}"`}>`).join("")}</div>
    ${accClose}${accOpen("card", ic("star"), t("acc_card"), false)}
      <div class="row"><label>${FO("e", t("ty_y_e"))}${FO("v", t("ty_y_v"))}${FO("l", t("ty_y_l"))}${FO("x", t("ty_y_x"))}<input name="yr" type="number" min="1900" max="2100" value="${esc(c.yr || "")}"></label><label>${t("ad_order")}<input name="ord" type="number" value="${esc(c.ord || "")}"></label></div>
      <label data-fam-only="e">${t("ad_since")}<input name="since" type="date" value="${esc(okSince(c.since) ? c.since : "")}"></label>
      <label data-fam-only="v">${t("ad_qty")}<small>${t("ad_qty_h")}</small><input name="qty" type="number" min="0" max="999" value="${esc(c.qty || "")}"></label>
      ${c.jub ? `<label>${t("ad_jub")}<input name="jub" type="number" min="1" max="60" value="${esc(c.jub)}"></label>` : ""}
      <label class="chk" data-ev-only><input type="checkbox" name="evq"${c.evq ? " checked" : ""}> ${t("ad_evq")}</label>
      <div data-ev-q><div class="row"><label>${t("pl_gps")}<small>${t("ad_evq_gps")}</small><input name="egeo" maxlength="120" value="${esc(c.ev && c.geo && c.geo.lat != null ? c.geo.lat + ", " + c.geo.lng : "")}" placeholder="49.60163, 6.06859"></label><label>${t("pl_rad")}<input name="erad" type="number" min="10" max="5000" value="${esc((c.geo && c.geo.rad) || 50)}"></label></div>${k ? `<button type="button" class="cta ghost small" id="ev-qr">${ic("qr")}${t("pl_qr")}</button>` : `<small>${t("pl_qr_later")}</small>`}</div>
      <label>${t("ad_ev_card")}<select name="cev"><option value="">${t("ad_ev_none")}</option>${evAll().map(e => `<option value="${esc(e.id)}"${c.ev === e.id ? " selected" : ""}>${esc(loc(e.name) || e.id)}</option>`).join("")}</select></label>
      <label>${t("ad_rarity")}<select name="rar"><option value="">${t("ad_rar_auto")}</option>${RARS.map(r => `<option value="${r}"${c.rf && c.r === r ? " selected" : ""}>${RL(r)}</option>`).join("")}</select></label>
      <p class="hint left" id="rar-prev"></p>
      <label class="chk"><input type="checkbox" name="active"${c.active !== false ? " checked" : ""}> ${t("ad_active")}</label>
      <label class="chk" data-fam-only="x"><input type="checkbox" name="looky"${c.look === "y" ? " checked" : ""}> ${t("ad_look_y")}</label>
    ${accClose}<div data-fam-only="e">${accOpen("prof", ic("cake"), t("prof_t"), false)}${profFields(prof)}${accClose}</div>${accOpen("quiz", ic("quiz"), t("ad_quiz"), false)}
      <div class="lgw" data-lg="fr"><div class="lgh"><p class="hint left">${t("ad_quiz_hint")}</p>${lgPills()}</div>${LANGS.map(l => `<div class="qz" data-l="${l}">${ql(l)}</div>`).join("")}</div>
      <label>${t("ad_lie")}</label><div class="row lie">${[0, 1, 2].map(i => `<label class="chk"><input type="radio" name="lie" value="${i}"${key === i ? " checked" : ""}> ${"ABC"[i]}</label>`).join("")}</div>
    ${accClose}<div data-fam-only="e">${accOpen("facts", ic("pen"), t("ad_facts"), false)}
      <div class="lgw" data-lg="fr"><div class="lgh"><p class="hint left">${t("ad_facts_hint")}</p>${lgPills()}</div>
      ${[0, 1, 2].map(i => { const fa = (c.facts || [])[i] || {}; return `<div class="row fact-ed"><select name="fk_${i}"><option value="">—</option>${[...new Set((c.fam === "v" ? ["brand", "type"] : c.fam === "x" ? [] : ME_KEYS).concat((c.facts || []).filter(x => x && x.k && x.k !== "plate").map(x => x.k)))].map(k => `<option value="${k}"${fa.k === k ? " selected" : ""}>${t("fact_" + k)}</option>`).join("")}</select>${LANGS.map(l => `<input data-l="${l}" name="fa_${i}${l === "fr" ? "" : "_" + l}" maxlength="60" value="${esc(trv(fa.a, l))}" placeholder="${l === "fr" ? t("ad_fact_a") : t("ad_tr_ph", l.toUpperCase())}">`).join("")}</div>`; }).join("")}</div>
    ${accClose}</div>
    <div class="row"><button class="cta">${t("save")}</button>${k ? `<button type="button" class="cta danger" id="card-del">${ic("trash")}${t("delete")}</button>` : ""}</div></form>`);
  const f = $("#f-card");
  let newPh; // undefined = inchangée, null = supprimée, string = nouvelle
  const prev = () => { const fam = f.fam.value; f.querySelectorAll("[data-fam-only]").forEach(x => { x.hidden = !x.dataset.famOnly.split(" ").includes(fam); }); f.cname.required = fam !== "e"; f.cfn.required = f.cln.required = fam === "e"; if (fam === "e" && (f.cfn.value || f.cln.value)) f.cname.value = fullName(f.cfn.value, f.cln.value); else if (fam === "e" && f.cname.value && !f.cfn.value && !f.cln.value) { f.cfn.value = fnOf({ n: f.cname.value }); f.cln.value = lnOf({ n: f.cname.value }); } $("#rar-prev").textContent = f.rar.value ? "" : fam === "e" ? t("ad_rar_auto_is", RL(rarOf(f.yr.value))) : fam === "v" ? t("ad_rar_auto_v", RL(garRar(f.qty.value))) : fam === "l" ? t("ad_rar_auto_l") : t("ad_rar_auto_c"); };
  f.addEventListener("input", prev); prev(); typeBind(f, () => { prev(); adAcc(); });
  const adAcc = () => { if (!f.isConnected) return; const v = n => (f[n] && f[n].value || "").trim(), qn = [0, 1, 2].filter(i => v(`q_fr_${i}`)).length, lie = !!f.querySelector('input[name="lie"]:checked'), ph = !$("#ph-prev").hidden, fs = [0, 1, 2].filter(i => v(`fk_${i}`) && v(`fa_${i}`));
    accRefresh(f, { id: () => [[v("cname"), v("sec"), f.fam.value === "v" ? v("vbrand") : v("role_fr"), ph].filter(Boolean).length, 4, [v("cname"), f.sec.selectedOptions[0] ? f.sec.selectedOptions[0].textContent.trim() : "", v("role_fr")].filter(Boolean).join(" · ")],
      card: () => [[v("yr"), f.fam.value === "v" ? v("qty") : f.fam.value === "e" ? v("since") : v("cname"), f.active.checked].filter(Boolean).length, 3, [v("yr"), f.rar.value ? RL(f.rar.value) : t("ad_rar_auto"), f.active.checked ? t("acc_active") : t("inactive")].filter(Boolean).join(" · ")],
      quiz: () => [qn + (lie ? 1 : 0), 4, t("acc_quiz_sum", qn, lie)],
      facts: () => [fs.length, 3, fs.map(i => t("fact_" + v(`fk_${i}`))).join(", ") || t("acc_none")] }); };
  f.addEventListener("input", adAcc); f.addEventListener("change", () => setTimeout(adAcc, 700)); adAcc(); profBind(f);
  { const qb = $("#pl-qr"); if (qb) qb.onclick = () => placeQRSheet(k); const eb = $("#ev-qr"); if (eb) eb.onclick = () => placeQRSheet(k); }
  { const evT = () => { const on = !!f.cev.value; f.querySelector("[data-ev-only]").hidden = !on; f.querySelector("[data-ev-q]").hidden = !(on && f.evq.checked); }; f.cev.addEventListener("change", evT); f.evq.addEventListener("change", evT); evT(); }
  f.since.addEventListener("change", () => { if (okSince(f.since.value)) { f.yr.value = f.since.value.slice(0, 4); prev(); } });
  $("#ph-file").addEventListener("change", async e => {
    const file = e.target.files[0]; if (!file) return;
    const fam = f.fam.value;
    newPh = await resizeImage(file, fam === "x" ? 640 : 720, fam === "x");
    $("#ph-prev").src = newPh; $("#ph-prev").hidden = false; $("#ph-del").hidden = false;
  });
  adEss(f, k);
  $("#ph-del").addEventListener("click", () => { newPh = null; $("#ph-prev").hidden = true; $("#ph-prev").removeAttribute("src"); $("#ph-del").hidden = true; $("#ph-file").value = ""; });
  if (k) $("#card-del").addEventListener("click", async () => {
    if (!confirm(t("ad_confirm_del", c.name))) return;
    try { await db.ref().update({ [`cards/${k}`]: null, [`cardPhotos/${k}`]: null, [`quiz/${k}`]: null, [`quizKey/${k}`]: null }); PH.delete(k); toast(t("deleted")); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const fam = f.fam.value || "e", name = fam === "e" ? fullName(f.cfn.value, f.cln.value) : f.cname.value.trim();
    const evq = !!f.cev.value && f.evq.checked, gIn = fam === "l" ? f.lgeo : evq ? f.egeo : null, geo = gIn ? parseGeo(gIn.value) : null;
    if (gIn && gIn.value.trim() && !geo) { toast(t("pl_gps_bad")); gIn.focus(); return; }
    if (geo) geo.rad = Math.max(10, Math.min(5000, +(fam === "l" ? f.lrad : f.erad).value || 50));
    let id = k || slug(name) || "card";
    if (!k) { let n = 1, base = id; while (CARDS[id]) id = `${base}-${++n}`; }
    const forced = f.rar.value || null, r = forced || autoRar(fam, f.yr.value, f.qty.value);
    const xs = [f.sec2.value, f.sec3.value].filter((x, i, a) => x && x !== f.sec.value && a.indexOf(x) === i);
    const card = { sec: f.sec.value, sec2: xs[0] || null, sec3: xs[1] || null, fam, name, fn: fam === "e" ? capFn(f.cfn.value) || null : null, ln: fam === "e" ? f.cln.value.trim().replace(/\s+/g, " ").toUpperCase() || null : null, role: tri(f.role_fr.value.trim(), f.role_en.value.trim(), f.role_de.value.trim()), yr: +f.yr.value || null, ord: +f.ord.value || null, r, rf: !!forced, active: f.active.checked, look: f.looky.checked ? "y" : null,
      facts: fam === "v" ? [f.vbrand.value.trim() ? { k: "brand", a: tri(f.vbrand.value.trim()) } : null, kindFact(f, "vkind", "v", "type"), kindFact(f, "vmotor", "motor", "motor")].filter(Boolean)
        : fam === "l" ? [kindFact(f, "lkind", "l", "place"), f.lcity.value.trim() ? { k: "city", a: tri(f.lcity.value.trim()) } : null].filter(Boolean)
        : fam === "x" ? [kindFact(f, "xcat", "x", "cat")].filter(Boolean) : [0, 1, 2].map(i => f["fk_" + i].value ? { k: f["fk_" + i].value, a: tri(f["fa_" + i].value.trim(), f["fa_" + i + "_en"].value.trim(), f["fa_" + i + "_de"].value.trim()) } : null).filter(Boolean).concat(((k && CARDS[k].facts) || []).slice(3)),
      ph: newPh === undefined ? !!(k && CARDS[k].ph) : !!newPh, phOn: fam === "e" && f.phvis && f.phvis.checked ? true : null, phOff: fam !== "e" && f.phvis && !f.phvis.checked ? true : null, ...(fam === "e" ? profPub(profRead(f)) : { bd: null, by: null, lg: null }), since: fam === "e" && okSince(f.since.value) ? f.since.value : null, qty: fam === "v" ? (+f.qty.value || null) : null, ev: f.cev.value || null, evq: evq || null, geo: geo || null, jub: f.jub ? Math.max(1, Math.min(60, +f.jub.value || 1)) : (k && CARDS[k].jub) || null };
    const lines = l => [0, 1, 2].map(i => f[`q_${l}_${i}`].value.trim());
    const fr = lines("fr"), en = lines("en"), de = lines("de"), lie = f.lie.value;
    const upd = { [`cards/${id}`]: card }, pr = profRead(f);
    upd[`cardPriv/${id}`] = fam === "e" && (pr.bd || pr.lg.length) ? pr : null;
    if (fr.every(Boolean)) {
      if (lie === "") { toast(t("ad_need_lie")); return; }
      const keep = xs => fr.map((x, i) => xs[i] && (q.fr || [])[i] === x ? xs[i] : x); // traductions (page Traductions) gardées tant que la phrase FR ne change pas
      upd[`quiz/${id}`] = { s: { fr, en: keep(en), de: keep(de) }, at: (QUIZ[id] && QUIZ[id].at) || Date.now() };
      upd[`quizKey/${id}`] = +lie;
    } else if (fr.some(Boolean)) { toast(t("ad_need_3")); return; }
    else { upd[`quiz/${id}`] = null; upd[`quizKey/${id}`] = null; }
    if (newPh !== undefined) { upd[`cardPhotos/${id}`] = newPh; PH.delete(id); }
    try { await db.ref().update(upd); toast(t("saved")); closeSheet(); TAB === "admin" ? renderAdmin() : renderAll(); } catch (er) { toast(t("err_generic")); }
  });
}
/* position GPS collée depuis Google Maps : « 49.60, 6.06 », lien « @49.60,6.06,17z » ou degrés « 49°32'49.1"N 5°58'36.6"E » */
function parseGeo(v) {
  v = String(v || "").trim(); if (!v) return null;
  const ok = (a, o) => Number.isFinite(a) && Number.isFinite(o) && Math.abs(a) <= 90 && Math.abs(o) <= 180 ? { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(o * 1e6) / 1e6 } : null;
  const dms = [...v.matchAll(/(\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*['’′])?\s*(?:(\d+(?:[.,]\d+)?)\s*(?:"|''|”|″))?\s*([NSEWOnsewo])/g)];
  if (dms.length >= 2) { const n = x => +(x || "0").replace(",", "."), val = m => (n(m[1]) + n(m[2]) / 60 + n(m[3]) / 3600) * (/[SWOswo]/.test(m[4]) ? -1 : 1); const la = dms.find(m => /[NSns]/.test(m[4])), lo = dms.find(m => /[EWOewo]/.test(m[4])); if (la && lo) return ok(val(la), val(lo)); }
  const at = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(v); if (at) return ok(+at[1], +at[2]);
  const d = /(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)/.exec(v); if (d) return ok(+d[1], +d[2]);
  return null;
}
async function placeQRSheet(k) {
  const c = CARDS[k]; if (!c) return;
  try {
    const [r] = await Promise.all([call("placeQR", { k }), loadLib("vendor/qrcode.js", "qrcode")]);
    const url = location.origin + location.pathname + "?p=" + r.t, q = qrcode(0, "M"); q.addData(url); q.make();
    const svg = q.createSvgTag({ cellSize: 10, margin: 2, scalable: true });
    openSheet(`<div class="pl-qr"><h3>${esc(c.name)}</h3><div class="pl-qrc">${svg}</div><p class="small">${t("pl_qr_h")}</p>
      <div class="row"><a class="cta" download="QR-${esc(slug(c.name) || k)}.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}">${t("pl_qr_dl")}</a><button type="button" class="cta ghost" id="pl-copy">${t("pl_qr_copy")}</button></div></div>`);
    const b = $("#pl-copy"); if (b) b.onclick = () => { try { navigator.clipboard.writeText(url); toast(t("pl_qr_copied")); } catch (e) {} };
  } catch (e) { toast(errMsg(e)); }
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
  $("#ad-body").innerHTML = `<div class="panel"><div class="row-h"><h3>${t("ad_secs")}</h3><button class="cta small" data-ads="new">${ic("plus")}${t("ad_new_sec")}</button></div>
    <p class="hint left">${t("ad_secs_hint")} ${t("ad_sec_dd_hint")}</p>
    <div class="tbl sec-dd">${SECLIST.map(s => `<div class="tr-u sec-row" data-sid="${esc(s.id)}"><button type="button" class="sec-grip" aria-label="${t("ad_sec_drag")}">${ic("grip")}</button><span class="vt-av" style="background:${esc(s.col)};color:#111">${ic(famIc(s.fam))}</span><span class="u-n"><b>${esc(loc(s.name))}</b><small>${s.cnt === false ? `<em class="nc">${t("ad_sec_nc")}</em> · ` : ""}${t("fam_" + (s.fam || "e"))} · ${(s.items || []).length} ${t("cards_n")}</small></span><span class="u-a"><button class="mini-btn" data-ads="edit" data-id="${esc(s.id)}">${t("edit")}</button></span></div>`).join("")}</div></div>`;
}
/* glisser-déposer des sections (souris et doigt) : la nouvelle position devient l'ordre de l'album */
document.addEventListener("pointerdown", e => {
  const g = e.target.closest && e.target.closest(".sec-grip"); if (!g) return;
  const row = g.closest(".sec-row"), box = row.parentElement; e.preventDefault();
  row.classList.add("drag"); box.classList.add("dragging"); // écoute sur document : déplacer la ligne dans le DOM ferait perdre la capture
  const move = ev => {
    const y = ev.clientY, rows = [...box.querySelectorAll(".sec-row")].filter(r => r !== row);
    const next = rows.find(r => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; });
    if (next) { if (row.nextElementSibling !== next) box.insertBefore(row, next); } else if (box.lastElementChild !== row) box.appendChild(row);
    if (y < 70) scrollBy(0, -12); else if (y > innerHeight - 90) scrollBy(0, 12);
  };
  const up = async () => {
    document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
    row.classList.remove("drag"); box.classList.remove("dragging");
    const ids = [...box.querySelectorAll(".sec-row")].map(r => r.dataset.sid), upd = {};
    ids.forEach((id, i) => { if ((SECS[id] || {}).ord !== i + 1) upd[`sections/${id}/ord`] = i + 1; });
    if (!Object.keys(upd).length) return;
    try { await db.ref().update(upd); toast(t("ad_sec_moved")); } catch (er) { toast(t("err_generic")); renderAdmin(); }
  };
  document.addEventListener("pointermove", move); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
});
function adSecSheet(id) {
  const s = id ? SECS[id] : { fam: "e", ord: SECLIST.length + 1, ic: "", col: "#FCD900", name: {}, sub: {} };
  openSheet(`<form id="f-sec" class="form"><h3>${id ? esc(loc(s.name)) : t("ad_new_sec")}</h3>
    <label>${t("ad_fam")}<select name="fam">${["e", "v", "l", "x"].map(f => `<option value="${f}"${s.fam === f ? " selected" : ""}>${t("fam_" + f)}</option>`).join("")}</select></label>
    <div class="lgw" data-lg="fr"><label class="lgh">${t("ad_sec_name")}${lgPills()}</label>${LANGS.map(l => `<input data-l="${l}" name="name_${l}" maxlength="40" value="${esc(trv(s.name, l))}"${l === "fr" ? " required" : ` placeholder="${t("ad_tr_ph", l.toUpperCase())}"`}>`).join("")}</div>
    <div class="lgw" data-lg="fr"><label class="lgh">${t("ad_sec_sub")}${lgPills()}</label>${LANGS.map(l => `<input data-l="${l}" name="sub_${l}" maxlength="80" value="${esc(trv(s.sub, l))}"${l === "fr" ? "" : ` placeholder="${t("ad_tr_ph", l.toUpperCase())}"`}>`).join("")}</div>
    <label class="chk"><input type="checkbox" name="cnt"${s.cnt !== false ? " checked" : ""}> ${t("ad_sec_cnt")}</label><small class="hint left">${t("ad_sec_cnt_h")}</small>
    <div class="row"><label>${t("ad_icon")}<input name="ic" maxlength="4" value="${esc(s.ic || "")}"></label><label>${t("ad_color")}<input name="col" type="color" value="${esc(s.col || "#8fd3ff")}"></label><input name="ord" type="hidden" value="${esc(s.ord || 0)}"></div>
    <div class="row"><button class="cta">${t("save")}</button>${id ? `<button type="button" class="cta danger" id="sec-del">${ic("trash")}${t("delete")}</button>` : ""}</div></form>`);
  const f = $("#f-sec");
  f.addEventListener("submit", async e => {
    e.preventDefault();
    let sid = id || slug(f.name_fr.value) || "section"; if (!id) { let n = 1, b = sid; while (SECS[sid]) sid = `${b}-${++n}`; }
    const v = { ...(id ? SECS[id] : {}), fam: f.fam.value, ord: +f.ord.value || 0, ic: f.ic.value.trim(), col: f.col.value, name: tri(f.name_fr.value.trim(), f.name_en.value.trim(), f.name_de.value.trim()), sub: tri(f.sub_fr.value.trim(), f.sub_en.value.trim(), f.sub_de.value.trim()), cnt: f.cnt.checked ? null : false };
    try { await db.ref(`sections/${sid}`).set(v); toast(t("saved")); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
  if (id) $("#sec-del").addEventListener("click", async () => {
    if (Object.values(CARDS).some(c => c.sec === id)) { toast(t("ad_sec_not_empty")); return; }
    if (!confirm(t("ad_confirm_del", loc(s.name)))) return;
    try { await db.ref(`sections/${id}`).remove(); closeSheet(); renderAdmin(); } catch (er) { toast(t("err_generic")); }
  });
}
/* Admin › fêtes et événements : cartes repliées (icône, dates, paquets), un clic pour les réglages */
const FETE_IC = { noel: ["🎄", "#FDE2E3"], nyear: ["🥂", "#FFF4B8"], paques: ["🐣", "#E4EBFE"], ete: ["☀️", "#FFE7AD"], fetenat: ["🇱🇺", "#DDF2FB"] };
const evDm = (s, y) => { if (!s) return ""; const d = new Date(s + "T12:00:00"); return d.toLocaleDateString(LANG === "en" ? "en-GB" : LANG === "de" ? "de-DE" : "fr-FR", y ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" }); };
const evSpan = (f, to, y) => !f ? "" : !to || f === to ? evDm(f, y) : evDm(f, y && f.slice(0, 4) !== to.slice(0, 4)) + " → " + evDm(to, y);
const evCard = ({ cls, data, open, icon, bg, name, sub, tog, body }) => `<details class="evc ${cls || ""}${tog === false ? " off" : ""}" ${data}${open ? " open" : ""}>
  <summary class="evc-h"><span class="evc-ic" style="background:${bg}">${icon}</span><span class="evc-t"><b>${esc(name)}</b><small>${sub}</small></span>${tog == null ? "" : `<span class="evc-sw" role="switch" aria-checked="${tog}" title="${t("ad_fete_on")}"><input type="checkbox" name="on"${tog ? " checked" : ""} tabindex="-1"><i></i></span>`}<span class="evc-chev">${ic("chev")}</span></summary>
  <div class="evc-b">${body}</div></details>`;
const thName = x => (x && SKINS[x] && SKINS[x].label && loc(SKINS[x].label)) || t("ad_ev_th_" + (x || "none")); // nom d'un habillage (label dans SKINS pour un nouveau thème)
const thShort = x => thName(x).replace(/\s*\(.*\)$/, "");
const mdShow = s => okMD(s) ? s.slice(3) + "/" + s.slice(0, 2) : "", mdRead = v => { const m = String(v || "").trim().match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})$/); if (!m) return null; const s = String(m[2]).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0"); return okMD(s) ? s : null; };
const feteRow = ([k, f0, t0, p0, , g0]) => { const o = FETES[k] || {}, pq = k === "paques", pk = o.packs == null ? p0 : o.packs, nx = Object.values(feteEvents(dayNum(), { [k]: { ...o, off: false } })).filter(e => e.theme === k && dateDay(e.to) >= dayNum()).sort((a, b) => a.from.localeCompare(b.from))[0];
  const fv = pq ? (o.from == null || o.from === "" ? -f0 : o.from) : mdShow(okMD(o.from) ? o.from : f0), tv = pq ? (o.to == null || o.to === "" ? t0 : o.to) : mdShow(okMD(o.to) ? o.to : t0);
  const sub = o.off ? t("ad_fete_offd") : `${nx ? evSpan(nx.from, nx.to) : ""} · ${pk ? t("ad_fete_gift_s", pk, nx ? evDm(nx.gift) : "") : t("ad_ev_np", 0)}`, gv = pq ? "" : mdShow(okMD(o.gift) ? o.gift : g0);
  return evCard({ cls: "fete-row", data: `data-k="${k}"`, icon: FETE_IC[k][0], bg: FETE_IC[k][1], name: thShort(k), sub, tog: !o.off,
    body: `<div class="evc-g">${pq ? `<label>${t("ad_fete_bef")}<input name="from" type="number" min="0" max="14" value="${esc(fv)}"></label><label>${t("ad_fete_aft")}<input name="to" type="number" min="0" max="14" value="${esc(tv)}"></label>`
      : `<label>${t("ad_fete_from")}<input name="from" inputmode="numeric" maxlength="5" placeholder="JJ/MM" value="${esc(fv)}"></label><label>${t("ad_fete_to")}<input name="to" inputmode="numeric" maxlength="5" placeholder="JJ/MM" value="${esc(tv)}"></label>`}
      </div><div class="evc-g two"><label>${t("ad_ev_packs")}<input name="packs" type="number" min="0" max="10" value="${esc(pk)}"></label>${pq ? `<label>${t("ad_fete_gift")}<input value="${esc(t("ad_fete_easter"))}" disabled></label>` : `<label>${t("ad_fete_gift")}<input name="gift" inputmode="numeric" maxlength="5" placeholder="JJ/MM" value="${esc(gv)}"></label>`}</div>
      ${nx ? `<p class="evc-note">${t("ad_fete_next", evSpan(nx.from, nx.to, true))}${pk ? " · " + t("ad_fete_gift_n", evDm(nx.gift, true)) : ""}</p>` : ""}` }); };
const evRow = (e, open) => { const nm = (e.name && (e.name.fr || (typeof e.name === "string" ? e.name : ""))) || "", pk = e.packs == null ? 1 : e.packs, past = e.to && dateDay(e.to) < dayNum();
  return evCard({ cls: "ev-row" + (past ? " past" : ""), data: `data-id="${esc(e.id)}"`, open, icon: "📅", bg: "#F1F2F4", name: loc(e.name) || t("ad_ev_new"),
    sub: `${e.from ? evSpan(e.from, e.to, true) : t("ad_ev_nodate")} · ${t("ad_ev_np", pk)}${past ? " · " + t("ad_ev_past") : ""}`,
    body: `<label class="evc-w">${t("ad_ev_name")}<input name="name" maxlength="40" value="${esc(nm)}" placeholder="Halloween, Townhall…"></label>
      <div class="evc-g two"><label>EN<input name="name_en" maxlength="40" value="${esc((e.name && e.name.en) || "")}" placeholder="${t("ad_tr_ph", "EN")}"></label><label>DE<input name="name_de" maxlength="40" value="${esc((e.name && e.name.de) || "")}" placeholder="${t("ad_tr_ph", "DE")}"></label></div>
      <div class="evc-g two"><label>${t("ad_ev_from")}<input name="from" type="date" value="${esc(e.from || "")}"></label><label>${t("ad_ev_to")}<input name="to" type="date" value="${esc(e.to || "")}"></label></div>
      <div class="evc-g two"><label>${t("ad_ev_packs")}<input name="packs" type="number" min="0" max="10" value="${esc(pk)}"></label></div>
      <button type="button" class="evc-del" data-evdel>${ic("trash")}${t("ad_ev_del")}</button>` }); };
function adCfg() {
  const c = { ...DEF, ...CFG }, W = { ...DEF.weights, ...(c.weights || {}) }, S = { ...DEF.seniority, ...(c.seniority || {}) }, G = { ...DEF.garage, ...(c.garage || {}) };
  const fl = (key, input) => `<label>${t(key)}<small class="cfg-h">${t(key + "_h")}</small>${input}</label>`;
  $("#ad-body").innerHTML = `<div class="panel mt-cfg" id="mt-cfg"></div><form id="f-cfg" class="panel form"><h3>${t("ad_cfg")}</h3>
    <h4 class="grp">${t("cfg_g_packs")}</h4>
    <div class="row wrap">
      ${fl("cfg_ppd", `<input name="packsPerDay" type="number" min="0" max="20" value="${c.packsPerDay}">`)}
      ${fl("cfg_size", `<input name="packSize" type="number" min="1" max="10" value="${c.packSize}">`)}
      ${fl("cfg_cap", `<input name="cap" type="number" min="1" max="100" value="${c.cap}">`)}
      ${fl("cfg_welcome", `<input name="welcome" type="number" min="0" max="50" value="${c.welcome}">`)}
      <label class="chk"><input type="checkbox" name="weekends"${c.weekends ? " checked" : ""}> ${t("cfg_weekends")}</label><label class="chk"><input type="checkbox" name="plAll"${c.plAll !== false ? " checked" : ""}> ${t("cfg_plall")}</label></div>
    <h4 class="grp">${t("cfg_g_cal")}</h4>
    <div class="row wrap">${fl("cfg_start", `<input name="start" type="date" value="${esc(c.start || "")}">`)}${fl("cfg_end", `<input name="end" type="date" value="${esc(c.end || "")}">`)}</div>
    <h4 class="grp">${t("cfg_g_trade")}</h4>
    <div class="row wrap">${fl("cfg_tmax", `<input name="tradeMax" type="number" min="1" max="10" value="${c.tradeMax}">`)}${fl("cfg_ttl", `<input name="tradeTtlH" type="number" min="1" max="720" value="${c.tradeTtlH}">`)}</div>
    <h4 class="grp">${t("cfg_weights")}</h4><p class="hint left">${t("cfg_weights_hint")}</p>
    <div class="row wrap">${RARS.slice().reverse().map(r => `<label>${RL(r)}<input name="w_${r}" type="number" step="0.001" min="0" value="${W[r]}"></label>`).join("")}</div>
    <h4 class="grp">${t("cfg_sen")}</h4><p class="hint left">${t("cfg_sen_hint")}</p>
    <div class="row wrap">${["R", "E", "L", "M"].map(r => `<label>${RL(r)} ≥ <input name="s_${r}" type="number" min="0" max="60" value="${S[r]}"></label>`).join("")}</div>
    <h4 class="grp">${t("cfg_gar")}</h4><p class="hint left">${t("cfg_gar_hint")}</p>
    <div class="row wrap">${["R", "E", "L"].map(r => `<label>${RL(r)} ≤ <input name="g_${r}" type="number" min="0" max="999" value="${G[r]}"></label>`).join("")}</div>
    <button class="cta">${t("save")}</button></form>
    <form id="f-fete" class="panel form"><h3>${t("ad_fete")}</h3><p class="hint left">${t("ad_fete_h")}</p>
      <div id="fete-rows">${FETE_DEF.map(feteRow).join("")}</div>
      <button class="cta evc-save">${t("save")}</button></form>
    <form id="f-ev" class="panel form"><h3>${t("ad_ev")}</h3><p class="hint left">${t("ad_ev_h")}</p>
      <div id="ev-rows">${evList().sort((a, b) => String(a.from || "").localeCompare(String(b.from || ""))).map(e => evRow(e)).join("")}</div>
      ${evList().length ? "" : `<p class="evc-empty">${t("ad_ev_none")}</p>`}<button type="button" class="evc-add" id="ev-add">${ic("plus")}${t("ad_ev_add")}</button><button class="cta evc-save">${t("save")}</button></form>`;
  $("#fete-rows").addEventListener("click", e => { const sw = e.target.closest(".evc-sw"); if (!sw) return; e.preventDefault(); const cb = sw.querySelector("input"); cb.checked = !cb.checked; sw.setAttribute("aria-checked", cb.checked); const r = sw.closest(".fete-row"); r.classList.toggle("off", !cb.checked); const sm = r.querySelector(".evc-t small"); if (!cb.checked) { sm.dataset.on = sm.textContent; sm.textContent = t("ad_fete_offd"); } else if (sm.dataset.on) sm.textContent = sm.dataset.on; });
  $("#f-fete").addEventListener("submit", async e => {
    e.preventDefault(); const v = {}; let bad = false;
    document.querySelectorAll("#fete-rows .fete-row").forEach(r => { const k = r.dataset.k, q = n => r.querySelector(`[name="${n}"]`), o = { packs: Math.max(0, Math.min(10, +q("packs").value || 0)) };
      if (!q("on").checked) o.off = true;
      if (k === "paques") { o.from = Math.max(0, Math.min(14, +q("from").value || 0)); o.to = Math.max(0, Math.min(14, +q("to").value || 0)); }
      else { const f = mdRead(q("from").value), to = mdRead(q("to").value); if (!f || !to) { bad = true; r.open = true; r.querySelector(f ? '[name="to"]' : '[name="from"]').focus(); return; } const g = mdRead(q("gift").value); if (!g) { bad = true; r.open = true; q("gift").focus(); return; } o.from = f; o.to = to; o.gift = g; }
      v[k] = o; });
    if (bad) { toast(t("ad_fete_bad")); return; }
    try { await db.ref("config/fetes").set(v); toast(t("saved")); adCfg(); } catch (er) { toast(t("err_generic")); }
  });
  $("#ev-add").addEventListener("click", () => { $("#ev-rows").insertAdjacentHTML("beforeend", evRow({ id: "ev" + Date.now().toString(36), packs: 1 }, true)); const em = $(".evc-empty"); if (em) em.remove(); const n = $("#ev-rows").lastElementChild.querySelector("[name=name]"); n.focus(); });
  $("#ev-rows").addEventListener("click", e => { const x = e.target.closest("[data-evdel]"); if (x) x.closest(".ev-row").remove(); });
  $("#f-ev").addEventListener("submit", async e => {
    e.preventDefault(); const v = {};
    document.querySelectorAll("#ev-rows .ev-row").forEach(r => { const q = n => r.querySelector(`[name="${n}"]`).value.trim(); if (!q("name") || !q("from")) return;
      v[r.dataset.id] = { name: { fr: q("name"), en: q("name_en") || q("name"), de: q("name_de") || q("name") }, from: q("from"), to: q("to") || q("from"), packs: Math.max(0, Math.min(10, +q("packs") || 0)) }; }); // plus d'habillage pour les événements : seules les fêtes de chaque année ont leur look
    try { await db.ref("config/events").set(Object.keys(v).length ? v : null); toast(t("saved")); } catch (er) { toast(t("err_generic")); }
  });
  meetCfgUI(); cfgUI($("#f-cfg"));
  $("#f-cfg").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, n = x => +f[x].value;
    const v = { packsPerDay: n("packsPerDay"), packSize: n("packSize"), cap: n("cap"), welcome: n("welcome"), weekends: f.weekends.checked, plAll: f.plAll.checked, start: f.start.value, end: f.end.value, tradeMax: n("tradeMax"), tradeTtlH: n("tradeTtlH"),
      weights: Object.fromEntries(RARS.map(r => [r, +f["w_" + r].value])), seniority: Object.fromEntries(["R", "E", "L", "M"].map(r => [r, n("s_" + r)])), garage: Object.fromEntries(["R", "E", "L"].map(r => [r, n("g_" + r)])) };
    try { await db.ref("config/game").set(v); toast(t("saved")); } catch (er) { toast(t("err_generic")); }
  });
}
/* réglages du jeu : rythme en 1 tap (préréglages) + « Personnaliser » en cadrans ; enregistrement automatique */
const CZ_PRE = [["calm", 1, 5, 5], ["norm", 2, 5, 10], ["gen", 3, 6, 15]];
const CZ_RC = { C: "#B9BDC5", R: "#9DB4F3", E: "#C98A4B", L: "#FCD900", M: "#000" };
let CZ_TAB = "pk", CZ_SEL = "M", CZ_OPEN = false; // gardés quand l'enregistrement automatique redessine la page
function cfgUI(f) {
  if (!f) return;
  const h3 = f.querySelector("h3"), raw = document.createElement("div"); raw.hidden = true;
  [...f.children].filter(c => c !== h3).forEach(c => raw.appendChild(c)); raw.querySelectorAll("button").forEach(b => b.remove()); f.appendChild(raw);
  const inp = n => f.querySelector(`[name="${n}"]`), val = n => +((inp(n) || {}).value || 0);
  let tm = 0; const save = () => { clearTimeout(tm); tm = setTimeout(() => f.requestSubmit(), 700); };
  const pre = document.createElement("div"); pre.className = "cz-pre";
  const cust = document.createElement("details"); cust.className = "acc cz-cust";
  cust.innerHTML = `<summary><span class="acc-ic">${ic("tools")}</span><span class="acc-t"><b>${t("cz_custom")}</b><small class="acc-sum">${t("cz_custom_s")}</small></span><i class="acc-chev" aria-hidden="true"></i></summary><div class="acc-in"></div>`;
  const box = cust.lastElementChild; cust.open = CZ_OPEN; cust.addEventListener("toggle", () => { CZ_OPEN = cust.open; });
  const drawPre = () => { pre.innerHTML = `<h4 class="grp">${t("cz_rythm")}</h4>${CZ_PRE.map(([k, a, b, c], i) => `<button type="button" class="cz-preb" data-pre="${i}" aria-pressed="${val("packsPerDay") === a && val("packSize") === b && val("cap") === c}"><span class="acc-ic">${ic("pack")}</span><span class="acc-t"><b>${t("cz_" + k)}</b><small>${t("cz_pre_s", a, b)}</small></span><i class="cz-ck">✓</i></button>`).join("")}`; };
  const dial = (n, lab, unit) => inp(n) ? `<div class="cz-dial" data-n="${n}"><small>${lab}</small><b>${val(n)}${unit ? `<i>${unit}</i>` : ""}</b><span><button type="button" data-d="-1" aria-label="−">−</button><button type="button" data-d="1" aria-label="+">+</button></span></div>` : "";
  const tg = (n, l) => `<button type="button" class="tgl" role="switch" aria-checked="${inp(n).checked}" data-chk="${n}"><span><b>${l}</b></span><i><b></b></i></button>`;
  const fd = v => new Intl.DateTimeFormat(LANG, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(v + "T12:00:00Z"));
  const chip = (n, lab, ph) => `<label class="cz-dchip"><small>${lab}</small><b>${inp(n).value ? fd(inp(n).value) : ph}</b><input type="date" data-n="${n}" value="${esc(inp(n).value)}" aria-label="${lab}"></label>`;
  const R5 = ["C", "R", "E", "L", "M"];
  const draw = () => {
    const tot = R5.reduce((a, r) => a + val("w_" + r), 0) || 1, one = r => Math.max(1, Math.round(tot / (val("w_" + r) || .001)));
    const yrs = ["R", "E", "L", "M"].map(r => [r, val("s_" + r)]), mx = Math.max(25, ...yrs.map(x => x[1] + 3));
    const T = { pk: `<div class="cz-dials">${dial("packsPerDay", t("cz_ppd"))}${dial("packSize", t("cz_size"))}${dial("cap", t("cz_cap"))}${dial("welcome", t("cz_welcome"))}</div>
        <div class="cz-togs">${tg("weekends", t("cz_we"))}${tg("plAll", t("cz_plall"))}</div>
        <div class="cz-dates">${chip("start", t("cz_start"), t("cz_now"))}<span class="cz-arr">→</span>${chip("end", t("cz_end"), t("cz_noend"))}</div>`,
      tr: `<div class="cz-dials">${dial("tradeMax", t("cz_tmax"))}${dial("tradeTtlH", t("cz_ttl"), "h")}</div>`,
      rar: `<div class="cz-blk"><small class="cz-bh">${t("cz_odds")}</small>
          <div class="cz-bar">${R5.map(r => `<button type="button" data-sel="${r}" aria-pressed="${CZ_SEL === r}" style="flex:${Math.max(val("w_" + r) / tot, .045)};background:${CZ_RC[r]}" aria-label="${RL(r)}"></button>`).join("")}</div>
          <div class="cz-legs">${R5.map(r => `<button type="button" data-sel="${r}" aria-pressed="${CZ_SEL === r}"><i style="background:${CZ_RC[r]}"></i>${RL(r)}</button>`).join("")}</div>
          <div class="cz-selr"><i style="background:${CZ_RC[CZ_SEL]}"></i><em>${t("cz_one", one(CZ_SEL))}</em>${CZ_SEL === "C" ? "" : `<span class="cz-pm" data-w="${CZ_SEL}"><button type="button" data-d="1" aria-label="${t("cz_rarer")}">−</button><button type="button" data-d="-1" aria-label="${t("cz_commoner")}">+</button></span>`}</div></div>
        <div class="cz-blk"><small class="cz-bh">${t("cz_sen")}</small>
          <div class="cz-frise"><span class="cz-fl"></span>${yrs.map(([r, y], j) => `<span class="cz-fm${j % 2 ? " up" : ""}" style="left:${y / mx * 100}%"><i style="background:${CZ_RC[r]}"></i><small>${t("cz_yrs", y)}</small></span>`).join("")}</div>
          <div class="cz-dials">${yrs.map(([r]) => dial("s_" + r, RL(r), t("cz_y"))).join("")}</div><p class="hint left">${t("cfg_sen_hint")}</p></div>
        <div class="cz-blk"><small class="cz-bh">${t("cz_gar")}</small><div class="cz-dials three">${["R", "E", "L"].map(r => dial("g_" + r, RL(r))).join("")}</div></div>` };
    box.innerHTML = `<div class="seg cz-tab" role="tablist">${[["pk", t("cz_t_pk")], ["tr", t("cz_t_tr")], ["rar", t("cz_t_rar")]].map(([k, l]) => `<button type="button" role="tab" data-ct="${k}" aria-selected="${CZ_TAB === k}">${l}</button>`).join("")}</div><div class="cz-body">${T[CZ_TAB]}</div>`;
  };
  pre.addEventListener("click", e => { const b = e.target.closest("[data-pre]"); if (!b) return; const [k, a, s2, c] = CZ_PRE[+b.dataset.pre]; inp("packsPerDay").value = a; inp("packSize").value = s2; inp("cap").value = c; drawPre(); draw(); save(); });
  box.addEventListener("click", e => {
    const ct = e.target.closest("[data-ct]"); if (ct) { CZ_TAB = ct.dataset.ct; draw(); return; }
    const sl = e.target.closest("[data-sel]"); if (sl) { CZ_SEL = sl.dataset.sel; draw(); return; }
    const pm = e.target.closest(".cz-pm button"); if (pm) { const i = inp("w_" + pm.parentElement.dataset.w); i.value = +(Math.max(0.001, +i.value * (+pm.dataset.d > 0 ? 0.8 : 1.25))).toFixed(3); draw(); save(); return; }
    const b = e.target.closest(".cz-dial button"); if (b) { const n = b.closest(".cz-dial").dataset.n, i = inp(n), mn = +i.min || 0, mx = +i.max || 999; i.value = Math.max(mn, Math.min(mx, (+i.value || 0) + +b.dataset.d)); draw(); drawPre(); const nd = box.querySelector(`.cz-dial[data-n="${n}"]`); if (nd) nd.classList.add("bump"); save(); return; }
    const c = e.target.closest("[data-chk]"); if (c) { const i = inp(c.dataset.chk); i.checked = !i.checked; c.setAttribute("aria-checked", i.checked); save(); }
  });
  box.addEventListener("change", e => { const d = e.target.closest(".cz-dchip input"); if (d) { inp(d.dataset.n).value = d.value; draw(); save(); } });
  drawPre(); draw(); f.insertBefore(pre, raw); f.insertBefore(cust, raw);
}
/* réglage des rencontres : interrupteur + périodes + intégration des nouveaux (enregistré tout de suite) */
function meetCfgUI() {
  const box = $("#mt-cfg"); if (!box) return;
  const fd = d => new Intl.DateTimeFormat(LANG, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
  const sw = (on, k, l, h) => `<button type="button" class="tgl mt-tgl" role="switch" aria-checked="${on}" data-mtsw="${k}"><span><b>${l}</b><small>${h}</small></span><i><b></b></i></button>`;
  const save = v => db.ref("config/meet").update(v).catch(() => toast(t("err_generic")));
  const draw = () => {
    const c = meetC(), P = Object.entries(c.per || {}).filter(([, p]) => p && p.from).sort((a, b) => a[1].from.localeCompare(b[1].from)), all = meetAll(c), nb = meetNewbies(c);
    box.innerHTML = `<h3>${t("mt_t")}</h3>${sw(c.on !== false, "on", t("mt_all"), t("mt_all_h"))}
      <div class="mt-per"><small class="mt-lab">${t("mt_per")}</small><div class="mt-chips">${P.map(([id, p]) => `<span class="mt-chip">${fd(p.from)} → ${fd(p.to || p.from)}<button type="button" data-mtdel="${id}" aria-label="${t("delete")}">${ic("x")}</button></span>`).join("") || `<span class="hint left">${t("mt_per_none")}</span>`}</div>
        <div class="mt-add"><label>${t("mt_from")}<input type="date" id="mt-d1"></label><label>${t("mt_to")}<input type="date" id="mt-d2"></label><button type="button" class="cta ghost small" data-mtadd>${ic("plus")}${t("mt_add")}</button></div></div>
      ${sw(c.integ !== false, "integ", t("mt_integ"), t("mt_integ_h"))}
      ${c.integ !== false ? `<label class="mt-days"><span>${t("mt_days_a")}</span><input type="number" id="mt-days" min="1" max="120" value="${+c.days || 30}"><span>${t("mt_days_b")}</span></label>` : ""}
      <div class="mt-state${all ? " on" : nb.length ? " mid" : ""}"><b>${all ? t("mt_s_on") : nb.length ? t("mt_s_new") : t("mt_s_off")}</b><small>${all ? t("mt_s_on_h") : nb.length ? t("mt_s_new_h", nb.map(k => BYK[k] ? BYK[k].n : k).join(", ")) : t("mt_s_off_h")}</small></div>`;
  };
  box.addEventListener("click", e => {
    const w = e.target.closest("[data-mtsw]"); if (w) { const k = w.dataset.mtsw, c = meetC(), v = c[k] === false; MEETC = { ...c, [k]: v }; save({ [k]: v }); draw(); return; }
    const d = e.target.closest("[data-mtdel]"); if (d) { const per = { ...(meetC().per || {}) }; delete per[d.dataset.mtdel]; MEETC = { ...meetC(), per }; db.ref("config/meet/per/" + d.dataset.mtdel).remove().catch(() => toast(t("err_generic"))); draw(); return; }
    if (e.target.closest("[data-mtadd]")) { const a = $("#mt-d1").value, b = $("#mt-d2").value || a; if (!okSince(a) || !okSince(b) || b < a) { toast(t("mt_bad")); return; } const id = "p" + Date.now().toString(36); MEETC = { ...meetC(), per: { ...(meetC().per || {}), [id]: { from: a, to: b } } }; db.ref("config/meet/per/" + id).set({ from: a, to: b }).catch(() => toast(t("err_generic"))); draw(); }
  });
  box.addEventListener("change", e => { if (e.target.id === "mt-days") { const v = Math.max(1, Math.min(120, +e.target.value || 30)); MEETC = { ...meetC(), days: v }; save({ days: v }); draw(); } });
  draw();
}
async function recalcRarities() {
  const upd = {}; let n = 0;
  Object.entries(CARDS).forEach(([k, c]) => { if (!c.rf && (c.fam === "e" ? c.yr : c.fam === "v")) { const r = autoRar(c.fam, c.yr, c.qty); if (r !== c.r) { upd[`cards/${k}/r`] = r; n++; } } });
  try { if (n) await db.ref().update(upd); toast(t("ad_recalc_done", n)); } catch (e) { toast(t("err_generic")); }
}

/* ═════════ événements ═════════ */
document.addEventListener("toggle", e => { if (e.target.matches && e.target.matches("[data-annd]")) ANN_OPEN = e.target.open; }, true);
document.addEventListener("click", e => {
  const vt = e.target.closest("[data-vt]"); if (vt && TAB === "trades" || vt && vt.dataset.vt === "gotok") { trClick(vt); return; }
  if (vt && vt.dataset.vt === "zoom") { openModal(vt.dataset.k); return; }
  if (e.target.closest("[data-theme-tgl]")) { setTheme(THEME === "dark" ? "light" : "dark"); return; }
  if (e.target.closest("[data-push-tgl]")) { setPush(!pushOn()); return; }
  { const pa = e.target.closest("[data-pask]"); if (pa) { pushAnswer(pa.dataset.pask); return; } }
  if (e.target.closest("[data-nt-all]")) { e.stopPropagation(); markRead(); return; }
  { const n = e.target.closest("[data-nt]"); if (n) markRead(n.dataset.nt); }
  const mc = e.target.closest("[data-mycard]"); if (mc && ACC && ACC.card) { openModal(ACC.card, [ACC.card]); return; }
  { const gb = e.target.closest("[data-gold]"); if (gb && !gb.disabled) { claimGold(gb); return; } }
  { const dq = e.target.closest("[data-dq]"); if (dq) { answerDQ(dq); return; } }
  if (e.target.closest("[data-dqopen]")) { dqSheet(); return; }
  { const ae = e.target.closest("[data-adquick]"); if (ae && isAdmin()) { closeModal(); adQuickSheet(ae.dataset.adquick); return; } }
  { const ar = e.target.closest("[data-arch]"); if (ar) { const a = ar.dataset.arch; if (a === "ask") archAsk(ar.dataset.k); else if (a === "restore") archRestore(ar.dataset.k); return; } }
  { const g1 = e.target.closest("[data-gk1]"); if (g1) { openModal(g1.dataset.gk1, g1.dataset.gkl ? g1.dataset.gkl.split(",") : [g1.dataset.gk1]); return; } }
  { const hr = e.target.closest("[data-hrk]"); if (hr) { HRK = hr.dataset.hrk; try { localStorage.setItem("acl_hrk", HRK); } catch (er) {} const b = $("#htop"); if (b) b.outerHTML = topHTML(); return; } }
  { const rg = e.target.closest("[data-rkgo]"); if (rg) RK = rg.dataset.rkgo; }
  const g = e.target.closest("[data-go]"); if (g) { closeSheet(); go(g.dataset.go); return; }
  const l = e.target.closest("[data-lang]"); if (l) { setLang(l.dataset.lang); return; }
  const a = e.target.closest("[data-act]");
  if (a) { if (a.dataset.act === "logout") auth.signOut(); else if (a.dataset.act === "again") { const pk = packInfo(); if ((pk.stock || 0) + (pk.bonus || 0) > 0) renderPacks(); else go("album"); } return; }
  if (e.target.closest("#vg-prev")) { turn(-1); return; }
  if (e.target.closest("#vg-next")) { turn(1); return; }
  const p = e.target.closest("[data-pg]"); if (p) { goPage(+p.dataset.pg); return; }
  const s = e.target.closest("#vg-book .stk"); if (s && !swiped) { openModal(s.dataset.k); return; }
  const am = e.target.closest("[data-amode]"); if (am) { AMODE = am.dataset.amode; try { localStorage.setItem("acl_amode", AMODE); } catch (er) {} renderAlbumView(); return; }
  const af = e.target.closest("[data-af]"); if (af) { AF = af.dataset.af === AF ? "all" : af.dataset.af; renderGrid(); return; }
  const gk = e.target.closest("[data-gk]"); if (gk) { openModal(gk.dataset.gk, [...document.querySelectorAll("#agrid [data-gk]")].map(x => x.dataset.gk)); return; }
  const qf = e.target.closest("[data-qf]"); if (qf) { QF = qf.dataset.qf; renderQuiz(); return; }
  const qz = e.target.closest("[data-quiz]"); if (qz) { openQuiz(qz.dataset.quiz); return; }
  const qa = e.target.closest("[data-qa]"); if (qa && !qa.disabled) { answerQuiz(qa.dataset.qk, +qa.dataset.qa, qa); return; }
  if (e.target.closest("[data-qnext]")) { const nx = quizPending()[0]; if (nx) openQuiz(nx.k); return; }
  const rk = e.target.closest("[data-rk]"); if (rk && TAB === "rank") { RK = rk.dataset.rk; renderRank(); return; }
  const ad = e.target.closest("[data-ad]"); if (ad) { AD = ad.dataset.ad; renderAdmin(); return; }
  { const dm = e.target.closest("[data-dam]"); if (dm && TAB === "admin") { daMergeSheet(dm.dataset.dam); return; } }
  const au = e.target.closest("[data-au]"); if (au) { adUserSheet(au.closest("[data-u]").dataset.u); return; }
  const adc = e.target.closest("[data-adc]");
  if (adc) { const x = adc.dataset.adc; if (x === "new") adCardSheet(null); else if (x === "edit") adCardSheet(adc.dataset.k); else if (x === "rar") recalcRarities(); else if (x === "stats") call("adminRefreshAll").then(r => toast(t("ad_stats_done", r.n))).catch(er => toast(errMsg(er))); return; }
  const ads = e.target.closest("[data-ads]"); if (ads) { adSecSheet(ads.dataset.ads === "edit" ? ads.dataset.id : null); return; }
  if (swiped) swiped = false;
});
document.addEventListener("change", e => { if (e.target.id === "vg-secsel") goPage(+e.target.value);
  if (e.target.matches("[data-sigtog]")) { SHOWSIG = e.target.checked; try { localStorage.setItem("acl_sig", SHOWSIG ? "1" : "0"); } catch (er) {} renderAlbumView(); } });
document.addEventListener("input", e => {
  if (e.target.id === "aq") { AQ = e.target.value; renderGrid(true); return; } // seuls les résultats changent : le champ (et le clavier) restent tels quels
  if (e.target.id === "vt-msg") { TR.msg = e.target.value.slice(0, 120); const n = $("#vt-msg-n"); if (n) n.textContent = `${TR.msg.length} / 120`; }
});
let sx = null, swiped = false;
document.addEventListener("pointerdown", e => { if (e.pointerType !== "touch" && e.target.closest("#vg-book")) { sx = e.clientX; swiped = false; } });
document.addEventListener("pointerup", e => { if (sx === null || e.pointerType === "touch") return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) { swiped = true; turn(dx < 0 ? 1 : -1); } });
let tx0 = null, ty0 = 0;
document.addEventListener("touchstart", e => { if (e.target.closest("#vg-book")) { tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; swiped = false; } }, { passive: true });
document.addEventListener("touchend", e => { if (tx0 === null) return; const t0 = e.changedTouches[0], dx = t0.clientX - tx0, dy = t0.clientY - ty0; tx0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = true; turn(dx < 0 ? 1 : -1); } }, { passive: true });
document.addEventListener("keydown", e => {
  const m = $("#vg-modal");
  if (m && !m.hidden && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { stepModal(e.key === "ArrowRight" ? 1 : -1); return; }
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
    <div class="brand big"><img class="acl-logo lg" src="logo.png" alt="ACL"><span>d'Kollek'</span></div>
    <p class="login-sub">${t("login_sub")}</p>${mascot("wave", "m-login")}
    <form id="f-login" class="form login-form"><label>${t("email")}<input name="email" type="email" autocomplete="username" required></label>
      <label>${t("password")}<input name="pw" type="password" autocomplete="current-password" required></label>
      ${msg ? `<p class="err">${msg}</p>` : ""}<button class="cta">${t("login")}</button>
      <button type="button" class="link" id="forgot">${t("forgot")}</button></form>
    <p class="hint">${t("login_help")}</p>
    <div class="menu-langs center">${LANGS.map(l => `<button data-lang-login="${l}" aria-pressed="${LANG === l}" aria-label="${LANG_NAMES[l]}">${FLAGS[l]}${l.toUpperCase()}</button>`).join("")}</div></div>`;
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
  document.querySelectorAll("[data-lang-login]").forEach(b => b.addEventListener("click", () => {
    const f = $("#f-login"), em = f.email.value, pw = f.pw.value; // on garde ce qui est déjà saisi
    LANG = b.dataset.langLogin; try { localStorage.setItem("acl_lang", LANG); } catch (e) {}
    renderLogin(); const g = $("#f-login"); g.email.value = em; g.pw.value = pw;
  }));
}
function toastLogin(m) { let p = $(".login .err"); if (!p) { p = document.createElement("p"); p.className = "err"; $("#f-login .cta").before(p); } p.textContent = m; }

function watch(key, path, fn) {
  const ref = db.ref(path), cb = s => { fn(s.val()); LOADED.add(key); refresh(); };
  ref.on("value", cb, err => { console.warn(path, err); LOADED.add(key); refresh(); }); // refusé : on n'attend plus cette donnée
  REFS.push({ key, ref, cb });
}
let SINCE = 0;
auth.onAuthStateChanged(async u => {
  REFS.forEach(r => r.ref.off("value", r.cb)); REFS.length = 0; LOADED = new Set();
  USER = u; UID = u ? u.uid : null; DRAWN = null;
  if (OB) { OB.w.remove(); OB = null; lockScroll(false); }
  ALLCOL = {}; SIGS = {}; PLAYERS = {}; TRADES = {}; MSGS = {}; QS = {}; ACHS = {}; ALLACH = {}; ACCOUNTS = {}; ACC = null; WEEK = null; WEEK_ASKED = 0; MEVT_AT = 0; meetClose(); COVER = null; GOLD = null; CUP = {}; EVENTS = {}; EVCL = false; DQ = null; DQ_BUSY = 0; SECQ = [];
  if (!u) { renderLogin(); return; }
  SINCE = Date.now();
  db.ref(`accounts/${UID}/lastSeen`).set(firebase.database.ServerValue.TIMESTAMP).catch(() => {}); // marque le compte comme inscrit (+ point vert « connecté » 2 min dans la liste des admins)
  TAB = "home";
  db.ref(".info/serverTimeOffset").on("value", s => { OFFSET = s.val() || 0; });
  watch("acc", `accounts/${UID}`, v => {
    const first = !ACC; ACC = v || { pseudo: (u.email || "").split("@")[0], role: "player" };
    if (first && ACC.lang && LANGS.includes(ACC.lang) && ACC.lang !== LANG) { LANG = ACC.lang; try { localStorage.setItem("acl_lang", LANG); } catch (e) {} }
  });
  watch("cfg", "config/game", v => { CFG = { ...DEF, ...(v || {}), weights: { ...DEF.weights, ...((v || {}).weights || {}) } }; });
  watch("secs", "sections", v => { SECS = v || {}; });
  watch("cards", "cards", v => { CARDS = v || {}; COVER = null; });
  watch("quiz", "quiz", v => { QUIZ = v || {}; });
  watch("trok", "config/trok", v => { TROK = v || {}; });
  watch("col", "col", v => { RAWD.col = v || {}; applyLost(); });
  watch("players", "players", v => { RAWD.pl = v || {}; applyLost(); });
  watch("trades", "trades", v => { TRADES = v || {}; watchTradeNews(); });
  watch("msgs", `tradeMsg/${UID}`, v => { MSGS = v || {}; });
  watch("qs", `qs/${UID}`, v => { QS = v || {}; });
  watch("sig", `sig/${UID}`, v => { SIGS = v || {}; });
  watch("week", `week/${wkNow()}/${UID}`, v => { WEEK = v && v.u ? v : null; });
  watch("mevt", `meetEvt/${UID}`, v => setTimeout(() => onMeetEvt(v), 0));
  watch("mday", `meetDay/${UID}`, v => { MDAY = v || null; if (!MEET || !(MEET.tab === "qr" || MEET.tab === "scan") || MEET.busy) return; if (meetLeft() === 0) return meetTab(MEET.tab); MEET.el.querySelectorAll(".mg").forEach(x => { x.outerHTML = meetGauge(x.classList.contains("in-sh") ? "in-sh" : ""); }); });
  watch("ach", "ach", v => { RAWD.ach = v || {}; applyLost(); });
  watch("eggs", `eggs/${UID}`, v => { if (window.EGG && window.EGG.sync) window.EGG.sync(v || {}); });
  watch("gold", "golden/live", v => { GOLD = v && v.from ? v : null; });
  watch("cup", "cup", v => { CUP = v || {}; });
  watch("events", "config/events", v => { EVENTS = v || {}; }); watch("fetes", "config/fetes", v => { FETES = v || {}; });
  watch("meetc", "config/meet", v => { MEETC = v || null; });
  shell(); renderAll(); refreshPush();
  { const p = new URLSearchParams(location.search).get("p"); if (p) { history.replaceState(null, "", location.pathname); const tok = placeToken(p); if (tok) setTimeout(() => placeDo(tok), 600); } }
  { const m = new URLSearchParams(location.search).get("m"); if (m) { history.replaceState(null, "", location.pathname); const tok = meetToken(m); if (tok) setTimeout(() => meetDo(tok), 600); } }
  { const g = new URLSearchParams(location.search).get("go"); if (g && (BAR.some(b => b[0] === g) || SUBPAGES.includes(g))) { history.replaceState(null, "", location.pathname); go(g, true); } else if (routeTab() !== "home") go(routeTab(), true); }
  try { if (localStorage.getItem("acl_welcome")) setTimeout(() => !OB && !needOb() && pushAsk(), 1200); } catch (e) {}
  try { if (!localStorage.getItem("acl_welcome")) { localStorage.setItem("acl_welcome", "1"); WELCOME = () => !OB && !needOb() && openSheet(`<div class="welcome">${mascot("wave", "m-welcome")}${t("welcome_html")}<div class="reveal-actions"><button class="cta" data-sheet-close>${t("lets_go")}</button><button class="cta ghost" data-go="help">${t("tab_help")}</button></div></div>`); setTimeout(() => { if (OB || needOb()) return; pushAsk(true).then(() => { if (!$("#pask") && WELCOME) { const w = WELCOME; WELCOME = null; w(); } }); }, 600); } } catch (e) {}
});
/* secrets (eggs.js) : passerelle vers quelques fonctions de l'appli */
window.EGG_APP = { lost: on => { LOST = !!on; applyLost(); refresh(); }, go: t => go(t), tab: () => TAB, toast: m => toast(m), cards: () => CARDS, uid: () => UID, call: (n, d) => fns.httpsCallable(n)(d || {}).then(r => r.data), db: () => db, pseudo: u => pseudo(u),
  reveal: async k => { for (let i = 0; i < 20 && !BYK[k]; i++) await new Promise(r => setTimeout(r, 250)); if (BYK[k]) await legendary(BYK[k], t("bg_kick"), t("bg_title")); },
  ach: a => { if (a && a.length) { ACHQ = ACHQ.concat(a); achFlush(400); } } };
})();
