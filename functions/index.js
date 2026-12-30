/* ACL Sticker Album — fonctions serveur (Firebase Functions v2, europe-west1)
   Tout ce qui ne doit pas pouvoir être triché passe ici :
   tirage des paquets, correction des quiz, échanges, gestion des comptes par les admins. */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");

admin.initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 10, memory: "256MiB" });
const db = admin.database();

const TZ = "Europe/Luxembourg";
const DEF = {
  packsPerDay: 2, packSize: 5, cap: 10, welcome: 5, weekends: false,
  weights: { C: 1, R: 0.84, E: 0.45, L: 0.17, M: 0.063 },
  start: "", end: "", tradeMax: 3, tradeTtlH: 72,
};
// Hauts faits : seuil -> paquets « Nouveauté » offerts (1 carte nouvelle garantie)
const ACH = [
  { id: "pk10", k: "pk", n: 10, b: 1 }, { id: "pk25", k: "pk", n: 25, b: 1 }, { id: "pk50", k: "pk", n: 50, b: 2 }, { id: "pk100", k: "pk", n: 100, b: 3 },
  { id: "al25", k: "pct", n: 25, b: 1 }, { id: "al50", k: "pct", n: 50, b: 2 }, { id: "al75", k: "pct", n: 75, b: 2 }, { id: "al90", k: "pct", n: 90, b: 3 }, { id: "al100", k: "pct", n: 100, b: 3 },
  { id: "lg1", k: "lg", n: 1, b: 1 }, { id: "lg5", k: "lg", n: 5, b: 2 }, { id: "lg10", k: "lg", n: 10, b: 3 },
  { id: "q10", k: "qp", n: 10, b: 1 }, { id: "q50", k: "qp", n: 50, b: 1 }, { id: "q100", k: "qp", n: 100, b: 2 }, { id: "qs10", k: "qbest", n: 10, b: 1 },
  { id: "tr1", k: "tr", n: 1, b: 1 }, { id: "tr10", k: "tr", n: 10, b: 1 }, { id: "pa10", k: "pa", n: 10, b: 1 },
  { id: "svc1", k: "svc", n: 1, b: 1 },
];

/* ───────── outils ───────── */
const dayNum = (ms = Date.now()) => {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  return Math.round(Date.parse(s + "T00:00:00Z") / 864e5);
};
const dateDay = s => (s ? Math.round(Date.parse(s + "T00:00:00Z") / 864e5) : null);
const isWork = d => { const w = new Date(d * 864e5).getUTCDay(); return w !== 0 && w !== 6; };
const weekKey = () => Math.floor((dayNum() + 3) / 7); // semaine (lundi -> dimanche)

function need(req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "login");
  return req.auth.uid;
}
async function role(uid) { return (await db.ref(`accounts/${uid}/role`).once("value")).val() || "player"; }
async function needAdmin(req) {
  const uid = need(req), r = await role(uid);
  if (r !== "admin" && r !== "super") throw new HttpsError("permission-denied", "admin");
  return { uid, r };
}
async function getCfg() {
  const v = (await db.ref("config/game").once("value")).val() || {};
  return { ...DEF, ...v, weights: { ...DEF.weights, ...(v.weights || {}) } };
}
const isBonus = c => !!c && (!!c.jub || !!c.ev || !!c.egg || c.fam === "l"); // jubilés, cartes événement et lieux : en plus de l'album, ne comptent pas dans la complétion
const noTrade = c => !c || c.fam === "l" || isBonus(c); // lieux et bonus : se gagnent soi-même, jamais par échange
const scanOnly = c => (c.fam === "l" && !!c.geo && c.geo.lat != null) || (!!c.ev && !!c.evq); // à débloquer sur place (QR)
async function getCardsAll() {
  const [v, S] = await Promise.all([db.ref("cards").once("value").then(s => s.val() || {}), db.ref("sections").once("value").then(s => s.val() || {})]);
  return Object.entries(v).filter(([, c]) => c && c.active !== false && c.r).map(([id, c]) => ({ id, ...c, nc: !!(S[c.sec] && S[c.sec].cnt === false) }));
}
async function getCards() { return (await getCardsAll()).filter(c => !isBonus(c) && !c.nc); } // cartes qui comptent dans la complétion (hors bonus et sections décochées)
function pick(pool, W) {
  let tot = 0; for (const c of pool) tot += W[c.r] || 0;
  let x = Math.random() * tot;
  for (const c of pool) { x -= W[c.r] || 0; if (x < 0) return c; }
  return pool[pool.length - 1];
}
/* Crédit des paquets : packsPerDay par jour ouvré, étalés sur la journée (2 par jour = un à minuit, un à midi), plafonné à cap.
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
const allEvents = async today => { const [F, E] = await Promise.all(["config/fetes", "config/events"].map(r => db.ref(r).once("value").then(x => x.val() || {}))); return Object.assign(feteEvents(today, F), E); }; // fêtes de l'année + événements de l'admin
/* Paquets événement : config/events/{id} = { name, from, to, packs } ; chacun reçoit les paquets offerts une seule fois pendant l'événement */
const evOn = (e, today) => !!e && (!e.from || today >= dateDay(e.from)) && (!e.to || today <= dateDay(e.to));
const evGift = (e, today) => !!e && (e.gift ? today === dateDay(e.gift) : evOn(e, today)); // fêtes : paquets le jour J seulement
const evPending = (col, events, today) => Object.entries(events || {}).filter(([id, e]) => evGift(e, today) && (e.packs | 0) > 0 && !((col && col.ev) || {})[id]);

/* ───────── statistiques publiques et hauts faits ───────── */
async function refreshStats(uid, cards) {
  cards = cards || await getCards();
  const [c, acc, pk, card] = await Promise.all([
    db.ref(`col/${uid}/c`).once("value").then(s => s.val() || {}),
    db.ref(`accounts/${uid}/pseudo`).once("value").then(s => s.val()),
    db.ref(`col/${uid}/pk/opened`).once("value").then(s => s.val() || 0),
    db.ref(`accounts/${uid}/card`).once("value").then(s => s.val()),
  ]);
  const own = cards.filter(x => c[x.id] > 0);
  const upd = { own: own.length, tot: cards.length, lg: own.filter(x => x.r === "L" || x.r === "M").length, pk, at: Date.now() };
  if (acc) upd.p = acc;
  const mc = card && cards.find(x => x.id === card); upd.sec = mc ? mc.sec : null; upd.ck = mc ? card : null; // carte du joueur (photo/initiales au classement) // service du joueur (Coupe des services)
  await db.ref(`players/${uid}`).update(upd);
  return { c, cards };
}
async function checkAch(uid, ctx) {
  const { c, cards } = ctx || await refreshStats(uid);
  const [P, got, secs] = await Promise.all([
    db.ref(`players/${uid}`).once("value").then(s => s.val() || {}),
    db.ref(`ach/${uid}`).once("value").then(s => s.val() || {}),
    db.ref("sections").once("value").then(s => s.val() || {}),
  ]);
  const bySec = {};
  cards.forEach(x => { [...new Set([x.sec, x.sec2, x.sec3].filter(Boolean))].forEach(sc => { (bySec[sc] = bySec[sc] || []).push(x); }); }); // une carte peut être dans 2 ou 3 sections
  const svc = Object.keys(secs).filter(s => bySec[s] && bySec[s].length && bySec[s].every(x => c[x.id] > 0)).length;
  const val = { pk: P.pk || 0, pct: cards.length ? Math.floor((P.own || 0) / cards.length * 100) : 0, lg: P.lg || 0, qp: P.qp || 0, qbest: P.qbest || 0, tr: P.tr || 0, pa: P.pa || 0, svc };
  const fresh = ACH.filter(a => !got[a.id] && val[a.k] >= a.n);
  if (!fresh.length) return [];
  const now = Date.now(), upd = {};
  fresh.forEach(a => { upd[a.id] = now; });
  await db.ref(`ach/${uid}`).update(upd);
  const bonus = fresh.reduce((s, a) => s + a.b, 0);
  await db.ref(`col/${uid}/pk/bonus`).transaction(b => (b || 0) + bonus);
  return fresh.map(a => a.id);
}

/* ───────── PAQUETS ───────── */
exports.openPack = onCall(async req => {
  const uid = need(req);
  if (req.data && req.data.warm) return { warm: true };
  const [cfg, allB, mine, events] = await Promise.all([getCfg(), getCardsAll(), db.ref(`accounts/${uid}/card`).once("value").then(s => s.val()), allEvents(dayNum())]);
  const all = allB.filter(c => !isBonus(c) && !c.nc), today0 = dayNum(), pool = allB.filter(c => !isBonus(c)); // jubilés, lieux et cartes événement : jamais dans les paquets (ils se débloquent chacun à leur façon) // lieux GPS et cartes « sur place » : seulement sur place ; jubilés : jamais // cartes « édition limitée » : seulement pendant leur événement
  if (!pool.length) throw new HttpsError("failed-precondition", "no-cards");
  // première connexion : le quiz « 2 vérités, 1 mensonge » est obligatoire pour jouer ;
  // 3 infos sur soi (ou plus) = paquet complet, sinon 2 cartes de moins
  let size = cfg.packSize;
  if (mine) {
    const [has, key, facts] = await Promise.all([db.ref(`cards/${mine}/name`).once("value").then(s => s.exists()), db.ref(`quizKey/${mine}`).once("value").then(s => s.val()), db.ref(`cards/${mine}/facts`).once("value").then(s => s.val() || [])]);
    if (has && key == null) throw new HttpsError("failed-precondition", "need-quiz");
    if (has && (Array.isArray(facts) ? facts : Object.values(facts)).filter(f => f && f.k).length < 3) size = Math.max(1, cfg.packSize - 2);
  }
  const today = dayNum();
  const gold = Math.random() < 1 / 500; // secret : paquet doré = 2 Mythic + 3 Oldtimer
  let out = null;
  const res = await db.ref(`col/${uid}`).transaction(col => {
    out = null;
    col = col || {};
    const pk = credit(col.pk, cfg, today, Date.now());
    const ev = Object.assign({}, col.ev || {});
    evPending(col, events, today).forEach(([id, e]) => { pk.bonus = (pk.bonus || 0) + (e.packs | 0); ev[id] = true; });
    const bonus = false; // les paquets gagnés avec les hauts faits sont des paquets ordinaires
    if (pk.stock >= 1) pk.stock -= 1;
    else if ((pk.bonus || 0) >= 1) { pk.bonus -= 1; if ((pk.full || 0) > 0) { pk.full -= 1; size = 5; } } // paquet de la Coupe : toujours 5 cartes
    else { out = { err: "empty" }; return; }
    const c = Object.assign({}, col.c || {}), drawn = [];
    if (cfg.plAll !== false) allB.forEach(x => { if (x.fam === "l" && !(c[x.id] > 0)) c[x.id] = 1; }); // version démo : les lieux sont offerts à tout le monde
    const goldR = gold ? ["M", "M", "L", "L", "L"] : null;
    for (let i = 0; i < (goldR ? goldR.length : size); i++) {
      let card = null;
      if (goldR) { const l = pool.filter(x => x.r === goldR[i]); if (l.length) card = l[Math.floor(Math.random() * l.length)]; }
      if (bonus && i === size - 1) { const miss = pool.filter(x => !c[x.id]); if (miss.length) card = pick(miss, cfg.weights); }
      if (!card) card = pick(pool, cfg.weights);
      drawn.push({ id: card.id, isNew: !c[card.id] });
      c[card.id] = (c[card.id] || 0) + 1;
    }
    pk.opened = (pk.opened || 0) + 1;
    // série de jours : un paquet ouvert chaque jour ouvré ; tous les 5 jours d'affilée = 1 paquet bonus
    let streak = false;
    if (pk.sd !== today) {
      let prev = today - 1; while (!cfg.weekends && !isWork(prev)) prev--;
      pk.sn = pk.sd === prev ? (pk.sn || 0) + 1 : 1; pk.sd = today;
      if (pk.sn % 5 === 0) { pk.bonus = (pk.bonus || 0) + 1; streak = true; }
    }
    out = { drawn, bonus, streak, gold: !!goldR };
    return { ...col, c, pk, ev };
  });
  if (!res.committed || !out || out.err) throw new HttpsError("failed-precondition", (out && out.err) || "retry");
  const ctx = await refreshStats(uid, all);
  const ach = await checkAch(uid, ctx);
  return { cards: out.drawn, bonus: out.bonus, streak: out.streak, gold: out.gold || undefined, ach };
});

