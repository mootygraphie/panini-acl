"""Version démo : offre toutes les cartes lieu à tous les joueurs (col/{uid}/c/{k} = 1 si absente).
N'affiche que des totaux (journaux publics)."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
cards = db.reference("cards").get() or {}
accs = db.reference("accounts").get() or {}
L = [k for k, c in cards.items() if isinstance(c, dict) and c.get("fam") == "l" and c.get("active") is not False and c.get("r")]
given = people = 0
for u in accs:
    mine = db.reference(f"col/{u}/c").get() or {}
    miss = [k for k in L if not (mine.get(k) or 0) > 0]
    if miss: db.reference(f"col/{u}/c").update({k: 1 for k in miss}); given += len(miss); people += 1
print(f"cartes lieu : {len(L)} · offertes : {given} à {people} compte(s) sur {len(accs)}")
