"""Remet la partie à zéro : collections, paquets, quiz, hauts faits, échanges, stats.
Garde les comptes, les cartes, les sections, les quiz et les réglages. Chacun récupère sa propre carte."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
acc = db.reference("accounts").get() or {}
upd = {"col": None, "qs": None, "ach": None, "trades": None, "tradePairs": None, "tradePartners": None,
       "players": {u: {"p": a.get("pseudo") or "?"} for u, a in acc.items()}}
db.reference().update(upd)
for u, a in acc.items():
    db.reference(f"accounts/{u}/giftSeen").delete()
    if a.get("card"): db.reference(f"col/{u}/c/{a['card']}").set(1)
print(f"partie remise à zéro pour {len(acc)} compte(s)")