/* ───────── QUIZ ───────── */
exports.answerQuiz = onCall(async req => {
  const uid = need(req);
  if (req.data && req.data.warm) return { warm: true }; // préchauffage : évite le démarrage à froid
  const id = String((req.data && req.data.id) || ""), a = Number(req.data && req.data.a);
  if (!/^[\w-]{1,64}$/.test(id) || ![0, 1, 2].includes(a)) throw new HttpsError("invalid-argument", "bad");
  const [n, mine, key] = await Promise.all([
    db.ref(`col/${uid}/c/${id}`).once("value").then(s => s.val() || 0),
    db.ref(`accounts/${uid}/card`).once("value").then(s => s.val()),
    db.ref(`quizKey/${id}`).once("value").then(s => s.val()),
  ]);
  if (!n) throw new HttpsError("failed-precondition", "not-owned");
  if (mine === id) throw new HttpsError("failed-precondition", "own-card");
  if (key == null) throw new HttpsError("failed-precondition", "no-quiz");
  const ok = a === key;
  const tx = await db.ref(`qs/${uid}/${id}`).transaction(cur => (cur ? undefined : { a, ok, lie: key, at: Date.now() }));
  if (!tx.committed) throw new HttpsError("already-exists", "answered");
  await db.ref(`players/${uid}`).transaction(p => {
    p = p || {};
    p.qn = (p.qn || 0) + 1;
    if (ok) p.qp = (p.qp || 0) + 1;
    p.qs = ok ? (p.qs || 0) + 1 : 0;
    p.qbest = Math.max(p.qbest || 0, p.qs);
    return p;
  });
  const ach = await checkAch(uid);
  return { ok, lie: key, ach };
});

