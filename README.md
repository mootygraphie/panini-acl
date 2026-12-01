# ACL Sticker Album

Jeu de vignettes de l'ACL : paquets, album, quiz « 2 vérités, 1 mensonge », échanges, classements, hauts faits.
Moteur des cartes et des échanges repris de Happy Monday (copie indépendante).

- `public/` : l'appli (Firebase Hosting) — `app.js`, `i18n.js` (FR/EN/DE), `app.css`, `cards.css`
- `functions/` : fonctions serveur (tirage des paquets, quiz, échanges, comptes)
- `database.rules.json` : règles de sécurité de la base
- `tools/seed.json` : données de démo (fictives)
- Déploiement automatique à chaque push sur `main` (`.github/workflows/deploy.yml`, secret `FIREBASE_SA`)
- Initialisation : Actions → « Initialisation (admin + données de démo) »
