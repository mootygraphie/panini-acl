"""Crée la section « Bonus » (hors complétion) et les 5 cartes Jubilé (paliers de 1 à 40 ans chez ACL).
Ne crée que ce qui manque : rien de ce qui a déjà été modifié dans l'appli n'est écrasé.
Paliers : 1 an Plaque neuve, 5 ans Rodage, 10 ans Classic, 20 ans Oldtimer, 30 ans Mythic (jusqu'à 40)."""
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
# paliers : (années à partir desquelles on reçoit la carte, rareté, jusqu'à)
TIERS = [(1, "C", 4), (5, "R", 9), (10, "E", 19), (20, "L", 29), (30, "M", 40)]
made = 0
for n, r, to in TIERS:
    k = f"jub-{n:02d}"
    if db.reference(f"cards/{k}/name").get() is not None: continue
    db.reference(f"cards/{k}").set({"sec": "bonus", "fam": "x", "jub": n, "name": f"{n} an{'s' if n > 1 else ''} chez ACL",
        "role": tri(f"De {n} à {to} ans chez ACL." if n < 30 else "30 ans et plus chez ACL.", f"{n} to {to} years at ACL." if n < 30 else "30 years and more at ACL.", f"{n} bis {to} Jahre beim ACL." if n < 30 else "30 Jahre und mehr beim ACL."),
        "r": r, "rf": True, "active": True, "ord": n, "ph": False, "facts": []})
    made += 1
print("jubilés créés :", made)