/* ───────── LA QUESTION DU JOUR : une info d'un collègue, 4 visages, une seule réponse par jour ───────── */
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function dailyGet(day) {
  const cur = (await db.ref(`dailyq/${day}`).once("value")).val();
  if (cur) return cur;
  const people = (await getCards()).filter(c => (c.fam || "e") === "e");
  const withF = people.filter(c => (Array.isArray(c.facts) ? c.facts : Object.values(c.facts || {})).some(f => f && f.k && f.k !== "plate" && f.a && (f.a.fr || f.a.en || f.a.de)));
  if (people.length < 4 || !withF.length) return null;
  const recent = Object.values((await db.ref("dailyq").orderByKey().limitToLast(10).once("value")).val() || {}).map(q => q && q.card);
  // 4 réponses totalement différentes : on compare sans majuscules, accents ni ponctuation, dans les 3 langues,
  // et « Porsche » = « Porsche 911 » (l'une contient l'autre). On préfère les collègues qui ont répondu autre chose
  // (sûr que ce n'est pas eux) ; ceux qui n'ont rien rempli pour cette info ne servent qu'en dernier recours.
  const norm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const factsOf = c => (Array.isArray(c.facts) ? c.facts : Object.values(c.facts || {})).filter(x => x && x.k && x.k !== "plate" && x.a && (x.a.fr || x.a.en || x.a.de));
  const vals = (c, k) => factsOf(c).filter(x => x.k === k).flatMap(x => [x.a.fr, x.a.en, x.a.de].map(norm).filter(Boolean));
  const clash = (A, B) => A.some(a => B.some(b => a === b || (a.length >= 3 && b.length >= 3 && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `)))));
  const pick = (ans, k) => {
    const others = [], taken = [vals(ans, k)];
    for (const c of [...shuffle(people.filter(c => c.id !== ans.id && vals(c, k).length)), ...shuffle(people.filter(c => c.id !== ans.id && !vals(c, k).length))]) {
      if (others.length >= 3) break;
      const v = vals(c, k);
      if (v.length && taken.some(t => clash(t, v))) continue; // même réponse que la bonne, ou qu'un autre choix
      others.push(c); if (v.length) taken.push(v);
    }
    return others.length >= 3 ? others : null;
  };
  const fresh = withF.filter(c => !recent.includes(c.id));
  let ans = null, f = null, others = null;
  for (const c of [...shuffle(fresh), ...shuffle(withF.filter(x => !fresh.includes(x)))]) {
    for (const x of shuffle(factsOf(c))) { const o = pick(c, x.k); if (o) { ans = c; f = x; others = o; break; } }
    if (ans) break;
  }
  if (!ans) return null;
  const q = { k: f.k, a: f.a, opts: shuffle([ans.id, ...others.map(c => c.id)]), card: ans.id, at: Date.now() };
  const tx = await db.ref(`dailyq/${day}`).transaction(v => v || q);
  return tx.snapshot.val();
}
exports.dailyQ = onCall(async req => {
  const uid = need(req), d = req.data || {}, day = dayNum();
  const q = await dailyGet(day);
  if (!q) return { none: true };
  if (d.a == null) return { day, ...q, card: undefined };
  const a = String(d.a);
  if (!q.opts.includes(a)) throw new HttpsError("invalid-argument", "bad");
  const ok = a === q.card;
  const tx = await db.ref(`accounts/${uid}/dq/${day}`).transaction(v => (v ? undefined : { a, ok, ans: q.card, at: Date.now() }));
  if (!tx.committed) throw new HttpsError("already-exists", "answered");
  await db.ref(`players/${uid}`).transaction(p => { p = p || {}; p.qn = (p.qn || 0) + 1; if (ok) p.qp = (p.qp || 0) + 1; p.dq = (p.dq || 0) + (ok ? 1 : 0); return p; });
  const ach = ok ? await checkAch(uid) : [];
  return { ok, ans: q.card, ach };
});

/* ───────── L'HEURE DORÉE : une heure surprise par semaine (ouverte par l'Action « Heure dorée »), 1 paquet offert à ceux qui passent ───────── */
exports.claimGolden = onCall(async req => {
  const uid = need(req), g = (await db.ref("golden/live").once("value")).val(), t = Date.now();
  if (!g || t < g.from || t > g.to) throw new HttpsError("failed-precondition", "golden-over");
  const tx = await db.ref(`accounts/${uid}/gold`).transaction(v => (v === g.wk ? undefined : g.wk));
  if (!tx.committed) throw new HttpsError("already-exists", "golden-got");
  await db.ref(`col/${uid}/pk/bonus`).transaction(b => (b || 0) + 1);
  return { ok: true };
});

/* ───────── MA FICHE : chacun remplit ses infos et son quiz ───────── */
const ME_KEYS = ["firstcar", "dreamcar", "song", "holiday", "dish", "talent", "hobby", "color", "pet", "sport", "movie", "season", "nickname", "drink", "sweet", "series", "artist", "collect", "club", "wish", "avoid"];
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
async function quizPlayed(card) {
  const all = (await db.ref("qs").once("value")).val() || {};
  return Object.values(all).filter(q => q && q[card]).length;
}
const SPOKEN = ["lb", "fr", "de", "en", "pt", "it", "es", "nl", "kea", "pl", "ro", "el", "hr", "sr", "sq", "tr", "ru", "uk", "cs", "hu", "sv", "da", "fi", "ar", "zh", "ja"];
exports.myCard = onCall(async req => {
  const uid = need(req), d = req.data || {};
  const card = (await db.ref(`accounts/${uid}/card`).once("value")).val();
  if (!card || !(await db.ref(`cards/${card}/name`).once("value")).exists()) throw new HttpsError("failed-precondition", "no-card");
  const [lie, cur, played, qat] = await Promise.all([db.ref(`quizKey/${card}`).once("value").then(s => s.val()), db.ref(`quiz/${card}/s/fr`).once("value").then(s => s.val()), quizPlayed(card), db.ref(`quiz/${card}/at`).once("value").then(s => s.val())]);
  if (d.action !== "save") return { card, lie: lie == null ? null : lie, played, prof: (await db.ref(`cardPriv/${card}`).once("value")).val() };
  const upd = {};
  if (d.prof && typeof d.prof === "object") { // anniversaire + langues : complet en privé, seulement la part publique sur la carte
    const p = d.prof, y = new Date().getFullYear(), bd = /^\d{4}-\d\d-\d\d$/.test(p.bd || "") && +p.bd.slice(0, 4) >= 1920 && +p.bd.slice(0, 4) <= y - 14 ? p.bd : "";
    const bdv = ["full", "dm", "none"].includes(p.bdv) ? p.bdv : "full", lg = [...new Set((Array.isArray(p.lg) ? p.lg : []).filter(l => SPOKEN.includes(l)))], lgv = p.lgv !== false;
    upd[`cardPriv/${card}`] = bd || lg.length ? { bd, bdv, lg, lgv } : null;
    upd[`cards/${card}/bd`] = bd && bdv !== "none" ? bd.slice(5) : null;
    upd[`cards/${card}/by`] = bd && bdv === "full" ? +bd.slice(0, 4) : null;
    upd[`cards/${card}/lg`] = lgv && lg.length ? lg : null;
  }
  if (d.facts && typeof d.facts === "object") { // infos du verso (facultatives : 3 ou plus = paquets complets)
    const ans = d.facts;
    // on garde les infos ajoutées par un admin hors de la liste, et les traductions d'une réponse inchangée
    const prev = await db.ref(`cards/${card}/facts`).once("value").then(s => s.val() || []), P = (Array.isArray(prev) ? prev : Object.values(prev)).filter(f => f && f.k);
    const old = Object.fromEntries(P.map(f => [f.k, f.a || {}]));
    upd[`cards/${card}/facts`] = ME_KEYS.map(k => ({ k, v: clean(ans[k], 60) })).filter(f => f.v).map(f => ({ k: f.k, a: (old[f.k] && [old[f.k].fr, old[f.k].en, old[f.k].de, old[f.k].o].includes(f.v)) ? old[f.k] : { fr: f.v } }))
      .concat(P.filter(f => !ME_KEYS.includes(f.k)));
    upd[`cards/${card}/factsAt`] = Date.now();
  }
  const q = d.quiz || {}, lines = [0, 1, 2].map(i => clean((q.s || [])[i], 120)), qlie = Number(q.lie);
  const same = cur && lie != null && lines.every((l, i) => l === cur[i]) && qlie === lie;
  if (lines.some(Boolean) && !same) {
    if (!lines.every(Boolean) || ![0, 1, 2].includes(qlie)) throw new HttpsError("invalid-argument", "quiz");
    if (played && cur) throw new HttpsError("failed-precondition", "quiz-locked");
    upd[`quiz/${card}`] = { s: { fr: lines, en: lines, de: lines }, at: cur ? (qat || Date.now()) : Date.now() };
    upd[`quizKey/${card}`] = qlie;
  }
  if (Object.keys(upd).length) await db.ref().update(upd);
  if (upd[`quiz/${card}`]) await grantOwnCard(uid, card);
  if (upd[`cards/${card}/facts`] || upd[`quiz/${card}`]) await autoTranslate(card).catch(e => console.warn("autoTranslate", e.message));
  if (!cur && upd[`quiz/${card}`]) { // nouveau quiz : prévenir ceux qui possèdent déjà la carte
    const [all, name] = await Promise.all([db.ref("col").once("value").then(s => s.val() || {}), db.ref(`cards/${card}/name`).once("value").then(s => s.val() || "")]);
    await Promise.all(Object.keys(all).filter(u => u !== uid && all[u] && all[u].c && all[u].c[card] > 0).map(u => notify(u, "quiz", uid, false, name)));
  }
  return { ok: true, card, played };
});

/* ───────── NOTIFICATIONS PUSH ───────── */
const APP_URL = "https://acl-sticker-album.web.app/";
const PUSH_TXT = {
  fr: { quiz: p => [`Nouveau quiz : ${p}`, "Trouve son mensonge dans l'onglet Quiz."], offer: p => [`${p} te propose un échange`, "Ouvre l'appli pour répondre."], gift: p => [`${p} veut t'offrir une carte`, "Ouvre l'appli pour l'accepter."],
        accepted: (p, g) => [`${p} a accepté ${g ? "ton cadeau" : "ton échange"}`, g ? "Merci pour ce geste !" : "Les cartes sont dans ton album."], refused: (p, g) => [`${p} a refusé ${g ? "ton cadeau" : "ton échange"}`, "Tente ta chance avec quelqu'un d'autre."] },
  en: { quiz: p => [`New quiz: ${p}`, "Find the lie in the Quiz tab."], offer: p => [`${p} offers you a trade`, "Open the app to reply."], gift: p => [`${p} wants to give you a card`, "Open the app to accept it."],
        accepted: (p, g) => [`${p} accepted your ${g ? "gift" : "trade"}`, g ? "Thanks for the kind gesture!" : "The cards are in your album."], refused: (p, g) => [`${p} declined your ${g ? "gift" : "trade"}`, "Try your luck with someone else."] },
  de: { quiz: p => [`Neues Quiz: ${p}`, "Finde die Lüge im Quiz-Tab."], offer: p => [`${p} schlägt dir einen Tausch vor`, "Öffne die App, um zu antworten."], gift: p => [`${p} möchte dir eine Karte schenken`, "Öffne die App, um sie anzunehmen."],
        accepted: (p, g) => [`${p} hat ${g ? "dein Geschenk" : "deinen Tausch"} angenommen`, g ? "Danke für die nette Geste!" : "Die Karten sind in deinem Album."], refused: (p, g) => [`${p} hat ${g ? "dein Geschenk" : "deinen Tausch"} abgelehnt`, "Versuch es bei jemand anderem."] },
};
async function notify(uid, kind, from, gift, name, msg) {
  try {
    const [toks, lang, p] = await Promise.all([db.ref(`push/${uid}`).once("value").then(s => s.val() || {}), db.ref(`accounts/${uid}/lang`).once("value").then(s => s.val()),
      name ? Promise.resolve(name) : db.ref(`players/${from}/p`).once("value").then(s => s.val() || "?")]);
    const keys = Object.keys(toks).filter(k => toks[k] && toks[k].t); if (!keys.length) return;
    const [title, body0] = (PUSH_TXT[lang] || PUSH_TXT.fr)[kind](p, gift), body = msg ? `« ${msg} »` : body0;
    const res = await admin.messaging().sendEachForMulticast({ tokens: keys.map(k => toks[k].t), notification: { title, body },
      webpush: { notification: { icon: APP_URL + "icon-192.png", badge: APP_URL + "badge-96.png", tag: kind }, fcmOptions: { link: APP_URL + (kind === "quiz" ? "?go=quiz" : "?go=trades") } } });
    const dead = {}; res.responses.forEach((r, i) => { if (!r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test((r.error && r.error.code) || "")) dead[`push/${uid}/${keys[i]}`] = null; });
    if (Object.keys(dead).length) await db.ref().update(dead);
  } catch (e) { console.warn("push", e.message); }
}

/* ───────── ÉCHANGES (même modèle que Happy Monday : doubles, 3 max par côté, dons, expiration) ───────── */
const tradeList = async () => Object.entries((await db.ref("trades").once("value")).val() || {}).map(([id, t]) => ({ id, ...t, give: t.give || [], get: t.get || [] }));
exports.proposeTrade = onCall(async req => {
  const uid = need(req), d = req.data || {};
  const cfg = await getCfg();
  if (cfg.end && dayNum() > dateDay(cfg.end) + 14) throw new HttpsError("failed-precondition", "closed");
  const to = String(d.to || ""), give = [...new Set(d.give || [])].map(String), get = [...new Set(d.get || [])].map(String);
  if (!to || to === uid || !give.length || give.length > cfg.tradeMax || get.length > cfg.tradeMax) throw new HttpsError("invalid-argument", "bad");
  { const CC = (await db.ref("cards").once("value")).val() || {}; if (give.concat(get).some(k => noTrade(CC[k]))) throw new HttpsError("failed-precondition", "no-trade"); }
  const [A, B, exists, list] = await Promise.all([
    db.ref(`col/${uid}/c`).once("value").then(s => s.val() || {}),
    db.ref(`col/${to}/c`).once("value").then(s => s.val() || {}),
    db.ref(`accounts/${to}/pseudo`).once("value").then(s => s.exists()),
    tradeList(),
  ]);
  if (!exists) throw new HttpsError("not-found", "player");
  const ttl = cfg.tradeTtlH * 36e5, now = Date.now();
  const resv = (who, k) => list.filter(t => t.status === "wait" && now < (t.at || 0) + ttl)
    .reduce((s, t) => s + (t.from === who && t.give.includes(k) ? 1 : 0) + (t.to === who && t.get.includes(k) ? 1 : 0), 0);
  if (!give.every(k => (A[k] || 0) - 1 - resv(uid, k) >= 1)) throw new HttpsError("failed-precondition", "give-stale");
  if (!get.every(k => (B[k] || 0) - 1 - resv(to, k) >= 1)) throw new HttpsError("failed-precondition", "get-stale");
  const ref = db.ref("trades").push();
  await ref.set({ from: uid, to, give, get, at: now, status: "wait" });
  // petit mot facultatif : rangé à part, lisible seulement par la personne qui reçoit (trades est lisible par tous)
  const msg = String(d.msg || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  if (msg) await db.ref(`tradeMsg/${to}/${ref.key}`).set({ t: msg, from: uid, at: now });
  await notify(to, get.length ? "offer" : "gift", uid, !get.length, null, msg);
  return { id: ref.key };
});

async function moveCards(uid, minus, plus) {
  let ok = false;
  await db.ref(`col/${uid}/c`).transaction(c => {
    ok = false;
    if (c === null) return null; // 1er passage sans la valeur en cache : Firebase relance avec la vraie valeur (avant, on abandonnait ici → échange « caduc » à tort)
    if (!minus.every(k => (c[k] || 0) >= 2)) return; // abandon : plus en double
    minus.forEach(k => { c[k] -= 1; });
    plus.forEach(k => { c[k] = (c[k] || 0) + 1; });
    ok = true;
    return c;
  });
  return ok;
}
exports.respondTrade = onCall(async req => {
  const uid = need(req), id = String((req.data && req.data.id) || ""), action = req.data && req.data.action;
  if (!/^[\w-]{1,64}$/.test(id) || !["accept", "refuse", "cancel"].includes(action)) throw new HttpsError("invalid-argument", "bad");
  const cfg = await getCfg(), ttl = cfg.tradeTtlH * 36e5;
  const who = action === "cancel" ? "from" : "to";
  let T = null, why = "gone";
  await db.ref(`trades/${id}`).transaction(t => {
    T = null;
    if (!t) return t;
    if (t.status !== "wait" || t[who] !== uid) { why = "gone"; return; }
    if (action === "accept" && Date.now() > (t.at || 0) + ttl) { why = "expired"; return; }
    T = { ...t, give: t.give || [], get: t.get || [] };
    return { ...t, status: action === "accept" ? "busy" : action === "refuse" ? "ko" : "cancel", doneAt: Date.now() };
  });
  if (!T) throw new HttpsError("failed-precondition", why);
  if (action === "refuse") await notify(T.from, "refused", uid, !T.get.length);
  if (action !== "accept") return { ok: true };

  const before = (await db.ref(`col/${uid}/c`).once("value")).val() || {};
  const okA = await moveCards(T.from, T.give, T.get);
  let okB = false;
  if (okA) {
    okB = await moveCards(uid, T.get, T.give);
    if (!okB) await db.ref(`col/${T.from}/c`).transaction(c => { c = c || {}; T.get.forEach(k => { c[k] -= 1; }); T.give.forEach(k => { c[k] = (c[k] || 0) + 1; }); return c; });
  }
  if (!okA || !okB) {
    await db.ref(`trades/${id}`).update({ status: "void", doneAt: Date.now() });
    throw new HttpsError("failed-precondition", "stale");
  }
  await db.ref(`trades/${id}`).update({ status: "ok", doneAt: Date.now() });
  await notify(T.from, "accepted", uid, !T.get.length);

  // Classement des échangeurs : 2 échanges comptés au maximum par paire et par semaine (anti-arrangement)
  const pair = [T.from, uid].sort().join("_");
  const pr = await db.ref(`tradePairs/${weekKey()}/${pair}`).transaction(n => (n || 0) + 1);
  const counts = (pr.snapshot.val() || 0) <= 2;
  await db.ref().update({ [`tradePartners/${T.from}/${uid}`]: true, [`tradePartners/${uid}/${T.from}`]: true });
  for (const u of [T.from, uid]) {
    const pa = Object.keys((await db.ref(`tradePartners/${u}`).once("value")).val() || {}).length;
    await db.ref(`players/${u}`).transaction(p => { p = p || {}; if (counts) p.tr = (p.tr || 0) + 1; p.pa = pa; return p; });
  }
  const cards = await getCards();
  const ctxA = await refreshStats(T.from, cards), ctxB = await refreshStats(uid, cards);
  await checkAch(T.from, ctxA);
  const ach = await checkAch(uid, ctxB);
  return { ok: true, got: T.give.map(k => [k, !before[k]]), from: T.from, ach };
});

/* ───────── ADMINISTRATION DES COMPTES ───────── */
const cleanPseudo = p => String(p || "").trim().slice(0, 24);
async function grantOwnCard(uid, card) {
  if (!card) return;
  await db.ref(`col/${uid}/c/${card}`).transaction(n => Math.max(1, n || 0));
}
exports.adminCreateUser = onCall(async req => {
  const me = await needAdmin(req), d = req.data || {};
  const email = String(d.email || "").trim().toLowerCase(), pseudo = cleanPseudo(d.pseudo) || email.split("@")[0];
  const r = ["player", "admin", "super"].includes(d.role) ? d.role : "player";
  if (r !== "player" && me.r !== "super") throw new HttpsError("permission-denied", "super");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpsError("invalid-argument", "email");
  const pw = d.password ? String(d.password) : null;
  if (pw && pw.length < 6) throw new HttpsError("invalid-argument", "password");
  let user;
  try {
    user = await admin.auth().createUser({ email, password: pw || (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + "A1!"), displayName: pseudo });
  } catch (e) {
    if (e.code === "auth/email-already-exists") throw new HttpsError("already-exists", "email");
    throw new HttpsError("internal", e.code || "create");
  }
  const card = d.card ? String(d.card) : null;
  await db.ref().update({
    [`accounts/${user.uid}`]: { email, pseudo, lang: ["fr", "en", "de"].includes(d.lang) ? d.lang : "fr", role: r, card, created: Date.now() },
    [`players/${user.uid}/p`]: pseudo,
  });
  await grantOwnCard(user.uid, card);
  return { uid: user.uid };
});
exports.adminUpdateUser = onCall(async req => {
  const me = await needAdmin(req), d = req.data || {}, uid = String(d.uid || "");
  const acc = (await db.ref(`accounts/${uid}`).once("value")).val();
  if (!acc) throw new HttpsError("not-found", "user");
  if (acc.role === "super" && me.r !== "super") throw new HttpsError("permission-denied", "super");
  const upd = {};
  if (d.pseudo != null) { const p = cleanPseudo(d.pseudo); if (p.length < 2) throw new HttpsError("invalid-argument", "pseudo"); upd[`accounts/${uid}/pseudo`] = p; upd[`players/${uid}/p`] = p; await admin.auth().updateUser(uid, { displayName: p }); }
  if (d.role != null) {
    if (me.r !== "super") throw new HttpsError("permission-denied", "super");
    if (!["player", "admin", "super"].includes(d.role)) throw new HttpsError("invalid-argument", "role");
    if (uid === me.uid && d.role !== "super") throw new HttpsError("failed-precondition", "self");
    upd[`accounts/${uid}/role`] = d.role;
  }
  if (d.card !== undefined) upd[`accounts/${uid}/card`] = d.card ? String(d.card) : null;
  if (d.disabled != null) { await admin.auth().updateUser(uid, { disabled: !!d.disabled }); upd[`accounts/${uid}/disabled`] = !!d.disabled; }
  await db.ref().update(upd);
  if (d.card) { await grantOwnCard(uid, String(d.card)); await refreshStats(uid); }
  return { ok: true };
});
exports.adminSetPassword = onCall(async req => {
  const me = await needAdmin(req), d = req.data || {}, uid = String(d.uid || ""), pw = String(d.password || "");
  if (pw.length < 6) throw new HttpsError("invalid-argument", "password");
  const r = await role(uid);
  if (r === "super" && me.r !== "super") throw new HttpsError("permission-denied", "super");
  await admin.auth().updateUser(uid, { password: pw });
  return { ok: true };
});
exports.adminDeleteUser = onCall(async req => {
  const me = await needAdmin(req), uid = String((req.data && req.data.uid) || "");
  if (me.r !== "super") throw new HttpsError("permission-denied", "super");
  if (uid === me.uid) throw new HttpsError("failed-precondition", "self");
  try { await admin.auth().deleteUser(uid); } catch (e) { if (e.code !== "auth/user-not-found") throw new HttpsError("internal", e.code || "delete"); }
  await db.ref().update({ [`accounts/${uid}`]: null, [`players/${uid}`]: null, [`col/${uid}`]: null, [`qs/${uid}`]: null, [`ach/${uid}`]: null, [`tradePartners/${uid}`]: null, [`eggs/${uid}`]: null, [`eggScores/radar/${uid}`]: null, [`eggScores/road/${uid}`]: null });
  return { ok: true };
});
/* Recalcule les stats publiques de tout le monde (après une modification des cartes) */
exports.adminRefreshAll = onCall(async req => {
  await needAdmin(req);
  const cards = await getCards(), uids = Object.keys((await db.ref("accounts").once("value")).val() || {});
  for (const u of uids) await refreshStats(u, cards);
  return { n: uids.length };
});

/* ───────── RENCONTRES EN VRAI : QR qui change toutes les 15 s, scan, défi de la semaine, dédicaces ─────────
   Le QR contient un jeton signé par le serveur (uid + créneau de 15 s) : une capture envoyée par Teams ne marche plus 15 s après. */
const crypto = require("crypto");
const SLOT = 15000, MEET_XP_WIN = 15 * 60e3;
let MKEY = null;
async function meetKey() {
  if (MKEY) return MKEY;
  const tx = await db.ref("srv/meetKey").transaction(v => v || crypto.randomBytes(32).toString("hex"));
  MKEY = tx.snapshot.val(); return MKEY;
}
const mac = (k, s) => crypto.createHmac("sha256", k).update(s).digest("base64url").slice(0, 22);
const pairKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
async function cardOf(uid) {
  const k = (await db.ref(`accounts/${uid}/card`).once("value")).val();
  return k && (await db.ref(`cards/${k}/name`).once("value")).exists() ? k : null;
}
/* photo de sa propre carte : masquée par défaut, chacun choisit de l'afficher (cards/{k}/phOn) */
exports.setPhoto = onCall(async req => {
  const uid = need(req), k = await cardOf(uid);
  if (!k) throw new HttpsError("failed-precondition", "meet-nocard");
  const on = !!(req.data && req.data.on);
  await db.ref(`cards/${k}`).update({ phOn: on ? true : null, phOff: null });
  return { k, on };
});
/* 3 rencontres par jour (heure de Luxembourg) : meetDay/{uid} = { d: "AAAA-MM-JJ", u: { autre: heure } }.
   Chaque collègue différent compte une fois par jour, pour les deux ; rescanner le même le même jour est gratuit. */
const MEET_MAX = 3;
const lxDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const meetDayOf = async uid => { const v = (await db.ref(`meetDay/${uid}`).once("value")).val(); return v && v.d === lxDay() ? (v.u || {}) : {}; };
/* Rencontres activables : config/meet = { on, per: {id: {from, to}}, integ, days }.
   Ouvertes à tous pendant les périodes (aucune période = tout le temps) ; avec « intégration », un nouveau
   (arrivé il y a moins de `days` jours) peut scanner et être scanné même hors période. Sans réglage : ouvertes. */
const meetCfg = async () => ({ on: true, integ: true, days: 30, ...((await db.ref("config/meet").once("value")).val() || {}) });
const meetAll = (c, d) => { if (c.on === false) return false; const P = Object.values(c.per || {}).filter(p => p && p.from); return !P.length || P.some(p => evOn(p, d)); };
const meetNew = (c, card, d) => { if (c.integ === false || !card || !/^\d{4}-\d\d-\d\d$/.test(card.since || "")) return false; const x = d - dateDay(card.since); return x >= 0 && x < (Number(c.days) || 30); };
async function meetGate(kMe, kOt) {
  const c = await meetCfg(), d = dayNum(); if (meetAll(c, d)) return;
  const cards = Object.fromEntries((await getCardsAll()).map(x => [x.id, x]));
  if (kOt ? (meetNew(c, cards[kMe], d) || meetNew(c, cards[kOt], d)) : (meetNew(c, cards[kMe], d) || Object.values(cards).some(x => x && meetNew(c, x, d)))) return;
  throw new HttpsError("failed-precondition", "meet-closed");
}
exports.meetQR = onCall(async req => {
  const uid = need(req);
  const kq = await cardOf(uid); if (!kq) throw new HttpsError("failed-precondition", "meet-nocard");
  await meetGate(kq, null);
  if (Object.keys(await meetDayOf(uid)).length >= MEET_MAX) throw new HttpsError("resource-exhausted", "meet-limit");
  const slot = Math.floor(Date.now() / SLOT), key = await meetKey();
  return { t: `${uid}.${slot}.${mac(key, uid + "." + slot)}`, exp: (slot + 1) * SLOT, now: Date.now() };
});

/* ───────── LIEUX : QR collé sur place + position GPS du téléphone ─────────
   QR = lien ?p={carte}.{signature} (signature HMAC : on ne peut pas fabriquer le QR d'un lieu).
   La carte n'est donnée que si le téléphone est dans le rayon du lieu, une seule fois par personne. */
const PLACE_ACC = 50; // marge d'erreur GPS maximale acceptée (m)
const distM = (a1, o1, a2, o2) => { const R = 6371000, r = x => x * Math.PI / 180, dA = r(a2 - a1), dO = r(o2 - o1), h = Math.sin(dA / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(dO / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const geoOk = g => !!g && Number.isFinite(+g.lat) && Number.isFinite(+g.lng) && Math.abs(+g.lat) <= 90 && Math.abs(+g.lng) <= 180;
exports.placeQR = onCall(async req => {
  await needAdmin(req);
  const k = String((req.data && req.data.k) || "");
  if (!/^[\w-]{1,60}$/.test(k)) throw new HttpsError("invalid-argument", "bad-qr");
  const c = (await db.ref(`cards/${k}`).once("value")).val();
  if (!c || !(c.fam === "l" || c.ev)) throw new HttpsError("failed-precondition", "place-notplace");
  return { t: `${k}.${mac(await meetKey(), "place." + k)}` };
});
exports.claimPlace = onCall(async req => {
  const uid = need(req), d = req.data || {}, m = /^([\w-]{1,60})\.([\w-]{22})$/.exec(String(d.t || ""));
  if (!m || mac(await meetKey(), "place." + m[1]) !== m[2]) throw new HttpsError("invalid-argument", "bad-qr");
  const k = m[1], c = (await db.ref(`cards/${k}`).once("value")).val();
  if (!c || !(c.fam === "l" || (c.ev && c.evq)) || c.active === false || !c.r) throw new HttpsError("failed-precondition", "place-off");
  if (c.ev) { const ev = (await allEvents(dayNum()))[c.ev]; if (!evOn(ev, dayNum())) throw new HttpsError("failed-precondition", "place-evoff"); }
  else if (!geoOk(c.geo)) throw new HttpsError("failed-precondition", "place-nogeo");
  if (((await db.ref(`placeOk/${uid}/${k}`).once("value")).val())) throw new HttpsError("already-exists", "place-got", { k });
  let dist = 0;
  if (geoOk(c.geo)) { // position vérifiée seulement si la carte en a une (facultatif pour un événement)
    const lat = +d.lat, lng = +d.lng, acc = +d.acc;
    if (!geoOk({ lat, lng }) || !Number.isFinite(acc)) throw new HttpsError("invalid-argument", "place-nopos");
    const rad = Math.max(10, Math.min(5000, +c.geo.rad || 50)); dist = distM(lat, lng, +c.geo.lat, +c.geo.lng);
    if (acc > PLACE_ACC && dist - acc > rad) throw new HttpsError("out-of-range", "place-far", { d: Math.round(dist), rad });
    if (acc > PLACE_ACC) throw new HttpsError("out-of-range", "place-acc", { acc: Math.round(acc) });
    if (dist > rad) throw new HttpsError("out-of-range", "place-far", { d: Math.round(dist), rad });
  }
  const tx = await db.ref(`placeOk/${uid}/${k}`).transaction(v => (v ? undefined : Date.now()));
  if (!tx.committed) throw new HttpsError("already-exists", "place-got", { k });
  let nw = false;
  await db.ref(`col/${uid}/c/${k}`).transaction(n => { nw = !(n > 0); return (n || 0) + 1; });
  const ctx = await refreshStats(uid);
  return { k, nw, d: Math.round(dist), ach: await checkAch(uid, ctx) };
});

/* cartes événement sans QR : offertes à chaque joueur qui ouvre l'appli pendant l'événement */
exports.claimEvent = onCall(async req => {
  const uid = need(req), today = dayNum();
  const [allB, events] = await Promise.all([getCardsAll(), allEvents(today)]);
  const E = allB.filter(c => c.ev && !c.evq && c.active !== false && c.r && evOn(events[c.ev], today));
  if (!E.length) return { got: [] };
  let got = [];
  await db.ref(`col/${uid}/c`).transaction(c => { got = []; c = c || {}; E.forEach(x => { if (!(c[x.id] > 0)) { c[x.id] = 1; got.push(x.id); } }); return got.length ? c : undefined; });
  if (!got.length) return { got };
  const ctx = await refreshStats(uid);
  return { got, ach: await checkAch(uid, ctx) };
});

/* ═════════ Secrets (easter eggs) ═════════
   eggs/{uid}/f/{id} = date de découverte ; eggScores/{jeu}/{uid} = meilleur score (radar : km/h, road : course de dépanneuse).
   Carte secrète N° 0 : carte bonus « egg », créée au besoin, gagnée en la décollant derrière l'album. */
const EGG_IDS = ["1932", "ph", "klaxon", "sticker", "konami", "holo", "crown", "page0", "radar", "credits", "dvd", "gold", "owl", "dates"];
const EGG0 = "egg0";
async function ensureEgg0() {
  const ref = db.ref(`cards/${EGG0}`);
  if ((await ref.child("r").once("value")).exists()) return;
  await db.ref().update({ [`cards/${EGG0}`]: { name: "ACL Dépanneuse", fam: "v", r: "M", rf: true, egg: 1, ph: true, active: true, facts: [{ k: "brand", a: "ACL" }] }, [`cardPhotos/${EGG0}`]: require("./egg0") });
}
const eggMark = (uid, id) => db.ref(`eggs/${uid}/f/${id}`).transaction(v => v || Date.now());
exports.eggFound = onCall(async req => {
  const uid = need(req), id = String((req.data || {}).id || "");
  if (!EGG_IDS.includes(id)) throw new HttpsError("invalid-argument", "egg");
  await Promise.all([eggMark(uid, id), ensureEgg0()]);
  return { ok: true };
});
exports.eggScore = onCall(async req => {
  const uid = need(req), d = req.data || {}, g = String(d.g || ""), s = Math.floor(+d.s || 0), ms = +d.ms || 0;
  if (!["radar", "road"].includes(g) || !(s > 0)) throw new HttpsError("invalid-argument", "score");
  if (g === "radar" && s > 400) throw new HttpsError("invalid-argument", "score"); // au-delà, ce n'est plus un défilement
  if (g === "road" && s > 150 + ms / 1000 * 60) throw new HttpsError("invalid-argument", "score"); // score plausible pour la durée de la partie
  await db.ref(`eggScores/${g}/${uid}`).transaction(v => (v || 0) >= s ? undefined : s); // on ne garde que le meilleur score
  await eggMark(uid, g === "radar" ? "radar" : "konami");
  return { saved: s, ...(await eggBoardOf(g, uid)) };
});
async function eggBoardOf(g, uid) { // classement : mon meilleur score, mon rang, le 1er
  const v = (await db.ref(`eggScores/${g}`).once("value")).val() || {};
  const L = Object.entries(v).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]), i = L.findIndex(([u]) => u === uid);
  const top = L[0] ? { s: L[0][1], p: (await db.ref(`players/${L[0][0]}/p`).once("value")).val() || "?", me: L[0][0] === uid } : null;
  return { n: L.length, rank: i + 1, best: i >= 0 ? L[i][1] : 0, top };
}
exports.eggBoard = onCall(async req => {
  const uid = need(req), g = String((req.data || {}).g || "");
  if (!["radar", "road"].includes(g)) throw new HttpsError("invalid-argument", "game");
  return eggBoardOf(g, uid);
});
exports.eggCard = onCall(async req => {
  const uid = need(req);
  await ensureEgg0();
  let got = false;
  await db.ref(`col/${uid}/c/${EGG0}`).transaction(v => { got = !(v > 0); return v > 0 ? undefined : 1; });
  await eggMark(uid, "page0");
  if (!got) return { got: false };
  const ctx = await refreshStats(uid);
  return { got: true, k: EGG0, ach: await checkAch(uid, ctx) };
});

/* défi de la semaine : chaque semaine, chaque joueur reçoit un binôme d'un autre service (de préférence jamais rencontré) */
/* défi de la semaine en chaîne (pas en binôme) : A cherche B, B cherche C, C cherche D… et le dernier cherche A.
   Chacun a une seule cible et est la cible d'une seule personne. Seulement des comptes activés (déjà connectés).
   Ordre de préférence pour la cible : 1) autre service, carte pas encore obtenue ; 2) même service, carte pas obtenue ;
   3) autre service, carte déjà obtenue ; 4) même service, carte déjà obtenue. */
const WEEK_V = 3;
const wkScore = (col, a, b) => (((col[a.u] || {}).c || {})[b.k] > 0 ? 0 : 2) + (a.sec !== b.sec ? 1 : 0);
async function weekPairs(wk) {
  const cur = (await db.ref(`week/${wk}`).once("value")).val();
  if (cur && cur._done && cur._v === WEEK_V) return cur;
  // semaine tirée avec l'ancienne règle (binômes) : on refait le tirage tant que personne n'a validé son défi
  if (cur && cur._done && Object.keys(cur).some(u => !u.startsWith("_") && cur[u] && cur[u].done)) return cur;
  const [accs, cards, players, col] = await Promise.all([db.ref("accounts").once("value").then(s => s.val() || {}), getCards(), db.ref("players").once("value").then(s => s.val() || {}), db.ref("col").once("value").then(s => s.val() || {})]);
  const C = Object.fromEntries(cards.map(c => [c.id, c]));
  const ppl = Object.entries(accs).filter(([u, a]) => a && a.lastSeen && a.card && C[a.card] && players[u] && players[u].p && (C[a.card].fam || "e") === "e").map(([u, a]) => ({ u, k: a.card, sec: C[a.card].sec || "" }));
  // tirage reproductible pour la semaine
  let seed = wk * 2654435761 % 4294967296; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let i = ppl.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ppl[i], ppl[j]] = [ppl[j], ppl[i]]; }
  const out = { _done: true, _v: WEEK_V, _at: Date.now() };
  if (ppl.length > 1) {
    const score = (a, b) => wkScore(col, a, b);
    const chain = [ppl[0]], free = ppl.slice(1);
    while (free.length) { // à chaque pas, le meilleur suivant (autre service, jamais rencontré)
      const a = chain[chain.length - 1]; let bi = 0, bs = -1;
      free.forEach((b, i) => { const sc = score(a, b) + rnd() * .5; if (sc > bs) { bs = sc; bi = i; } });
      chain.push(free.splice(bi, 1)[0]);
    }
    chain.forEach((a, i) => { const b = chain[(i + 1) % chain.length]; out[a.u] = { u: b.u, k: b.k }; });
  }
  const tx = await db.ref(`week/${wk}`).transaction(v => (v && v._done && (v._v === WEEK_V || Object.keys(v).some(u => !u.startsWith("_") && v[u] && v[u].done)) ? v : out));
  return tx.snapshot.val();
}
exports.weekPair = onCall(async req => {
  const uid = need(req), wk = weekKey();
  let W = await weekPairs(wk);
  if (W && !W[uid] && (await cardOf(uid))) { // arrivé après le tirage : une cible parmi les joueurs déjà tirés
    const others = Object.keys(W).filter(u => !u.startsWith("_") && u !== uid);
    if (others.length) {
      const [col, acc] = await Promise.all([db.ref("col").once("value").then(s => s.val() || {}), db.ref("accounts").once("value").then(s => s.val() || {})]), C = Object.fromEntries((await getCards()).map(c => [c.id, c]));
      const me = { u: uid, k: await cardOf(uid) }; me.sec = (C[me.k] || {}).sec || "";
      const cand = others.filter(u => acc[u] && acc[u].lastSeen && W[u] && C[(acc[u] || {}).card]).map(u => ({ u, k: acc[u].card, sec: C[acc[u].card].sec || "", r: Math.random() }));
      cand.sort((x, y) => wkScore(col, me, y) - wkScore(col, me, x) || x.r - y.r);
      const o = (cand[0] || {}).u || others[Math.floor(Math.random() * others.length)], k = await cardOf(o);
      if (k) { await db.ref(`week/${wk}/${uid}`).set({ u: o, k }); W[uid] = { u: o, k }; }
    }
  }
  return { wk, pair: (W && W[uid]) || null };
});

exports.meet = onCall(async req => {
  const uid = need(req), tok = String((req.data && req.data.t) || "");
  const m = /^([\w-]{10,40})\.(\d{6,12})\.([\w-]{22})$/.exec(tok);
  if (!m) throw new HttpsError("invalid-argument", "bad-qr");
  const [, other, slotS, sig] = m, slot = Number(slotS), key = await meetKey(), now = Date.now();
  if (mac(key, other + "." + slot) !== sig) throw new HttpsError("invalid-argument", "bad-qr");
  if (now - slot * SLOT > SLOT + 6000 || slot * SLOT > now + 5000) throw new HttpsError("deadline-exceeded", "qr-expired");
  if (other === uid) throw new HttpsError("failed-precondition", "meet-self");
  const [kMe, kOt] = await Promise.all([cardOf(uid), cardOf(other)]);
  if (!kMe || !kOt) throw new HttpsError("failed-precondition", "meet-nocard");
  await meetGate(kMe, kOt);
  const day = lxDay(), [dMe, dOt] = await Promise.all([meetDayOf(uid), meetDayOf(other)]);
  if (!dMe[other] && Object.keys(dMe).length >= MEET_MAX) throw new HttpsError("resource-exhausted", "meet-limit");
  if (!dOt[uid] && Object.keys(dOt).length >= MEET_MAX) throw new HttpsError("resource-exhausted", "meet-limit-other");
  const pk = pairKey(uid, other);
  const tx = await db.ref(`meet/${pk}`).transaction(v => (v ? undefined : { at: now, by: uid }));
  const first = tx.committed;
  const at0 = ((tx.snapshot.val() || {}).at) || now;
  const res = { u: other, k: kOt, first, at0, nw: false, wk: false, xp: 0 }, evt = { at: now, type: "meet", u: uid, k: kMe, first, at0, nw: false, wk: false, xp: 0 };
  const upd = { [`meetOk/${uid}/${other}`]: now, [`meetOk/${other}/${uid}`]: now, [`meetDay/${uid}`]: { d: day, u: { ...dMe, [other]: dMe[other] || now } }, [`meetDay/${other}`]: { d: day, u: { ...dOt, [uid]: dOt[uid] || now } } };
  res.left = Math.max(0, MEET_MAX - Object.keys(upd[`meetDay/${uid}`].u).length); evt.left = Math.max(0, MEET_MAX - Object.keys(upd[`meetDay/${other}`].u).length);
  if (first) {
    const [hasMe, hasOt] = await Promise.all([db.ref(`col/${uid}/c/${kOt}`).once("value").then(s => s.val() || 0), db.ref(`col/${other}/c/${kMe}`).once("value").then(s => s.val() || 0)]);
    if (!hasMe) { upd[`col/${uid}/c/${kOt}`] = 1; res.nw = true; }
    if (!hasOt) { upd[`col/${other}/c/${kMe}`] = 1; evt.nw = true; }
    res.xp = evt.xp = 50;
  }
  // défi de la semaine : celui qui trouve sa cible valide son défi ; +100 XP pour lui et pour la personne trouvée (plus de paquet)
  const wk = weekKey(), W = (await db.ref(`week/${wk}`).once("value")).val() || {};
  for (const [seeker, found, rs, rf] of [[uid, other, res, evt], [other, uid, evt, res]]) {
    if (!(W[seeker] && W[seeker].u === found)) continue;
    const t2 = await db.ref(`week/${wk}/${seeker}/done`).transaction(v => (v ? undefined : now));
    if (!t2.committed) continue;
    rs.wk = true; rf.wkf = true;
    await Promise.all([seeker, found].map(x => db.ref(`players/${x}/wx`).transaction(b => (b || 0) + 1)));
  }
  upd[`meetEvt/${other}`] = evt;
  await db.ref().update(upd);
  if (first) {
    await Promise.all([uid, other].map(x => db.ref(`players/${x}/mt`).transaction(n => (n || 0) + 1)));
    const cards = await getCards();
    const [ca, cb] = await Promise.all([refreshStats(uid, cards), refreshStats(other, cards)]);
    res.ach = await checkAch(uid, ca); await checkAch(other, cb);
  }
  return res;
});

/* dédicace : juste après un scan (les deux sont ensemble), le collègue signe sa carte sur le téléphone de celui qui l'a */
exports.sign = onCall(async req => {
  const uid = need(req), d = req.data || {}, other = String(d.u || "");
  if (!/^[\w-]{10,40}$/.test(other) || other === uid) throw new HttpsError("invalid-argument", "bad");
  const ok = (await db.ref(`meetOk/${uid}/${other}`).once("value")).val();
  if (!ok || Date.now() - ok > MEET_XP_WIN) throw new HttpsError("failed-precondition", "sign-late");
  const k = await cardOf(other);
  if (!k) throw new HttpsError("failed-precondition", "meet-nocard");
  if (!((await db.ref(`col/${uid}/c/${k}`).once("value")).val() > 0)) throw new HttpsError("failed-precondition", "sig-notowned");
  if (d.ask) { await db.ref(`meetEvt/${other}`).set({ at: Date.now(), type: "ask", u: uid }); return { ok: true }; }
  const s = String(d.s || "");
  if (s.length > 200000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s)) throw new HttpsError("invalid-argument", "bad-sig");
  const msg = clean(d.m, 80), now = Date.now();
  const tx = await db.ref(`sig/${uid}/${k}`).transaction(v => (v ? undefined : { s, m: msg, at: now, by: other }));
  if (!tx.committed) throw new HttpsError("already-exists", "signed");
  await Promise.all([db.ref(`players/${other}/sg`).transaction(n => (n || 0) + 1), db.ref(`players/${uid}/sgn`).transaction(n => (n || 0) + 1),
    db.ref(`meetEvt/${other}`).set({ at: now, type: "sig", u: uid, xp: 30 }), db.ref(`meetOk/${uid}/${other}`).remove()]);
  return { ok: true, k };
});

/* ───────── RENDEZ-VOUS PROGRAMMÉS (Cloud Scheduler) ─────────
   Avant : Actions GitHub programmées (tools/push_daily.py, golden.py, weekly.py), déclenchées avec des heures de retard.
   Les scripts restent lançables à la main depuis GitHub ; ici, l'heure est tenue. */
const { onSchedule } = require("firebase-functions/v2/scheduler");
const locL = (o, l) => (o && typeof o === "object") ? (o[l] || o.fr || o.en || o.de || "") : (o || "");
const lxNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { mins: +p.hour * 60 + +p.minute, hour: +p.hour, wd: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday), iso: `${p.year}-${p.month}-${p.day}` }; };
async function season() { const cfg = await getCfg(), n = lxNow();
  const ok = (!cfg.start || n.iso >= cfg.start) && (!cfg.end || n.iso <= cfg.end) && (cfg.weekends || n.wd < 5); return { cfg, n, ok }; }
