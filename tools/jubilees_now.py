"""Repasse manuelle des jubilés : même règle que le job quotidien (functions/index.js, jubilees),
sans notification. N'affiche que des totaux (les journaux du dépôt sont publics)."""
import json, os, datetime, zoneinfo, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
cards = db.reference("cards").get() or {}
accs = db.reference("accounts").get() or {}
J = [(k, int(c["jub"])) for k, c in cards.items() if isinstance(c, dict) and int(c.get("jub") or 0) > 0 and c.get("active") is not False and c.get("r")]
today = datetime.datetime.now(zoneinfo.ZoneInfo("Europe/Luxembourg")).strftime("%Y-%m-%d")
nocard = nosince = given = people = 0
for u, a in accs.items():
    c = isinstance(a, dict) and a.get("card") and cards.get(a["card"])
    if not c: nocard += 1; continue
    since = c.get("since") or ""
    if len(since) != 10 or since > today: nosince += 1; continue
    yrs = int(today[:4]) - int(since[:4]) - (1 if today[5:] < since[5:] else 0)
    mine = db.reference(f"col/{u}/c").get() or {}
    due = [k for k, n in J if n <= yrs and not (mine.get(k) or 0) > 0]
    for k in due: db.reference(f"col/{u}/c/{k}").transaction(lambda x: (x or 0) + 1)
    if due: people += 1; given += len(due)
print(f"paliers actifs : {len(J)} · comptes sans carte reliée : {nocard} · cartes sans date « Chez ACL depuis » : {nosince}")
print(f"jubilés donnés : {given} à {people} personne(s)")
