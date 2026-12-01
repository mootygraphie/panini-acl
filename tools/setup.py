"""Initialisation : premier super admin (email dans le secret ADMIN_EMAIL) et données de démo.
Ne remplace jamais une donnée existante. N'affiche aucune adresse email (logs publics)."""
import json, os, sys, secrets, time, datetime, base64, requests
import firebase_admin
from firebase_admin import credentials, auth, db

API_KEY = "AIzaSyAXsNxsRb8BWbEJ52exEPXke3vD_gqWvV4"  # clé web publique (identique à public/app.js)
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])),
                              {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
mode = sys.argv[1] if len(sys.argv) > 1 else "all"
now = int(time.time() * 1000)

if mode in ("admin", "all"):
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    if not email:
        sys.exit("secret ADMIN_EMAIL manquant")
    try:
        u, created = auth.get_user_by_email(email), False
    except auth.UserNotFoundError:
        u, created = auth.create_user(email=email, password=secrets.token_urlsafe(18), display_name="Admin"), True
    ref = db.reference(f"accounts/{u.uid}")
    cur = ref.get() or {}
    ref.update({"email": email, "role": "super", "pseudo": cur.get("pseudo") or "Admin",
                "lang": cur.get("lang") or "fr", "created": cur.get("created") or now})
    db.reference(f"players/{u.uid}/p").set(cur.get("pseudo") or "Admin")
    if created:
        r = requests.post(f"https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key={API_KEY}",
                          json={"requestType": "PASSWORD_RESET", "email": email}, timeout=20)
        print("email de choix du mot de passe :", "envoyé" if r.ok else f"échec {r.status_code}")
    print("super admin :", "créé" if created else "déjà existant, rôle confirmé")

if mode in ("seed", "all"):
    data = json.load(open(os.path.join(os.path.dirname(__file__), "seed.json"), encoding="utf-8"))
    if not db.reference("config/game").get():
        cfg = data["config"]
        cfg["start"] = datetime.date.today().isoformat()
        db.reference("config/game").set(cfg)
        print("réglages : créés")
    n = 0
    for root in ("sections", "cards", "quiz", "quizKey"):
        for k, v in data[root].items():
            ref = db.reference(f"{root}/{k}")
            if ref.get() is None:
                ref.set(v); n += 1
    print("données de démo ajoutées :", n)

if mode in ("logo", "all"):
    png = base64.b64encode(open(os.path.join(os.path.dirname(__file__), "logo-card.png"), "rb").read()).decode()
    db.reference("cardPhotos/logo-nouveau").set("data:image/png;base64," + png)
    db.reference("cards/logo-nouveau/ph").set(True)
    print("logo posé sur la carte « Nouveau logo »")