async function pushSend(uid, toks, title, body, go = "", tag = "acl") {
  const keys = Object.keys(toks || {}).filter(k => toks[k] && toks[k].t); if (!keys.length) return 0;
  const res = await admin.messaging().sendEachForMulticast({ tokens: keys.map(k => toks[k].t), notification: { title, body },
    webpush: { headers: { Urgency: "high" }, notification: { icon: APP_URL + "icon-192.png", badge: APP_URL + "badge-96.png", tag }, fcmOptions: { link: APP_URL + (go ? `?go=${go}` : "") } } });
  const dead = {}; let ok = 0;
  res.responses.forEach((r, i) => { if (r.success) ok++; else if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test((r.error && r.error.code) || "")) dead[`push/${uid}/${keys[i]}`] = null; else console.warn("push", uid, r.error && r.error.code); });
  if (Object.keys(dead).length) await db.ref().update(dead);
  return ok;
}
const pushAll = async (txt, go, tag) => { // txt(lang, uid) -> [titre, texte] ou null
  const [push, acc] = await Promise.all([db.ref("push").once("value").then(s => s.val() || {}), db.ref("accounts").once("value").then(s => s.val() || {})]);
  let n = 0; for (const [u, toks] of Object.entries(push)) { if (!acc[u]) continue; const m = txt(acc[u].lang || "fr", u); if (m) n += await pushSend(u, toks, m[0], m[1], go, tag); }
  return n;
};
const SCH = (schedule, fn) => onSchedule({ schedule, timeZone: TZ, retryCount: 0, timeoutSeconds: 300 }, fn);

