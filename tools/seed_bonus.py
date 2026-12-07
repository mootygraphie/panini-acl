"""Crée la section « Bonus » (hors complétion) et les 40 cartes Jubilé (1 à 40 ans chez ACL).
Ne crée que ce qui manque : rien de ce qui a déjà été modifié dans l'appli n'est écrasé.
Rareté : 1-4 ans Plaque neuve, 5-9 Rodage, 10-19 Classic, 20-29 Oldtimer, 30-40 Mythic."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
tri = lambda fr, en=None, de=None: {"fr": fr, "en": en or fr, "de": de or fr}
secs = db.reference("sections").get() or {}
if "bonus" not in secs:
    ordn = max([v.get("ord") or 0 for v in secs.values() if isinstance(v, dict)] + [0]) + 1
    db.reference("sections/bonus").set({"fam": "x", "ord": ordn, "ic": "", "col": "#FCD900", "cnt": False,
        "name": tri("Bonus"), "sub": tri("Jubilés et événements", "Jubilees and events", "Jubiläen und Events")})
    print("section Bonus créée")
rar = lambda n: "C" if n < 5 else "R" if n < 10 else "E" if n < 20 else "L" if n < 30 else "M"
made = 0
for n in range(1, 41):
    k = f"jub-{n:02d}"
    if db.reference(f"cards/{k}/name").get() is not None: continue
    db.reference(f"cards/{k}").set({"sec": "bonus", "fam": "x", "jub": n, "name": f"{n} an{'s' if n > 1 else ''} chez ACL",
        "role": tri("Carte Jubilé : elle arrive toute seule le jour de ton anniversaire chez ACL.", "Jubilee card: it arrives by itself on your ACL anniversary.", "Jubiläumskarte: Sie kommt von selbst an deinem ACL-Jahrestag."),
        "r": rar(n), "rf": True, "active": True, "ord": n, "ph": False, "facts": []})
    made += 1
print("jubilés créés :", made)
