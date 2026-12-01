/* Personnages de l'ACL Sticker Album : dessinés pour le jeu, dans l'esprit des illustrations ACL
   (trait noir arrondi, cheveux bouclés, joue jaune). SVG animés par CSS (classes m-*). */
const MASCOT_HEAD = (x, y, flip) => `<g transform="translate(${x} ${y})${flip ? " scale(-1 1)" : ""}">
  <path class="m-hair" d="M-24 -6c-11-3-12-17-2-21-1-12 13-18 21-10 7-9 22-6 23 5 11-1 16 12 8 19 7 7 1 18-8 17"/>
  <path class="m-hair" d="M-14 -24c-4-6 4-10 7-5M6 -27c2-6 10-4 9 2M18 -10c6-2 9 6 3 8M-20 -12c-6 0-6 8 0 8"/>
  <path class="m-skin" d="M-22 -4c-3 15 0 30 15 33 12 2 20-6 22-18l1-14"/>
  <path d="M-22 6l-6 7 6 2"/>
  <circle class="m-cheek" cx="2" cy="12" r="6"/>
  <path class="m-eye" d="M-15 2.5q3-3 6 0"/>
  <path d="M-12 20q5 4 11 0"/>
</g>`;
window.MASCOTS = {
  /* le collectionneur : fait coucou et montre sa carte */
  wave: `<svg viewBox="0 0 170 200" class="m-svg">
    <path class="m-body" d="M52 112c-14 6-22 30-22 86h112c0-56-8-80-22-86-10 6-24 9-34 9s-24-3-34-9z"/>
    <path d="M76 90v24M98 88v26"/>
    ${MASCOT_HEAD(86, 62)}
    <g class="m-arm-wave"><path class="m-body" d="M114 118c8-14 14-30 18-48l14 4c-3 20-10 38-20 52z"/><ellipse class="m-skin" cx="140" cy="62" rx="9" ry="11" transform="rotate(14 140 62)"/><path d="M134 54l-3-7M140 51l-1-8M146 53l2-7"/></g>
    <g class="m-card-hold"><ellipse class="m-skin" cx="62" cy="176" rx="10" ry="8"/><rect class="m-card" x="40" y="132" width="34" height="46" rx="4" transform="rotate(-10 57 155)"/><rect x="45" y="138" width="24" height="22" rx="2" transform="rotate(-10 57 155)" class="m-card-ph"/></g>
  </svg>`,
  /* le détective du quiz : cherche le mensonge à la loupe */
  detective: `<svg viewBox="0 0 170 200" class="m-svg">
    <path class="m-body" d="M54 114c-14 6-22 30-22 84h110c0-54-8-78-22-84-10 6-23 9-33 9s-23-3-33-9z"/>
    <path d="M75 92v24M97 90v26"/>
    ${MASCOT_HEAD(85, 64)}
    <g class="m-loupe"><circle class="m-glass" cx="58" cy="66" r="15"/><path d="M47 77l-14 16"/><ellipse class="m-skin" cx="34" cy="96" rx="8" ry="9"/><path class="m-shine" d="M50 60q4-6 10-6"/></g>
    <g class="m-q"><path d="M128 36a8 8 0 1 1 11 7c-2 1-3 3-3 5v2M136 58h.01"/></g>
  </svg>`,
  /* l'échangeur : passe une carte d'une main à l'autre */
  swap: `<svg viewBox="0 0 170 200" class="m-svg">
    <path class="m-body" d="M52 114c-14 6-22 30-22 84h110c0-54-8-78-22-84-10 6-23 9-33 9s-23-3-33-9z"/>
    <path d="M74 92v24M96 90v26"/>
    ${MASCOT_HEAD(84, 64)}
    <ellipse class="m-skin" cx="44" cy="166" rx="9" ry="7"/><ellipse class="m-skin" cx="124" cy="166" rx="9" ry="7"/>
    <g class="m-fly"><rect class="m-card" x="-13" y="-18" width="26" height="36" rx="3"/><rect class="m-card-ph" x="-9" y="-14" width="18" height="17" rx="2"/></g>
    <path class="m-arc" d="M48 140q36-40 72 0"/>
  </svg>`,
  /* le patient : son paquet sous le bras, il attend les prochains */
  wait: `<svg viewBox="0 0 170 200" class="m-svg">
    <path class="m-body" d="M54 114c-14 6-22 30-22 84h110c0-54-8-78-22-84-10 6-23 9-33 9s-23-3-33-9z"/>
    <path d="M73 90v26M95 92v24"/>
    ${MASCOT_HEAD(85, 64, true)}
    <g><rect class="m-pack" x="96" y="134" width="40" height="54" rx="5"/><path class="m-pack-band" d="M96 156l40-10v14l-40 10z"/><ellipse class="m-skin" cx="102" cy="176" rx="9" ry="7"/></g>
    <g class="m-clock" transform="translate(40 52)"><circle class="m-face" r="16"/><path class="m-hand-m" d="M0 0v-10"/><path class="m-hand-h" d="M0 0h7"/></g>
    <g class="m-z"><path d="M132 40h10l-10 12h10"/><path d="M146 22h7l-7 9h7"/></g>
  </svg>`,
};
