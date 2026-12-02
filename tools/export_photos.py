"""Exporte les photos des cartes (et les cartes) dans un zip privé, publié en release brouillon puis supprimé après téléchargement."""
import base64, json, os, sys, zipfile, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
ph = db.reference("cardPhotos").get() or {}
with zipfile.ZipFile(sys.argv[1], "w") as z:
    z.writestr("cards.json", json.dumps({"cards": db.reference("cards").get() or {}, "sections": db.reference("sections").get() or {}}, ensure_ascii=False))
    for k, v in ph.items():
        if isinstance(v, str) and v.startswith("data:"):
            head, b = v.split(",", 1)
            z.writestr(f"photos/{k}.{'png' if 'png' in head else 'jpg'}", base64.b64decode(b))
print("photos exportées :", len(ph))
