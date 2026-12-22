/* ACL d'Kollek' : secrets cachés (easter eggs). Module à part, branché sur l'appli via window.EGG_APP.
   window.EGG_DEMO = true : affiche en plus le carnet des secrets (démo seulement). */
(() => {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const html = document.documentElement;
  const mk = (cls, inner = "", tag = "div") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = inner; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const APP = () => window.EGG_APP || {};
  const tab = () => { try { return APP().tab(); } catch (e) { return ""; } };
  const go = t => { try { APP().go(t); } catch (e) {} };
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const DEMO = !!window.EGG_DEMO;
  const LANG = () => { try { const l = localStorage.getItem("acl_lang"); if (["fr", "en", "de"].includes(l)) return l; } catch (e) {} const n = (navigator.language || "fr").slice(0, 2); return ["en", "de"].includes(n) ? n : "fr"; };

  /* ── Textes (FR / EN / DE) ── */
  const TX = {
    fr: { found: n => `Secret trouvé · ${n}`, again: "Secret déjà trouvé", e1932: "Mode 1932", eph: "Appel de phares", e26000: "Assistance 26 000", eklaxon: "Klaxon", esticker: "Sticker décollé", ekonami: "Code Konami", eholo: "Carte holographique", ecrown: "Couronne du podium", epage0: "Carte cachée", eradar: "Flashé !", ecredits: "Générique", edvd: "Économiseur d'écran", egold: "Paquet doré", eowl: "Oiseau de nuit", edates: "Jours spéciaux",
      v_on: "Bienvenue en 1932. Tapez « 2026 » pour revenir.", v_off: "Retour en 2026.", stamp: "Fondé en 1932", ph_off: "Éteindre les phares", tow: "Assistance ACL, on arrive !", honk: "Tût-tût !", back: "Une carte oubliée derrière l'album…", back_tap: "Touche-la pour la décoller", back_print: "Album officiel · Édition 2026", back_bin: "Ne pas jeter sur la voie publique", c0_name: "La dépanneuse", c0_sub: "Carte secrète · 26 000", c0_got: "Carte secrète trouvée !", c0_txt: "Elle n'existe nulle part ailleurs : seuls ceux qui ont regardé derrière l'album l'ont.", c0_keep: "Garder précieusement", peek: "Il y a quelque chose derrière…",
      tk_h: "Avis de contravention", tk_b: k => `Flashé à ${k} km/h`, tk_where: "Lieu : ton album · Limite : 50 km/h", tk_new: b => b ? `Nouveau record ! (ancien : ${b} km/h)` : "Premier record !", tk_best: b => `Record à battre : ${b} km/h`, tk_fine: "Amende : aucune. Mais ralentis, les cartes ont le tournis.",
      cr_close: "Touche pour fermer", cr: n => [["", "<b class='egg-cr-big'>ACL d'Kollek'</b>"], ["Une production", "ACL Luxembourg"], ["Réalisation", "L'équipe Marcom"], ["Avec", `${n || "Tous les"} collègues en cartes`], ["Directeur de la photographie", "Ton smartphone"], ["Cascades", "La dépanneuse jaune"], ["Traductions", "Un robot très poli"], ["Coiffure et maquillage", "Personne. On assume."], ["Musique originale", "Un klaxon (essaie le logo…)"], ["Remerciements", "À tous ceux qui ont ouvert un paquet avant le café"], ["", "Aucun pneu n'a été maltraité pendant le tournage."], ["", "<span class='egg-cr-hint'>Et si on remontait le temps ?<br>Indice : l'année où tout a commencé.</span>"], ["", "<b>FIN</b>"]],
      dvd_c: n => `Coins : ${n}`, dvd_x: "Touche pour revenir", gold_tag: "Paquet doré", gold_toast: "Paquet doré ! 2 Mythic et 3 Oldtimer pour toi.", owl_at: t => `Rencontre validée à ${t}`, owl_h: "Oiseaux de nuit", owl_p: "Se croiser à une heure pareille… On ne pose pas de questions. Hou-hou !", owl_ok: "Bonne nuit", holo_hint: "Ouvre une carte pour voir l'effet." },
    en: { found: n => `Secret found · ${n}`, again: "Secret already found", e1932: "1932 mode", eph: "Headlight flash", e26000: "Assistance 26 000", eklaxon: "Horn", esticker: "Peeled sticker", ekonami: "Konami code", eholo: "Holographic card", ecrown: "Podium crown", epage0: "Hidden card", eradar: "Speed trap!", ecredits: "End credits", edvd: "Screensaver", egold: "Golden pack", eowl: "Night owl", edates: "Special days",
      v_on: "Welcome to 1932. Type “2026” to come back.", v_off: "Back to 2026.", stamp: "Founded 1932", ph_off: "Lights off", tow: "ACL assistance, on our way!", honk: "Honk honk!", back: "A card forgotten behind the album…", back_tap: "Tap it to peel it off", back_print: "Official album · 2026 edition", back_bin: "Do not litter", c0_name: "The tow truck", c0_sub: "Secret card · 26 000", c0_got: "Secret card found!", c0_txt: "It exists nowhere else: only those who looked behind the album have it.", c0_keep: "Keep it safe", peek: "There's something behind…",
      tk_h: "Speeding ticket", tk_b: k => `Caught at ${k} km/h`, tk_where: "Place: your album · Limit: 50 km/h", tk_new: b => b ? `New record! (was ${b} km/h)` : "First record!", tk_best: b => `Record to beat: ${b} km/h`, tk_fine: "Fine: none. But slow down, the cards are dizzy.",
      cr_close: "Tap to close", cr: n => [["", "<b class='egg-cr-big'>ACL d'Kollek'</b>"], ["A production by", "ACL Luxembourg"], ["Directed by", "The Marcom team"], ["Starring", `${n || "All the"} colleagues on cards`], ["Director of photography", "Your smartphone"], ["Stunts", "The yellow tow truck"], ["Translations", "A very polite robot"], ["Hair and make-up", "Nobody. We own it."], ["Original score", "A horn (try the logo…)"], ["Thanks", "To everyone who opened a pack before coffee"], ["", "No tyres were harmed during filming."], ["", "<span class='egg-cr-hint'>What if we went back in time?<br>Hint: the year it all began.</span>"], ["", "<b>THE END</b>"]],
      dvd_c: n => `Corners: ${n}`, dvd_x: "Tap to come back", gold_tag: "Golden pack", gold_toast: "Golden pack! 2 Mythic and 3 Oldtimer for you.", owl_at: t => `Meeting confirmed at ${t}`, owl_h: "Night owls", owl_p: "Meeting at this hour… We won't ask. Hoo-hoo!", owl_ok: "Good night", holo_hint: "Open a card to see the effect." },
    de: { found: n => `Geheimnis entdeckt · ${n}`, again: "Schon entdeckt", e1932: "Modus 1932", eph: "Lichthupe", e26000: "Pannenhilfe 26 000", eklaxon: "Hupe", esticker: "Abgelöster Sticker", ekonami: "Konami-Code", eholo: "Holografische Karte", ecrown: "Podiumskrone", epage0: "Versteckte Karte", eradar: "Geblitzt!", ecredits: "Abspann", edvd: "Bildschirmschoner", egold: "Goldenes Päckchen", eowl: "Nachteule", edates: "Besondere Tage",
      v_on: "Willkommen im Jahr 1932. Tippe „2026“, um zurückzukehren.", v_off: "Zurück im Jahr 2026.", stamp: "Gegründet 1932", ph_off: "Licht aus", tow: "ACL-Pannenhilfe, wir kommen!", honk: "Tut-tut!", back: "Eine Karte, hinter dem Album vergessen…", back_tap: "Tippe, um sie abzulösen", back_print: "Offizielles Album · Ausgabe 2026", back_bin: "Nicht in die Landschaft werfen", c0_name: "Der Abschleppwagen", c0_sub: "Geheime Karte · 26 000", c0_got: "Geheime Karte gefunden!", c0_txt: "Es gibt sie nirgendwo sonst: Nur wer hinter das Album geschaut hat, hat sie.", c0_keep: "Gut aufbewahren", peek: "Da ist etwas dahinter…",
      tk_h: "Bußgeldbescheid", tk_b: k => `Geblitzt mit ${k} km/h`, tk_where: "Ort: dein Album · Limit: 50 km/h", tk_new: b => b ? `Neuer Rekord! (vorher ${b} km/h)` : "Erster Rekord!", tk_best: b => `Rekord: ${b} km/h`, tk_fine: "Bußgeld: keins. Aber langsamer, den Karten wird schwindelig.",
      cr_close: "Tippen zum Schließen", cr: n => [["", "<b class='egg-cr-big'>ACL d'Kollek'</b>"], ["Eine Produktion von", "ACL Luxemburg"], ["Regie", "Das Marcom-Team"], ["Mit", `${n || "Allen"} Kolleginnen und Kollegen auf Karten`], ["Kamera", "Dein Smartphone"], ["Stunts", "Der gelbe Abschleppwagen"], ["Übersetzungen", "Ein sehr höflicher Roboter"], ["Maske", "Niemand. Wir stehen dazu."], ["Musik", "Eine Hupe (probier das Logo…)"], ["Dank", "An alle, die vor dem Kaffee ein Päckchen geöffnet haben"], ["", "Bei den Dreharbeiten wurden keine Reifen verletzt."], ["", "<span class='egg-cr-hint'>Und wenn wir in der Zeit zurückreisen?<br>Tipp: das Jahr, in dem alles begann.</span>"], ["", "<b>ENDE</b>"]],
      dvd_c: n => `Ecken: ${n}`, dvd_x: "Tippen, um zurückzukehren", gold_tag: "Goldenes Päckchen", gold_toast: "Goldenes Päckchen! 2 Mythic und 3 Oldtimer für dich.", owl_at: t => `Treffen bestätigt um ${t}`, owl_h: "Nachteulen", owl_p: "Ein Treffen um diese Uhrzeit… Wir fragen nicht. Huhu!", owl_ok: "Gute Nacht", holo_hint: "Öffne eine Karte, um den Effekt zu sehen." }
  };
  const T = k => { const L = TX[LANG()] || TX.fr; return k in L ? L[k] : TX.fr[k]; };

  /* ── Dessins ── */
  const van = (cls = "") => `<div class="egg-van ${cls}"><img src="van.png" alt=""><img class="egg-wh l" src="wheel.png" alt=""><img class="egg-wh r" src="wheel.png" alt=""></div>`;
  const SVG = {
    crown: `<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M4 36L8 8l14 14L32 4l10 18L56 8l4 28z" fill="#FCD900" stroke="#111" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="26" r="4" fill="#ff5a5a" stroke="#111" stroke-width="2"/></svg>`,
    owl: `<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M20 40c0-22 18-34 40-34s40 12 40 34v50c0 22-18 34-40 34S20 112 20 90z" fill="#8a6a4a" stroke="#111" stroke-width="5"/><path d="M20 30L14 8l22 14M100 30l6-22-22 14" fill="#8a6a4a" stroke="#111" stroke-width="5" stroke-linejoin="round"/><circle cx="42" cy="50" r="17" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="78" cy="50" r="17" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="44" cy="52" r="7" fill="#111"/><circle cx="76" cy="52" r="7" fill="#111"/><path d="M54 66l6 10 6-10z" fill="#FCD900" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M38 92c8 6 36 6 44 0M42 104c6 4 30 4 36 0" fill="none" stroke="#5c4530" stroke-width="4" stroke-linecap="round"/></svg>`,
    hat: `<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M8 46C14 22 34 6 58 10c-6 6-6 18 2 30z" fill="#e3262f" stroke="#111" stroke-width="4" stroke-linejoin="round"/><rect x="2" y="40" width="64" height="14" rx="7" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="64" cy="12" r="8" fill="#fff" stroke="#111" stroke-width="4"/></svg>`,
    fish: `<svg viewBox="0 0 120 64" aria-hidden="true"><path d="M8 32C26 6 70 4 92 32 70 60 26 58 8 32z" fill="#5cc8ff" stroke="#111" stroke-width="5" stroke-linejoin="round"/><path d="M92 32l24-20v40z" fill="#5cc8ff" stroke="#111" stroke-width="5" stroke-linejoin="round"/><circle cx="30" cy="28" r="5" fill="#111"/><path d="M50 18c6 8 6 20 0 28M64 18c6 8 6 20 0 28" fill="none" stroke="#111" stroke-width="3"/></svg>`,
    key: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12.5 12H22M18 12v4M21 12v3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`
  };

  /* ── Sons (WebAudio, toujours après un geste) ── */
  let AC = null;
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) {} return AC; };
  const tone = (f, d, type = "square", at = 0, vol = .08) => { const c = ac(); if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, c.currentTime + at); g.gain.linearRampToValueAtTime(vol, c.currentTime + at + .02); g.gain.setValueAtTime(vol, c.currentTime + at + d - .05); g.gain.linearRampToValueAtTime(0, c.currentTime + at + d); o.connect(g).connect(c.destination); o.start(c.currentTime + at); o.stop(c.currentTime + at + d + .02); };
  const honk = () => { [0, .42].forEach(at => { tone(392, .3, "square", at); tone(494, .3, "sawtooth", at, .05); }); };
  const ding = () => { tone(1568, .5, "sine", 0, .1); tone(2093, .6, "sine", .02, .05); };
  const noise = (dur = .06, vol = .25, lp = 0) => { const c = ac(); if (!c) return; const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = c.createBufferSource(), g = c.createGain(); g.gain.value = vol; s.buffer = b; let n = s; if (lp) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; s.connect(f); n = f; } n.connect(g).connect(c.destination); s.start(); };
  const click = () => noise(.06, .25);
  const chime = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, "triangle", i * .09, .07));

  /* ── Les secrets ── */
  const EGGS = [
    { id: "1932", g: "Mot caché", how: "Écrire « 1932 » (année de création de l'ACL) seul dans un champ de texte, par exemple la recherche de l'album en vue Grille, ou au clavier. « 2026 » pour revenir.", fx: "Toute l'appli passe en vintage : papier, écriture à la main, machine à écrire, cadres dessinés, cartes en carton scotchées.", run: () => vintage(true) },
    { id: "ph", g: "Mot caché", how: "Écrire « phares ». Toucher deux fois l'écran pour faire un appel de phares.", fx: "L'écran s'éteint, deux faisceaux de phares suivent ton doigt. (Déjà en ligne.)", run: () => phares(true) },
    { id: "26000", g: "Mot caché", how: "Écrire « 26000 », le numéro d'assistance de l'ACL.", fx: "La dépanneuse arrive en grand, accroche l'écran et l'emmène jusqu'à l'accueil.", run: () => tow() },
    { id: "klaxon", g: "Geste", how: "Toucher 5 fois vite le logo ACL en haut.", fx: "Tût-tût ! La dépanneuse traverse l'écran.", run: () => klaxon() },
    { id: "sticker", g: "Geste", how: "Toucher le sticker « d'Kollek' » sur l'écran de chargement.", fx: "Le sticker se décolle par un coin, puis se recolle.", run: () => bootAgain() },
    { id: "konami", g: "Geste", how: "↑ ↑ ↓ ↓ ← → ← → au clavier, ou les mêmes glissements du doigt.", fx: "Une pluie de dépanneuses.", run: () => rain() },
    { id: "holo", g: "Geste", how: "Sur une carte, frotter vite de gauche à droite, ou secouer le téléphone (Android).", fx: "La carte devient holographique quelques secondes.", run: () => holoTry() },
    { id: "crown", g: "Geste", how: "Toucher 3 fois le 1er d'un podium (accueil ou Podiums).", fx: "Le 1er saute et reçoit une couronne.", run: () => crownTry() },
    { id: "page0", g: "Geste", how: "Dans l'album, tout en bas, continuer à tirer vers le haut. Une seule fois : ensuite c'est désactivé.", fx: "Le dos de l'album apparaît, avec une carte secrète scotchée dessus.", run: () => page0(true) },
    { id: "radar", g: "Geste", how: "Faire défiler l'album très vite.", fx: "Flash du radar, contravention et record de vitesse à battre.", run: () => radar(147) },
    { id: "credits", g: "Geste", how: "Appui long sur le numéro de version, tout en bas de Mon compte › Réglages ou de l'Aide.", fx: "Le générique de fin défile comme au cinéma (avec un indice pour un autre secret).", run: () => credits() },
    { id: "dvd", g: "Attente", how: "Ne rien toucher pendant 40 secondes.", fx: "La dépanneuse rebondit sur les bords. Si elle touche un coin pile : confettis.", run: () => dvd() },
    { id: "gold", g: "Chance", how: "1 chance sur 500 à chaque paquet. Dans la démo : « Essayer » prépare le prochain paquet.", fx: "Le paquet devient doré et contient 2 Mythic et 3 Oldtimer.", run: () => goldNext() },
    { id: "owl", g: "Horaire", how: "Valider une rencontre entre 23 h et 1 h du matin.", fx: "Un hibou vient féliciter les deux collègues.", run: () => owl() },
    { id: "dates", g: "Calendrier", how: "Tout seul selon la date : Noël (en ce moment !), 23 juin, 1er avril, vendredi 13.", fx: "L'écran de chargement et l'en-tête se déguisent.", run: () => datesPick() }
  ];
  const N = EGGS.length;
  const title = id => T("e" + id);
  let FOUND = store.get("acl_eggs", []).filter(id => EGGS.some(e => e.id === id));
  { const old = store.get("acl_eggs", []); if (old.includes("phares") && !FOUND.includes("ph")) { FOUND.push("ph"); store.set("acl_eggs", FOUND); } }

  /* ── Toast « secret trouvé » ── */
  function found(id) {
    if (!EGGS.some(x => x.id === id)) return;
    const first = !FOUND.includes(id);
    if (first) { FOUND.push(id); store.set("acl_eggs", FOUND); }
    pill();
    if (!first && !DEMO) return;
    const box = mk("egg-toast" + (first ? "" : " again"), `<span class="egg-tk">${SVG.key}</span><span><small>${first ? T("found")(`${FOUND.length}/${N}`) : T("again")}</small><b>${esc(title(id))}</b></span>`);
    document.body.appendChild(box); if (first) chime();
    setTimeout(() => box.classList.add("out"), 2600); setTimeout(() => box.remove(), 3100);
  }

  /* ── Mots cachés : clavier, ou mot seul dans un champ de texte (rien n'est perdu en le vidant) ── */
  const WORDS = { "1932": () => vintage(true), "2026": () => vintage(false), "26000": () => tow(), phares: () => phares(!PH), headlights: () => phares(!PH), scheinwerfer: () => phares(!PH) };
  let BUF = "";
  addEventListener("keydown", e => {
    if (e.key === "Escape") { phares(false); return; }
    if (!e.key || e.key.length !== 1 || (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]"))) return;
    BUF = (BUF + e.key.toLowerCase()).slice(-14);
    for (const w in WORDS) if (BUF.endsWith(w)) { BUF = ""; WORDS[w](); return; }
  });
  document.addEventListener("input", e => {
    const el = e.target; if (!el.matches || !el.matches("input[type=search],input:not([type]),input[type=text]")) return;
    const v = el.value.trim().toLowerCase().replace(/\s/g, ""); if (!WORDS[v]) return;
    setTimeout(() => { const f = (el.id && document.getElementById(el.id)) || el; if (f.value.trim().toLowerCase().replace(/\s/g, "") !== v) return; f.value = ""; f.dispatchEvent(new Event("input", { bubbles: true })); f.blur(); WORDS[v](); }, 300);
  }, true);

  /* 1 ─ Mode 1932 */
  function vintage(on) {
    if (on === html.classList.contains("egg-1932")) return;
    html.classList.toggle("egg-1932", on);
    $$(".egg-paper").forEach(x => x.remove());
    if (on) {
      const p = mk("egg-paper", `<div class="egg-stamp"><b>ACL</b><span></span></div>`); p.querySelector("span").textContent = T("stamp");
      document.body.appendChild(p); ding(); typeNote(T("v_on")); found("1932");
    } else typeNote(T("v_off"));
  }
  function typeNote(txt) {
    $$(".egg-type").forEach(x => x.remove());
    const n = mk("egg-type"); document.body.appendChild(n);
    let i = 0; const step = () => { if (i <= txt.length) { n.textContent = txt.slice(0, i++); if (i % 2) click(); setTimeout(step, 38); } else setTimeout(() => { n.classList.add("out"); setTimeout(() => n.remove(), 500); }, 1800); };
    step();
  }

  /* 2 ─ Appel de phares */
  let PH = null, last = 0;
  const mv = (x, y) => { if (!PH) return; PH.style.setProperty("--x", x + "px"); PH.style.setProperty("--y", y + "px"); };
  const pm = e => { const p = e.touches ? e.touches[0] : e; if (p) mv(p.clientX, p.clientY); };
  const dbl = e => { if (!PH) return; pm(e); const n = Date.now(); if (n - last < 320) { PH.classList.remove("flash"); void PH.offsetWidth; PH.classList.add("flash"); } last = n; };
  function phares(on) {
    if (!on) { if (!PH) return; PH.remove(); PH = null; removeEventListener("pointermove", pm); removeEventListener("touchmove", pm); removeEventListener("pointerdown", dbl, true); return; }
    if (PH) return;
    PH = mk("egg-ph", `<button class="egg-ph-off" type="button"></button>`);
    const b = PH.querySelector("button"); b.textContent = T("ph_off"); b.onclick = () => phares(false);
    document.body.appendChild(PH); mv(innerWidth / 2, innerHeight * .45);
    addEventListener("pointermove", pm, { passive: true }); addEventListener("touchmove", pm, { passive: true }); addEventListener("pointerdown", dbl, true);
    found("ph");
  }

  /* 3 ─ Dépanneuse 26 000 (en grand) */
  function tow() {
    if ($(".egg-tow")) return;
    const v = $("#view"), tr = mk("egg-tow", `<div class="egg-bub"></div>${van()}`); tr.querySelector(".egg-bub").textContent = T("tow");
    document.body.appendChild(tr); honk();
    setTimeout(() => tr.classList.add("stop"), 1400);
    setTimeout(() => { tr.classList.remove("stop"); tr.classList.add("pull"); if (v) v.classList.add("egg-towed"); }, 2300);
    setTimeout(() => { go("home"); if (v) { v.classList.remove("egg-towed"); v.classList.add("egg-back"); setTimeout(() => v.classList.remove("egg-back"), 700); } }, 3800);
    setTimeout(() => tr.remove(), 4000);
    found("26000");
  }

  /* 4 ─ Klaxon */
  let KT = [];
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest(".brand")) return;
    const n = Date.now(); KT = KT.filter(t => n - t < 2200); KT.push(n);
    if (KT.length >= 5) { KT = []; klaxon(); }
  }, true);
  function klaxon() {
    honk();
    const c = mk("egg-car", `<span class="egg-bub"></span>${van()}`); c.querySelector(".egg-bub").textContent = T("honk"); document.body.appendChild(c);
    setTimeout(() => c.remove(), 3100);
    found("klaxon");
  }

  /* 5 ─ Sticker décollé : on le soulève par le coin (pli qui avance, dos du papier ombré), on hésite, il se recolle et on lisse */
  document.addEventListener("pointerdown", e => { const s = e.target.closest && e.target.closest(".bt-stk"); if (s) peel(s); }, true);
  function peel(s) {
    if (s.dataset.peel) return; s.dataset.peel = "1";
    const H = s.offsetHeight, W = s.offsetWidth, D = Math.min(H * 1.25, W * .55);
    s.style.animation = "none"; s.style.transform = "translate(-50%, -50%) rotate(-7deg)"; s.classList.add("egg-peeling");
    const fl = mk("egg-flap", `<i></i>`); s.appendChild(fl);
    const out = t => 1 - Math.pow(1 - t, 3), io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, lin = t => t;
    // [durée, d0, d1, courbe]  (d en fraction de D)
    const steps = [[120, 0, .06, lin], [820, .06, .92, out], [380, .92, .86, io], [300, .86, .95, io], [520, .95, 0, io], [160, 0, 0, lin]];
    let i = 0, t0 = performance.now(); noise(.35, .06, 1800);
    const frame = n => {
      const [dur, a, b, f] = steps[i], k = Math.min(1, (n - t0) / dur), d = (a + (b - a) * f(k)) * D;
      s.style.setProperty("--d", d.toFixed(1) + "px");
      fl.style.setProperty("--sh", (2 + d / D * 9).toFixed(1) + "px");
      if (i === 5) s.style.transform = `translate(-50%, -50%) rotate(-7deg) scale(${1 - Math.sin(k * Math.PI) * .025})`;
      if (k >= 1) { i++; t0 = n; if (i === 4) noise(.3, .05, 1500); if (i === 5) noise(.07, .3, 900);
        if (i === steps.length) { fl.remove(); s.classList.remove("egg-peeling"); s.style.transform = ""; s.style.removeProperty("--d"); s.style.animation = "btWob 2.6s ease-in-out infinite"; delete s.dataset.peel; return; } }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    found("sticker");
  }
  function bootAgain() {
    const b = mk("boot bt egg-boot", `<div class="bt-rows">${[2, 1, 0, 1, 2].map(d => `<div class="bt-r${d ? "" : " m"}" style="--d:${d}"><img src="acl-logo.svg" alt=""></div>`).join("")}</div><span class="bt-stk">d'Kollek'</span><div class="egg-boot-hint">Touche le sticker !<small>Touche ailleurs pour fermer</small></div>`);
    b.addEventListener("click", e => { if (!e.target.closest(".bt-stk")) { b.classList.add("bt-out"); setTimeout(() => b.remove(), 400); } });
    document.body.appendChild(b); dateDecor(b);
  }

  /* 6 ─ Konami : pluie de dépanneuses */
  const KON = ["u", "u", "d", "d", "l", "r", "l", "r"]; let KS = [];
  const kpush = d => { KS = KS.concat(d).slice(-8); if (KS.join() === KON.join()) { KS = []; rain(); } };
  addEventListener("keydown", e => { const d = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" }[e.key]; if (d) kpush(d); });
  let TS = null;
  addEventListener("touchstart", e => { const t = e.touches[0]; TS = { x: t.clientX, y: t.clientY, t: Date.now() }; }, { passive: true });
  addEventListener("touchend", e => { if (!TS) return; const t = e.changedTouches[0], dx = t.clientX - TS.x, dy = t.clientY - TS.y; if (Date.now() - TS.t < 600 && Math.max(Math.abs(dx), Math.abs(dy)) > 40) kpush(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : (dy > 0 ? "d" : "u")); TS = null; }, { passive: true });
  function rain() {
    if ($(".egg-rain")) return;
    const box = mk("egg-rain"); document.body.appendChild(box);
    for (let i = 0; i < 18; i++) { const c = mk("egg-rv", van()); c.style.cssText = `--x:${(Math.random() * 110 - 25).toFixed(1)}vw;--d:${(Math.random() * 1.8).toFixed(2)}s;--r0:${(Math.random() * 40 - 20) | 0}deg;--r:${(Math.random() * 300 - 150) | 0}deg;--s:${(120 + Math.random() * 110) | 0}px;--t:${(2.1 + Math.random() * 1.3).toFixed(2)}s`; box.appendChild(c); }
    honk(); setTimeout(() => box.remove(), 5600);
    found("konami");
  }

  /* 7 ─ Carte holographique : frotter vite une carte, ou secouer le téléphone */
  let RB = { el: null, dir: 0, x: 0, n: 0, t: 0 };
  addEventListener("pointermove", e => {
    const c = e.target.closest && e.target.closest("#app .card"); if (!c) return;
    if (RB.el !== c || Date.now() - RB.t > 450) RB = { el: c, dir: 0, x: e.clientX, n: 0, t: Date.now() };
    const dx = e.clientX - RB.x; if (Math.abs(dx) < 14) return;
    const d = Math.sign(dx); if (d !== RB.dir) { RB.n++; RB.dir = d; RB.t = Date.now(); } RB.x = e.clientX;
    if (RB.n >= 6) { RB.n = 0; holo(c); }
  }, { passive: true });
  let SH = [];
  addEventListener("devicemotion", e => {
    const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return;
    const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); if (m < 24) return;
    const n = Date.now(); SH = SH.filter(t => n - t < 900); SH.push(n);
    if (SH.length >= 3) { SH = []; const c = [...document.querySelectorAll("#app .card")].find(x => { const r = x.getBoundingClientRect(); return r.width > 120 && r.top < innerHeight && r.bottom > 0; }); if (c) holo(c); }
  });
  function holo(c) {
    if (c.classList.contains("egg-holo")) return;
    c.classList.add("egg-holo"); setTimeout(() => c.classList.remove("egg-holo"), 4200);
    found("holo");
  }
  function holoTry() { const c = $("#app .card"); if (c) { c.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => holo(c), 400); } else { go("album"); setTimeout(() => { const d = $("#app .card"); if (d) holo(d); else note(T("holo_hint")); }, 700); } }

  /* 8 ─ Couronne du podium */
  let CR = { el: null, n: 0, t: 0 };
  document.addEventListener("click", e => {
    const p = e.target.closest && e.target.closest(".rk-pd.p1, .hk-c.p1, .rk-t3:first-child"); if (!p) return;
    const n = Date.now(); if (CR.el !== p || n - CR.t > 700) CR = { el: p, n: 0 }; CR.n++; CR.t = n;
    if (CR.n >= 3) { CR.n = 0; crown(p); }
  }, true);
  function crown(p) {
    $$(".egg-crown").forEach(x => x.remove());
    const av = p.querySelector(".rk-av, .hk-cd, .rk-pd-av, img") || p;
    const host = av.parentElement || p; if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const k = mk("egg-crown", SVG.crown); host.appendChild(k);
    p.classList.remove("egg-jump"); void p.offsetWidth; p.classList.add("egg-jump");
    chime(); setTimeout(() => k.classList.add("off"), 4500); setTimeout(() => k.remove(), 5000);
    found("crown");
  }
  function crownTry() { if (tab() !== "home" && tab() !== "rank") go("home"); setTimeout(() => { const p = $(".hk-c.p1, .rk-pd.p1, .rk-t3"); if (p) { p.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => crown(p), 450); } }, 500); }

  /* 9 ─ Carte cachée derrière l'album (une seule fois) + 10 ─ radar */
  let PULL = 0, PT = 0, PIND = null, LY = scrollY, LT = performance.now(), RADAR = 0;
  const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 3;
  const pullBy = d => {
    if (tab() !== "album" || !atBottom() || $(".egg-back0") || store.get("acl_egg_card0", false)) return;
    PULL = Math.min(320, PULL + d); clearTimeout(PT); PT = setTimeout(() => { PULL = 0; if (PIND) { PIND.remove(); PIND = null; } }, 700);
    if (!PIND) { PIND = mk("egg-peek", `<i></i><span></span>`); PIND.querySelector("span").textContent = T("peek"); document.body.appendChild(PIND); }
    PIND.style.setProperty("--p", (PULL / 320).toFixed(3));
    if (PULL >= 320) { PULL = 0; PIND.remove(); PIND = null; page0(); }
  };
  addEventListener("wheel", e => { if (e.deltaY > 0) pullBy(e.deltaY * .5); }, { passive: true });
  let TY = null;
  addEventListener("touchstart", e => { TY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", e => { if (TY == null) return; const y = e.touches[0].clientY; if (y < TY) pullBy((TY - y) * .9); TY = y; }, { passive: true });
  addEventListener("scroll", () => {
    const n = performance.now(), dt = n - LT; if (dt < 16) return;
    const v = Math.abs(scrollY - LY) / dt; LY = scrollY; LT = n;
    if (tab() === "album" && v > 7 && n - RADAR > 15000) { RADAR = n; radar(Math.round(90 + v * 8)); }
  }, { passive: true });
  function page0(demo) {
    if (store.get("acl_egg_card0", false) && !demo) return;
    const s = mk("egg-back0", `<div class="egg-b0">
        <div class="egg-b0-print"><b>ACL d'Kollek'</b><span>${esc(T("back_print"))}</span><span class="egg-bar"></span><small>${esc(T("back_bin"))}</small></div>
        <div class="egg-c0"><span class="egg-tape a"></span><span class="egg-tape b"></span>
          <div class="egg-c0-card"><div class="egg-c0-f"><span class="egg-c0-no">N° 0</span>${van("stop")}<b>${esc(T("c0_name"))}</b><small>${esc(T("c0_sub"))}</small></div><div class="egg-c0-k"></div></div>
        </div>
        <p class="egg-b0-t">${esc(T("back"))}<br><small>${esc(T("back_tap"))}</small></p>
      </div>`);
    document.body.appendChild(s); noise(.12, .15);
    s.querySelector(".egg-c0").addEventListener("click", () => {
      if (s.classList.contains("got")) return;
      s.classList.add("got"); noise(.18, .2, 2500); setTimeout(() => noise(.18, .2, 2500), 160);
      setTimeout(() => { chime(); s.querySelector(".egg-b0-t").innerHTML = `<b>${esc(T("c0_got"))}</b><br><small>${esc(T("c0_txt"))}</small><button type="button">${esc(T("c0_keep"))}</button>`; }, 900);
    });
    s.addEventListener("click", e => { if (e.target.closest("button")) { store.set("acl_egg_card0", true); s.classList.add("out"); setTimeout(() => s.remove(), 350); } else if (e.target === s && !s.classList.contains("got")) { s.classList.add("out"); setTimeout(() => s.remove(), 350); } });
    found("page0");
  }
  function radar(kmh) {
    const best = store.get("acl_egg_radar", 0), rec = kmh > best; if (rec) store.set("acl_egg_radar", kmh);
    const f = mk("egg-flash"); document.body.appendChild(f); noise(.09, .4); setTimeout(() => f.remove(), 600);
    const tk = mk("egg-ticket", `<small>${esc(T("tk_h"))}</small><b>${esc(T("tk_b")(kmh))}</b><span>${esc(T("tk_where"))}</span><div class="egg-rec${rec ? " new" : ""}">${esc(rec ? T("tk_new")(best) : T("tk_best")(best))}</div><em>${esc(T("tk_fine"))}</em>`);
    tk.onclick = () => tk.remove(); document.body.appendChild(tk); setTimeout(() => tk.classList.add("out"), 4600); setTimeout(() => tk.remove(), 5100);
    found("radar");
  }

  /* 11 ─ Générique (appui long sur la version) */
  let LP = 0;
  document.addEventListener("pointerdown", e => { if (!e.target.closest || !e.target.closest(".ver")) return; LP = setTimeout(credits, 800); }, true);
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => document.addEventListener(ev, () => clearTimeout(LP), true));
  function credits() {
    if ($(".egg-credits")) return;
    let nc = 0; try { nc = Object.keys(APP().cards()).length; } catch (e) {}
    const c = mk("egg-credits", `<div class="egg-cr-roll">${T("cr")(nc).map(([a, b]) => `<p>${a ? `<small>${esc(a)}</small>` : ""}${b}</p>`).join("")}</div><span class="egg-cr-x">${esc(T("cr_close"))}</span>`);
    c.onclick = () => { c.classList.add("out"); setTimeout(() => c.remove(), 400); };
    document.body.appendChild(c); setTimeout(() => c.isConnected && c.click(), 26000);
    found("credits");
  }

  /* 12 ─ Économiseur d'écran : la dépanneuse rebondit (40 s sans rien toucher, appli visible) */
  let IDLE = 0;
  const poke = () => { clearTimeout(IDLE); IDLE = setTimeout(() => { if (!document.hidden && $("#view") && !$(".egg-dvd, .egg-credits, .egg-sheet, .egg-back0, .ob, .achx, .meet, #sheet:not([hidden]), .boot")) dvd(); }, 40000); };
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"].forEach(ev => addEventListener(ev, poke, { passive: true })); poke();
  function dvd() {
    if ($(".egg-dvd")) return;
    const d = mk("egg-dvd", `<div class="egg-dvd-lg">${van()}</div><span class="egg-dvd-c"></span><span class="egg-dvd-x"></span>`);
    d.querySelector(".egg-dvd-c").textContent = T("dvd_c")(0); d.querySelector(".egg-dvd-x").textContent = T("dvd_x");
    document.body.appendChild(d);
    const lg = d.querySelector(".egg-dvd-lg"), vn = lg.querySelector(".egg-van"), cc = d.querySelector(".egg-dvd-c");
    const W = lg.offsetWidth, H = lg.offsetHeight, v = 1.6;
    // trajet réglé pour qu'un coin arrive vraiment (au bout de 12 à 40 s)
    let A = innerWidth - W, B = innerHeight - H, k = 1, a = A, b = B;
    const gcd = (p, q) => q ? gcd(q, p % q) : p;
    for (let kk = 60; kk >= 4; kk--) { const aa = Math.floor(A / kk), bb = Math.floor(B / kk); if (aa < 2 || bb < 2 || gcd(aa, bb) !== 1) continue; let i = 1; while (i < 400 && (i * aa + 1) % bb) i++; const s = i * aa * kk / v / 60; if (s > 12 && s < 40) { k = kk; a = aa; b = bb; break; } }
    A = a * k; B = b * k;
    const ox = (innerWidth - W - A) / 2, oy = (innerHeight - H - B) / 2;
    let x = 0, y = k, vx = v, vy = v, corners = 0, raf;
    const step = () => {
      x += vx; y += vy; let bx = false, by = false;
      if (x <= 0) { x = 0; vx = v; bx = true; } if (x >= A) { x = A; vx = -v; bx = true; }
      if (y <= 0) { y = 0; vy = v; by = true; } if (y >= B) { y = B; vy = -v; by = true; }
      if (bx) vn.classList.toggle("rev", vx < 0); // en marche arrière quand elle repart vers la gauche
      if (bx || by) { lg.classList.remove("bump"); void lg.offsetWidth; lg.classList.add("bump"); }
      if (bx && by) { corners++; cc.textContent = T("dvd_c")(corners); burst(ox + x + W / 2, oy + y + H / 2); honk(); found("dvd"); }
      lg.style.transform = `translate(${ox + x}px, ${oy + y}px)`; raf = requestAnimationFrame(step);
    };
    step();
    const stop = () => { cancelAnimationFrame(raf); d.remove(); poke(); };
    setTimeout(() => d.addEventListener("pointerdown", stop), 300);
  }
  function burst(cx, cy) {
    const cols = ["#FCD900", "#fff", "#ff8a5c", "#7ED9A6", "#5cc8ff", "#ff6b8b"];
    for (let i = 0; i < 28; i++) { const p = mk("egg-cf"); const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 140; p.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px;background:${cols[i % cols.length]}`; document.body.appendChild(p); setTimeout(() => p.remove(), 1100); }
  }

  /* 13 ─ Paquet doré : tiré par le serveur (1 sur 500), le paquet se dore pendant son ouverture */
  const goldSkin = p => { if (!p || p.classList.contains("egg-gold")) return; p.classList.add("egg-gold"); p.insertAdjacentHTML("beforeend", `<span class="egg-foil"></span><span class="egg-shine"></span><span class="egg-gold-tag">${esc(T("gold_tag"))}</span>`); };
  function gold(p) { if (p) goldSkin(p); else note(T("gold_toast")); tone(1047, .2, "triangle", 0, .08); tone(1319, .3, "triangle", .12, .08); found("gold"); }
  let GOLD_FORCE = false; // démo : le prochain paquet est doré
  const demoGold = () => { const p = $("#vg-pack"); if (p && GOLD_FORCE) { GOLD_FORCE = false; goldSkin(p); p.addEventListener("click", () => { window.EGG_GOLD = true; found("gold"); }, { once: true, capture: true }); } };
  if (DEMO) new MutationObserver(demoGold).observe(document.getElementById("app"), { childList: true, subtree: true });
  function goldNext() { GOLD_FORCE = true; const p = $("#vg-pack"); if (p) { demoGold(); p.scrollIntoView({ block: "center", behavior: "smooth" }); } else go("packs"); note("Le prochain paquet est doré. Ouvre-le !"); }

  /* 14 ─ Oiseau de nuit (rencontre entre 23 h et 1 h) */
  function owl(at) {
    const d = new Date(), t = at || `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const o = mk("egg-owl", `<div class="egg-owl-in"><div class="egg-stars"></div>${SVG.owl}<small>${esc(T("owl_at")(DEMO && !at ? "23:47" : t))}</small><h2>${esc(T("owl_h"))}</h2><p>${esc(T("owl_p"))}</p><button type="button">${esc(T("owl_ok"))}</button></div>`);
    o.onclick = e => { if (e.target === o || e.target.closest("button")) { o.classList.add("out"); setTimeout(() => o.remove(), 350); } };
    document.body.appendChild(o); tone(392, .35, "sine", 0, .1); tone(330, .5, "sine", .45, .1);
    found("owl");
  }
  function meet() { const h = new Date().getHours(); if (h === 23 || h === 0) setTimeout(() => owl(), 3200); }

  /* 15 ─ Jours spéciaux */
  const md = new Date(), today = `${String(md.getMonth() + 1).padStart(2, "0")}-${String(md.getDate()).padStart(2, "0")}`;
  let DAY = (DEMO && store.get("egg_day", null)) || (today >= "12-15" && today <= "12-26" ? "noel" : today === "06-23" ? "fetenat" : today === "04-01" ? "avril" : md.getDay() === 5 && md.getDate() === 13 ? "v13" : null);
  const DAYS = { noel: "Noël", fetenat: "Fête nationale (23 juin)", avril: "1er avril", v13: "Vendredi 13" };
  function dateDecor(root) {
    if (!DAY) return;
    const stk = root.querySelector(".bt-stk");
    if (DAY === "noel") { if (stk && !stk.querySelector(".egg-hat")) stk.insertAdjacentHTML("beforeend", `<span class="egg-hat">${SVG.hat}</span>`); snow(root); }
    if (DAY === "fetenat") { root.classList.add("egg-lux"); fireworks(root); }
    if (DAY === "avril" && stk && !root.querySelector(".egg-fish")) stk.insertAdjacentHTML("afterend", `<span class="egg-fish">${SVG.fish}</span>`);
    if (DAY === "v13") root.classList.add("egg-v13");
  }
  function snow(root) { const s = mk("egg-snow"); for (let i = 0; i < 40; i++) { const f = mk("egg-fl"); f.style.cssText = `--x:${Math.random() * 100}%;--d:${(Math.random() * 4).toFixed(2)}s;--t:${(4 + Math.random() * 4).toFixed(2)}s;--s:${(3 + Math.random() * 5) | 0}px`; s.appendChild(f); } root.appendChild(s); }
  function fireworks(root) { const s = mk("egg-fw"); [["20%", "28%", "#ef3340"], ["72%", "22%", "#fff"], ["50%", "14%", "#00a2e1"], ["30%", "70%", "#00a2e1"], ["78%", "74%", "#ef3340"]].forEach(([x, y, c], i) => { const b = mk("egg-fwb"); b.style.cssText = `left:${x};top:${y};--c:${c};--d:${i * .45}s`; for (let j = 0; j < 12; j++) b.appendChild(mk("", "", "i")).style.setProperty("--a", j * 30 + "deg"); s.appendChild(b); }); root.appendChild(s); }
  const headDecor = () => {
    html.classList.toggle("egg-day-avril", DAY === "avril"); html.classList.toggle("egg-day-v13", DAY === "v13");
    const b = $(".brand"); if (b && DAY === "noel" && !b.querySelector(".egg-hat")) b.insertAdjacentHTML("beforeend", `<span class="egg-hat hd">${SVG.hat}</span>`);
    if (b && DAY !== "noel") b.querySelectorAll(".egg-hat").forEach(x => x.remove());
  };
  new MutationObserver(headDecor).observe(document.getElementById("app"), { childList: true, subtree: true });
  const boot0 = document.getElementById("boot"); if (boot0) dateDecor(boot0);
  if (DAY) setTimeout(() => { if (UIOK()) found("dates"); }, 3600);
  function UIOK() { return !!$("#view"); }
  function datesPick() {
    sheet(`<h2>Jours spéciaux</h2><p class="egg-muted">L'appli choisit toute seule selon la date du jour. Pour la démo, choisis un jour : l'écran de chargement se rejoue avec son déguisement.</p><div class="egg-days">${Object.entries(DAYS).map(([k, v]) => `<button type="button" data-day="${k}" class="${DAY === k ? "on" : ""}">${v}</button>`).join("")}<button type="button" data-day="">Aucun</button></div>`, s => s.addEventListener("click", e => { const b = e.target.closest("[data-day]"); if (!b) return; DAY = b.dataset.day || null; store.set("egg_day", DAY || ""); s.close(); headDecor(); if (DAY) { bootAgain(); found("dates"); } }));
  }

  /* ── Petite note ── */
  function note(t) { try { APP().toast(t); } catch (e) { typeNote(t); } }

  /* ── API pour app.js ── */
  window.EGG = { gold, meet, found };

  /* ── Carnet des secrets (démo seulement) ── */
  let PILL = null;
  function pill() {
    if (!DEMO) return;
    if (!PILL) { PILL = mk("egg-pill", "", "button"); PILL.type = "button"; PILL.onclick = carnet; document.body.appendChild(PILL); }
    PILL.innerHTML = `${SVG.key}<span>Secrets <b>${FOUND.length}/${N}</b></span>`;
    const s = $(".egg-sheet.carnet"); if (s && s.refresh) s.refresh();
  }
  function sheet(inner, setup, cls = "") {
    $$(".egg-sheet").forEach(x => x.remove());
    const s = mk("egg-sheet " + cls, `<div class="egg-sh"><button class="egg-sh-x" type="button" aria-label="Fermer">×</button><div class="egg-sh-b">${inner}</div></div>`);
    s.close = () => { s.classList.add("out"); setTimeout(() => s.remove(), 300); };
    s.addEventListener("click", e => { if (e.target === s || e.target.closest(".egg-sh-x")) s.close(); });
    document.body.appendChild(s); if (setup) setup(s); return s;
  }
  function carnet() {
    const body = () => `<h2>Carnet des secrets</h2><p class="egg-muted">Démo : ${N} surprises cachées dans l'appli. Trouve-les toi-même ou touche « Essayer ». Ce carnet n'existe que dans la démo.</p>
      <div class="egg-prog"><i style="width:${FOUND.length / N * 100}%"></i></div>
      ${["Mot caché", "Geste", "Attente", "Chance", "Horaire", "Calendrier"].map(g => `<h3>${g === "Mot caché" ? "Mots cachés" : g === "Geste" ? "Gestes" : g}</h3>${EGGS.map((e, i) => e.g !== g ? "" : `<div class="egg-row${FOUND.includes(e.id) ? " ok" : ""}"><span class="egg-n">${i + 1}</span><div><b>${esc(title(e.id))}</b><p>${e.how}</p><p class="egg-fx">${e.fx}</p></div><button type="button" data-try="${e.id}">${FOUND.includes(e.id) ? "Revoir" : "Essayer"}</button></div>`).join("")}`).join("")}
      <button type="button" class="egg-reset">Tout remettre à zéro</button>`;
    sheet(body(), s => {
      s.refresh = () => { s.querySelector(".egg-sh-b").innerHTML = body(); };
      s.addEventListener("click", e => {
        const b = e.target.closest("[data-try]");
        if (b) { const eg = EGGS.find(x => x.id === b.dataset.try); s.close(); setTimeout(() => eg.run(), 320); }
        if (e.target.closest(".egg-reset")) { FOUND = []; store.set("acl_eggs", []); store.set("egg_day", ""); store.set("acl_egg_card0", false); store.set("acl_egg_radar", 0); vintage(false); phares(false); pill(); }
      });
    }, "carnet");
  }
  setTimeout(pill, 3200);
})();
