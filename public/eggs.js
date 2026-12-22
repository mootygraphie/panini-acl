/* ACL d'Kollek' : secrets cachés (easter eggs). Module à part, sans dépendance à app.js. */
(() => {
  "use strict";
  const L = (() => { try { const l = localStorage.getItem("acl_lang"); if (["fr", "en", "de"].includes(l)) return l; } catch (e) {} const n = (navigator.language || "fr").slice(0, 2); return ["en", "de"].includes(n) ? n : "fr"; })();
  const T = {
    fr: { found: "Secret trouvé", ph: "Appel de phares", off: "Éteindre les phares" },
    en: { found: "Secret found", ph: "Headlight flash", off: "Lights off" },
    de: { found: "Geheimnis entdeckt", ph: "Lichthupe", off: "Licht aus" }
  }[L];
  const mk = (cls, inner = "", tag = "div") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = inner; return e; };
  const KEY = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12.5 12H22M18 12v4M21 12v3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

  /* secrets trouvés (gardés sur l'appareil, pour un futur compteur dans les hauts faits) */
  function found(id, label) {
    let F = []; try { F = JSON.parse(localStorage.getItem("acl_eggs") || "[]"); } catch (e) {}
    const first = !F.includes(id); if (first) { F.push(id); try { localStorage.setItem("acl_eggs", JSON.stringify(F)); } catch (e) {} }
    if (!first) return;
    const b = mk("egg-toast", `<span class="egg-tk">${KEY}</span><span><small>${T.found}</small><b></b></span>`); b.querySelector("b").textContent = label;
    document.body.appendChild(b); setTimeout(() => b.classList.add("out"), 2600); setTimeout(() => b.remove(), 3100);
  }

  /* mots cachés : tapés au clavier, ou écrits seuls dans un champ de texte (le champ ne contient que le mot : rien n'est perdu en le vidant) */
  const WORDS = { phares: () => phares(!PH), headlights: () => phares(!PH), scheinwerfer: () => phares(!PH) };
  let BUF = "";
  addEventListener("keydown", e => {
    if (e.key === "Escape") { phares(false); return; }
    if (!e.key || e.key.length !== 1 || (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]"))) return;
    BUF = (BUF + e.key.toLowerCase()).slice(-14);
    for (const w in WORDS) if (BUF.endsWith(w)) { BUF = ""; WORDS[w](); return; }
  });
  document.addEventListener("input", e => {
    const el = e.target; if (!el.matches || !el.matches("input[type=search],input:not([type]),input[type=text]")) return;
    const v = el.value.trim().toLowerCase(); if (!WORDS[v]) return;
    setTimeout(() => { const f = (el.id && document.getElementById(el.id)) || el; if (f.value.trim().toLowerCase() !== v) return; f.value = ""; f.dispatchEvent(new Event("input", { bubbles: true })); f.blur(); WORDS[v](); }, 300);
  }, true);

  /* Appel de phares : l'écran s'éteint, deux faisceaux suivent le doigt ; double appui = appel de phares */
  let PH = null, last = 0;
  const mv = (x, y) => { if (!PH) return; PH.style.setProperty("--x", x + "px"); PH.style.setProperty("--y", y + "px"); };
  const pm = e => { const p = e.touches ? e.touches[0] : e; if (p) mv(p.clientX, p.clientY); };
  const dbl = e => { if (!PH) return; pm(e); const n = Date.now(); if (n - last < 320) { PH.classList.remove("flash"); void PH.offsetWidth; PH.classList.add("flash"); } last = n; };
  function phares(on) {
    if (!on) { if (!PH) return; PH.remove(); PH = null; removeEventListener("pointermove", pm); removeEventListener("touchmove", pm); removeEventListener("pointerdown", dbl, true); return; }
    if (PH) return;
    PH = mk("egg-ph", `<button class="egg-ph-off" type="button"></button>`);
    const b = PH.querySelector("button"); b.textContent = T.off; b.onclick = () => phares(false);
    document.body.appendChild(PH); mv(innerWidth / 2, innerHeight * .45);
    addEventListener("pointermove", pm, { passive: true }); addEventListener("touchmove", pm, { passive: true }); addEventListener("pointerdown", dbl, true);
    found("phares", T.ph);
  }
})();
