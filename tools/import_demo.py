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
