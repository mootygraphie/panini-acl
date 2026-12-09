"""Passage des photos de collègues en « masquée par défaut » (cards/{k}/phOn).
Les personnes déjà connectées gardent ce qu'elles avaient choisi ; les cartes jamais reliées
ou jamais connectées passent masquées. N'affiche que des totaux (journaux publics)."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
cards = db.reference("cards").get() or {}
accs = db.reference("accounts").get() or {}
secs = db.reference("sections").get() or {}
seen = {a["card"] for a in accs.values() if isinstance(a, dict) and a.get("card") and a.get("lastSeen")}
kept = hidden = fixed = 0
for k, c in cards.items():
    if not isinstance(c, dict): continue
    fam = c.get("fam") or (secs.get(c.get("sec") or "") or {}).get("fam") or "e"
    if fam != "e":
        if not c.get("fam"): db.reference(f"cards/{k}/fam").set(fam); fixed += 1  # la règle de lecture s'appuie sur fam
        continue
    if not c.get("ph"): continue
    if k in seen and c.get("phOff") is not True: db.reference(f"cards/{k}").update({"phOn": True, "phOff": None}); kept += 1
    else: db.reference(f"cards/{k}").update({"phOn": None, "phOff": None}); hidden += 1
print(f"photos de collègues gardées visibles (déjà connectés) : {kept} · masquées : {hidden} · cartes non-collègue complétées (fam) : {fixed}")
