"""Test de bout en bout avec un compte jetable (supprimé à la fin)."""
import json, os, secrets, requests, firebase_admin
from firebase_admin import credentials, auth, db
KEY = "AIzaSyAXsNxsRb8BWbEJ52exEPXke3vD_gqWvV4"
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
email, pw = f"smoke-{secrets.token_hex(4)}@example.invalid", secrets.token_urlsafe(12)
u = auth.create_user(email=email, password=pw)
try:
    db.reference(f"accounts/{u.uid}").set({"email": email, "pseudo": "Test auto", "role": "player", "lang": "fr"})
    tok = requests.post(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={KEY}", json={"email": email, "password": pw, "returnSecureToken": True}).json()["idToken"]
    callf = lambda n, d={}: requests.post(f"https://europe-west1-panini-acl.cloudfunctions.net/{n}", json={"data": d}, headers={"Authorization": f"Bearer {tok}"}, timeout=60).json()
    r = callf("openPack"); print("openPack :", r.get("result") or r)
    cards = [c["id"] for c in r["result"]["cards"]]
    qk = set((db.reference("quizKey").get() or {}).keys()); q = next((c for c in cards if c in qk), None); print("carte avec quiz tirée :", q)
    if q: print("answerQuiz :", callf("answerQuiz", {"id": q, "a": 0}).get("result")); print("answerQuiz (2e fois) :", callf("answerQuiz", {"id": q, "a": 0}).get("error", {}).get("message"))
    print("admin refusé :", callf("adminSetPassword", {"uid": u.uid, "password": "xxxxxx"}).get("error", {}).get("message"))
    print("stats publiques :", db.reference(f"players/{u.uid}").get())
finally:
    auth.delete_user(u.uid)
    for p in ("accounts", "players", "col", "qs", "ach"): db.reference(f"{p}/{u.uid}").delete()
    print("compte de test supprimé")