/* paquets du jour : 7 h 45 et 12 h 05 (jours ouvrés, pendant la saison) */
async function packsPush(noon) {
  const { cfg, n, ok } = await season(); if (!ok) return console.log("hors saison / week-end");
  if (noon && (cfg.packsPerDay || 2) < 2) return console.log("un seul paquet par jour");
  const TXT = { fr: [noon ? "Ton paquet de midi est arrivé" : "Ton paquet du matin est arrivé", "Un nouveau paquet t'attend. Qui vas-tu trouver ?"],
    en: [noon ? "Your noon pack is here" : "Your morning pack is here", "A new pack is waiting for you. Who will you find?"],
    de: [noon ? "Dein Mittagspäckchen ist da" : "Dein Morgenpäckchen ist da", "Ein neues Päckchen wartet auf dich. Wen findest du heute?"] };
  const ann = []; if (!noon) { const y = +n.iso.slice(0, 4); Object.values((await db.ref("cards").once("value")).val() || {}).forEach(c => { const sc = (c && c.since) || ""; if (c && c.active !== false && sc.length === 10 && sc.slice(5) === n.iso.slice(5) && +sc.slice(0, 4) < y) ann.push([c.name || "?", y - +sc.slice(0, 4)]); }); }
  const annT = l => { if (!ann.length) return null; const [nm, y] = ann[0], more = ann.length - 1;
    return { fr: `Aujourd'hui, ${nm} fête ses ${y} an${y > 1 ? "s" : ""} chez ACL${more ? ` (et ${more} autre${more > 1 ? "s" : ""})` : ""}. Ton paquet du matin t'attend !`,
      en: `Today ${nm} celebrates ${y} year${y > 1 ? "s" : ""} at ACL${more ? ` (and ${more} more)` : ""}. Your morning pack is waiting!`,
      de: `Heute feiert ${nm} ${y} Jahr${y > 1 ? "e" : ""} bei ACL${more ? ` (und ${more} weitere)` : ""}. Dein Morgenpäckchen wartet!` }[l]; };
  // seulement à ceux qui ont vraiment un paquet du jour à ouvrir (déjà ouvert = pas de notification)
  const cols = (await db.ref("col").once("value")).val() || {}, today = dayNum(), ms = Date.now();
  const has = u => credit((cols[u] || {}).pk, cfg, today, ms).stock >= 1;
  const sent = await pushAll((l, u) => { if (!has(u)) return null; const t = TXT[l] || TXT.fr; return [t[0], annT(l) || t[1]]; }, "packs", "packs");
  console.log("notifications envoyées :", sent);
}
exports.packsMorning = SCH("45 7 * * 1-5", () => packsPush(false));
exports.packsNoon = SCH("5 12 * * 1-5", () => packsPush(true));

