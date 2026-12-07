"""Importe le paquet privé de la démo (photos + cartes) puis remet la partie à zéro.
Le paquet vient d'une release brouillon (non publique) supprimée juste après."""
import base64, json, os, sys, zipfile, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
z = zipfile.ZipFile(sys.argv[1]); d = json.loads(z.read("data.json"))
upd = {}
for k in d.get("delete", {}).get("cards", []):
    for root in ("cards", "cardPhotos", "quiz", "quizKey"): upd[f"{root}/{k}"] = None
for k in d.get("delete", {}).get("sections", []): upd[f"sections/{k}"] = None
for root in ("sections", "cards", "quiz", "quizKey"):
    for k, v in d.get(root, {}).items(): upd[f"{root}/{k}"] = v
for path, v in d.get("patch", {}).items(): upd[path] = v  # modifications partielles
for n in z.namelist():
    if n.startswith("photos/") and not n.endswith("/"):
        k, ext = os.path.splitext(os.path.basename(n))
        mime = "image/png" if ext == ".png" else "image/jpeg"
        upd[f"cardPhotos/{k}"] = f"data:{mime};base64," + base64.b64encode(z.read(n)).decode()
db.reference().update(upd)
# lieux : crée seulement les cartes absentes (les cartes déjà modifiées dans l'appli ne sont jamais écrasées)
pl = d.get("places")
if pl:
    secs = db.reference("sections").get() or {}
    sid = next((k for k, v in secs.items() if isinstance(v, dict) and v.get("fam") == "l"), None)
    if not sid:
        sid = "lieux"; sec = dict(pl["section"]); sec["ord"] = max([v.get("ord") or 0 for v in secs.values() if isinstance(v, dict)] + [0]) + 1
        db.reference(f"sections/{sid}").set(sec); print("section créée :", sid)
    made = 0
    for k, v in pl["cards"].items():
        if db.reference(f"cards/{k}/name").get() is not None: continue
        v = dict(v); v["sec"] = sid
        ph = f"placephotos/{k}.jpg"
        if ph in z.namelist():
            db.reference(f"cardPhotos/{k}").set("data:image/jpeg;base64," + base64.b64encode(z.read(ph)).decode()); v["ph"] = True
        db.reference(f"cards/{k}").set(v); made += 1
    print("lieux créés :", made, "· section :", sid)
print("cartes importées :", len(d.get("cards", {})), "· quiz :", len(d.get("quiz", {})), "· modifs :", len(d.get("patch", {})))
# carte du super admin (secret ADMIN_EMAIL) : relie le compte et offre la carte
link = d.get("link_admin")
if link:
    from firebase_admin import auth
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    uid = auth.get_user_by_email(email).uid
    db.reference(f"accounts/{uid}/card").set(link)
    db.reference(f"col/{uid}/c/{link}").transaction(lambda n: max(1, n or 0))
    print("carte reliée au compte admin")
if d.get("reset"):
    import subprocess; subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "reset_game.py")], check=True)