/* heure dorée : une heure surprise par semaine, un jour ouvré entre 9 h et 16 h */
/* carte liée de chaque joueur, recopiée dans players/{uid}/ck (lisible par tous) pour le classement */
/* ───────── traduction automatique (Cloud Translation) ─────────
   Une réponse écrite dans une langue (FR, EN ou DE) est traduite dans les deux autres.
   On ne remplit que les langues vides (ou restées identiques au texte d'origine) : une traduction saisie à la main n'est jamais écrasée.
   En cas de doute (langue non reconnue, détection peu sûre, traduction identique au texte), on laisse vide. */
const TRL = ["fr", "en", "de"];
const trHash = (kind, fr) => { let h = 5381; const x = kind + "|" + fr; for (let i = 0; i < x.length; i++) h = ((h * 33) ^ x.charCodeAt(i)) >>> 0; return kind + "_" + h.toString(36); };
async function gapi(path, body) {
  const tok = (await admin.credential.applicationDefault().getAccessToken()).access_token;
  const r = await fetch("https://translation.googleapis.com/language/translate/v2" + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error("translate " + r.status + " " + (await r.text()).slice(0, 160));
  return (await r.json()).data;
}
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
async function autoTranslate(only) {
  const [cards, quiz, trok, done] = await Promise.all([
    only ? db.ref(`cards/${only}`).once("value").then(x => ({ [only]: x.val() })) : db.ref("cards").once("value").then(x => x.val() || {}),
    only ? db.ref(`quiz/${only}`).once("value").then(x => ({ [only]: x.val() })) : db.ref("quiz").once("value").then(x => x.val() || {}),
    db.ref("config/trok").once("value").then(x => x.val() || {}), db.ref("config/trdone").once("value").then(x => x.val() || {})]);
  const secs = await db.ref("sections").once("value").then(x => x.val() || {});
  const items = []; // { src, kind, have: {fr,en,de}, put(lang, text), base }
  const clean = v => typeof v === "string" ? v.trim() : "";
  Object.entries(cards).forEach(([k, c]) => { if (!c) return; const fam = c.fam || (secs[c.sec] || {}).fam || "e";
    const obj = (path, v, kind) => { const o = typeof v === "string" ? { fr: v } : (v || {}); const src = clean(o.o) || clean(o.fr); if (!src) return;
      items.push({ src, kind, fr0: clean(o.fr), have: { fr: clean(o.fr), en: clean(o.en), de: clean(o.de) }, path, str: typeof v === "string" }); };
    if (c.role) obj(`cards/${k}/role`, c.role, fam === "e" ? "role" : "desc");
    (Array.isArray(c.facts) ? c.facts.map((f, i) => [i, f]) : Object.entries(c.facts || {})).forEach(([i, f]) => { if (f && f.k && f.k !== "plate" && f.a) obj(`cards/${k}/facts/${i}/a`, f.a, "fact"); }); });
  Object.entries(quiz).forEach(([k, q]) => { const s = q && q.s; if (!s || !Array.isArray(s.fr)) return;
    s.fr.forEach((x, i) => { const src = clean(x); if (src) items.push({ src, kind: "quiz", fr0: src, quiz: k, i, have: { fr: src, en: clean((s.en || [])[i]), de: clean((s.de || [])[i]), frt: clean((s.frt || [])[i]) } }); }); });
  // langues à compléter : vides, ou encore identiques au texte d'origine (sauf validées telles quelles par un admin)
  // (config/trdone : textes déjà passés sans rien à ajouter, pour ne pas les renvoyer à chaque fois)
  const todo = items.filter(it => { const ok = trok[trHash(it.kind, it.fr0)] || {}; it.dk = trHash("d", it.src); if (done[it.dk]) return false;
    if (it.quiz && it.have.frt) return false;
    it.miss = ["en", "de"].filter(l => !ok[l] && (!it.have[l] || it.have[l] === it.src)); return it.miss.length; });
  if (!todo.length) return 0;
  const det = [];
  for (const ch of chunks(todo, 100)) det.push(...(await gapi("/detect", { q: ch.map(x => x.src) })).detections.map(d => d[0] || {}));
  const jobs = {}; // "src>tgt" -> [{ it, l }]
  todo.forEach((it, n) => { const d = det[n]; const L = (d.language || "").slice(0, 2);
    if (!TRL.includes(L) || (d.confidence != null && d.confidence < 0.5)) return; // doute : on laisse vide
    it.L = L;
    const want = new Set(it.miss.filter(l => l !== L)); if (L !== "fr") { want.add("fr"); } // texte écrit en EN/DE : on fait aussi le FR
    if (it.quiz && L !== "fr") { want.delete("fr"); if (!it.have.frt) want.add("frt"); }
    want.forEach(l => { const tgt = l === "frt" ? "fr" : l; if (tgt === L) return; (jobs[L + ">" + tgt] = jobs[L + ">" + tgt] || []).push({ it, l }); }); });
  const out = new Map(); // it -> { lang: text }
  for (const [pair, list] of Object.entries(jobs)) { const [src, tgt] = pair.split(">");
    for (const ch of chunks(list, 100)) { const r = await gapi("", { q: ch.map(x => x.it.src), source: src, target: tgt, format: "text" });
      r.translations.forEach((tr, i) => { const v = String(tr.translatedText || "").trim(), { it, l } = ch[i];
        if (!v || v.toLowerCase() === it.src.toLowerCase()) return; // identique : doute, on laisse vide
        const o = out.get(it) || {}; o[l] = v; out.set(it, o); }); } }
  const upd = {}, qa = {};
  todo.forEach(it => { if (!out.has(it)) upd[`config/trdone/${it.dk}`] = true; });
  out.forEach((o, it) => {
    if (it.quiz) { const q = quiz[it.quiz].s; ["en", "de", "frt"].forEach(l => { if (it.L === l) o[l] = it.src; if (!o[l]) return; const arr = qa[it.quiz + "|" + l] || (Array.isArray(q[l]) && q[l].length === q.fr.length ? q[l].slice() : q.fr.map(() => "")); arr[it.i] = o[l]; qa[it.quiz + "|" + l] = arr; }); return; }
    const a = { fr: it.have.fr, en: it.have.en, de: it.have.de };
    if (it.L !== "fr") { a.o = it.src; a[it.L] = it.src; if (o.fr) a.fr = o.fr; }
    ["en", "de"].forEach(l => { if (o[l] && it.miss.includes(l)) a[l] = o[l]; });
    Object.keys(a).forEach(l => { if (!a[l]) delete a[l]; });
    upd[it.path] = a; });
  Object.entries(qa).forEach(([kl, arr]) => { const [k, l] = kl.split("|"); upd[`quiz/${k}/s/${l}`] = arr.map((x, i) => x || quiz[k].s.fr[i]); });
  if (Object.keys(upd).length) await db.ref().update(upd);
  return Object.keys(upd).length;
}
exports.autoTranslateJob = SCH("*/15 * * * *", async () => { try { console.log("autoTranslate", await autoTranslate()); } catch (e) { console.warn("autoTranslate", e.message); } });

exports.syncPlayerCards = SCH("*/30 * * * *", async () => {
  const [acc, pl] = await Promise.all([db.ref("accounts").once("value").then(s => s.val() || {}), db.ref("players").once("value").then(s => s.val() || {})]);
  const upd = {};
  Object.keys(pl).forEach(u => { const ck = (acc[u] && typeof acc[u].card === "string" && acc[u].card) || null; if ((pl[u] && pl[u].ck || null) !== ck) upd[`players/${u}/ck`] = ck; });
  if (Object.keys(upd).length) await db.ref().update(upd);
  console.log("syncPlayerCards", Object.keys(upd).length);
});
exports.goldenHour = SCH("*/10 8-17 * * 1-5", async () => {
  const { ok, n } = await season(); if (!ok) return;
  const DAY = dayNum(), WK = weekKey(), mins = n.mins;
  let plan = (await db.ref(`golden/plan/${WK}`).once("value")).val();
  if (!plan) {
    const monday = DAY - (DAY + 3) % 7, days = []; for (let d = DAY; d < monday + 5; d++) if (d > DAY || mins < 15 * 60) days.push(d);
    if (!days.length) return;
    const d = days[Math.floor(Math.random() * days.length)], lo = d === DAY ? Math.max(9 * 60, mins + 20) : 9 * 60, steps = Math.floor((16 * 60 - lo) / 10) + 1;
    if (steps < 1) return;
    plan = { d, m: lo + 10 * Math.floor(Math.random() * steps) }; await db.ref(`golden/plan/${WK}`).set(plan);
  }
  const live = (await db.ref("golden/live").once("value")).val() || {};
  if (live.wk === WK || DAY < plan.d || (DAY === plan.d && mins < plan.m) || mins > 17 * 60 + 30) return;
  const t = Date.now(); await db.ref("golden/live").set({ wk: WK, from: t, to: t + 3600e3 });
  const TXT = { fr: ["L'heure dorée a commencé !", "Un paquet offert pour tous ceux qui passent dans l'heure."], en: ["Golden hour has started!", "A free pack for everyone who drops by within the hour."],
    de: ["Die goldene Stunde hat begonnen!", "Ein Gratis-Päckchen für alle, die in der nächsten Stunde vorbeischauen."] };
  console.log("heure dorée ouverte · notifications :", await pushAll(l => TXT[l] || TXT.fr, "home", "golden"));
});

/* rendez-vous de la semaine : coupe des services (vendredi 16 h) et résumé (lundi 6 h 30) */
async function weekly(mode) {
  const [players, acc, cards] = await Promise.all(["players", "accounts", "cards"].map(p => db.ref(p).once("value").then(s => s.val() || {})));
  const secOf = u => { const k = (acc[u] || {}).card, c = k && cards[k]; return c && typeof c === "object" ? c.sec || null : null; };
  const fix = {}; for (const [u, p] of Object.entries(players)) if (p && typeof p === "object" && acc[u] && (p.sec || null) !== secOf(u)) { p.sec = secOf(u); fix[`players/${u}/sec`] = p.sec; }
  if (Object.keys(fix).length) await db.ref().update(fix);
  const snapshot = async () => { const upd = {}; for (const [u, p] of Object.entries(players)) { if (!acc[u] || !p || typeof p !== "object") continue; for (const [k, w] of [["own", "w0"], ["qp", "wq"], ["tr", "wt"], ["pk", "wp"]]) upd[`${u}/${w}`] = p[k] || 0; } if (Object.keys(upd).length) await db.ref("players").update(upd); };
  { const cfg = await getCfg(), iso = lxNow().iso; if ((cfg.start && iso < cfg.start) || (cfg.end && iso > cfg.end)) return console.log("hors saison"); }
  const WK = weekKey(), now = Date.now();
  if (mode === "cup") {
    if ((await db.ref(`cup/${WK}`).once("value")).val()) return;
    const secs = (await db.ref("sections").once("value")).val() || {}, grp = {};
    for (const [u, p] of Object.entries(players)) if (acc[u] && p && typeof p === "object" && p.sec && p.p) (grp[p.sec] = grp[p.sec] || []).push([u, Math.max(0, (p.own || 0) - (p.w0 != null ? p.w0 : (p.own || 0)))]);
    const score = Object.fromEntries(Object.entries(grp).filter(([, m]) => m.length).map(([s, m]) => [s, m.reduce((a, [, x]) => a + x, 0) / m.length]));
    const ss = Object.keys(score); if (!ss.length || Math.max(...Object.values(score)) <= 0) return console.log("personne n'a progressé");
    const win = ss.sort((a, b) => score[b] - score[a] || grp[b].length - grp[a].length)[0], avg = Math.round(score[win] * 10) / 10;
    await db.ref(`cup/${WK}`).set({ sec: win, avg, n: grp[win].length, at: now, board: Object.fromEntries(ss.map(s => [s, Math.round(score[s] * 10) / 10])) });
    const members = new Set(grp[win].map(([u]) => u));
    await Promise.all([...members].map(u => db.ref(`col/${u}/pk`).transaction(p => { p = p || {}; p.bonus = (p.bonus || 0) + 1; p.full = Math.min((p.full || 0) + 1, p.bonus); return p; }))); // 1 paquet de 5 cartes par membre
    const n = await pushAll((L, u) => { const name = locL((secs[win] || {}).name, L), me = members.has(u), a = String(avg).replace(".", ",");
      return ({ fr: [`Coupe des services : ${name} gagne la semaine !`, me ? "Ton service gagne : un paquet de 5 cartes t'attend." : `${a} nouvelles cartes par personne. Revanche lundi !`],
        en: [`Department Cup: ${name} wins the week!`, me ? "Your department wins: a 5-card pack is waiting for you." : `${avg} new cards per person. Rematch on Monday!`],
        de: [`Abteilungs-Cup: ${name} gewinnt die Woche!`, me ? "Deine Abteilung gewinnt: ein Päckchen mit 5 Karten wartet auf dich." : `${a} neue Karten pro Person. Revanche am Montag!`] })[L] || null; }, "rank", "cup");
    return console.log(`coupe : ${win} (${avg}) · notifications : ${n}`);
  }
  if (mode === "recap") {
    const push = (await db.ref("push").once("value")).val() || {}; let n = 0;
    for (const [u, p] of Object.entries(players)) {
      if (!acc[u] || !p || typeof p !== "object" || p.w0 == null) continue;
      const d = Object.fromEntries([["own", "w0"], ["qp", "wq"], ["tr", "wt"], ["pk", "wp"]].map(([k, w]) => [k, Math.max(0, (p[k] || 0) - (p[w] || 0))]));
      await db.ref(`accounts/${u}/week`).set({ wk: WK - 1, at: now, ...d });
      if (!Object.values(d).some(Boolean) || !push[u]) continue;
      const L = acc[u].lang || "fr", s = (x, a, b) => x > 1 || (L === "en" && x !== 1) ? b : a;
      const parts = { fr: [`+${d.own} ${s(d.own, "carte", "cartes")}`, `${d.qp} ${s(d.qp, "quiz réussi", "quiz réussis")}`, `${d.tr} ${s(d.tr, "échange", "échanges")}`, `${d.pk} ${s(d.pk, "paquet ouvert", "paquets ouverts")}`],
        en: [`+${d.own} ${s(d.own, "card", "cards")}`, `${d.qp} ${s(d.qp, "quiz", "quizzes")} right`, `${d.tr} ${s(d.tr, "trade", "trades")}`, `${d.pk} ${s(d.pk, "pack", "packs")} opened`],
        de: [`+${d.own} ${d.own !== 1 ? "Karten" : "Karte"}`, `${d.qp} Quiz richtig`, `${d.tr} ${d.tr !== 1 ? "Tausche" : "Tausch"}`, `${d.pk} Päckchen geöffnet`] }[L] || [];
      const title = { fr: "Ta semaine en bref", en: "Your week at a glance", de: "Deine Woche im Überblick" }[L] || "Ta semaine en bref";
      n += await pushSend(u, push[u], title, parts.filter((x, i) => [d.own, d.qp, d.tr, d.pk][i]).join(" · "), "home", "week");
    }
    await snapshot(); console.log("résumés envoyés :", n);
  }
}
/* Jubilés : quelques cartes bonus « paliers » (jub = nombre d'années à partir duquel on la reçoit, ex. 1, 5, 10, 20, 30).
   Chaque jour ouvré à 9 h 05, chaque compte relié à une carte qui a une date « Chez ACL depuis » reçoit les paliers
   atteints qu'il n'a pas encore (rattrape aussi les week-ends). Le verso affiche le vrai nombre d'années. */
const JUB_T = { fr: n => [`🎉 ${n} an${n > 1 ? "s" : ""} chez ACL !`, "Ta carte Jubilé t'attend dans ton album."], en: n => [`🎉 ${n} year${n > 1 ? "s" : ""} at ACL!`, "Your Jubilee card is waiting in your album."], de: n => [`🎉 ${n} Jahr${n > 1 ? "e" : ""} beim ACL!`, "Deine Jubiläumskarte wartet in deinem Album."] };
async function jubilees() {
  const [cards, accs, cols, push] = await Promise.all([db.ref("cards").once("value").then(s => s.val() || {}), db.ref("accounts").once("value").then(s => s.val() || {}), db.ref("col").once("value").then(s => s.val() || {}), db.ref("push").once("value").then(s => s.val() || {})]);
  const J = Object.entries(cards).filter(([, c]) => c && +c.jub > 0 && c.active !== false && c.r).map(([k, c]) => ({ k, n: +c.jub }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  let n = 0;
  for (const [u, a] of Object.entries(accs)) {
    const c = a && a.card && cards[a.card], since = c && /^\d{4}-\d{2}-\d{2}$/.test(c.since || "") ? c.since : null; if (!since || since > today) continue;
    const yrs = +today.slice(0, 4) - +since.slice(0, 4) - (today.slice(5) < since.slice(5) ? 1 : 0), mine = (cols[u] || {}).c || {};
    const due = J.filter(j => j.n <= yrs && !(mine[j.k] > 0)); if (!due.length) continue;
    for (const j of due) await db.ref(`col/${u}/c/${j.k}`).transaction(x => (x || 0) + 1);
    n += due.length;
    const m = (JUB_T[a.lang] || JUB_T.fr)(yrs); if (push[u]) await pushSend(u, push[u], m[0], m[1], "album", "jub").catch(() => 0);
  }
  console.log("jubilés donnés :", n); return n;
}
exports.jubileeDaily = SCH("5 9 * * 1-5", jubilees);
exports.weeklyCup = SCH("0 16 * * 5", () => weekly("cup"));
exports.weeklyRecap = SCH("30 6 * * 1", () => weekly("recap"));
