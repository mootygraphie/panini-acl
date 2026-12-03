"""Remet la partie à zéro : collections, paquets, quiz, hauts faits, échanges, stats.
Garde les comptes, les cartes, les sections, les quiz et les réglages. Chacun récupère sa propre carte.
Si EMAIL est fourni, seul ce compte est remis à zéro."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
acc = db.reference("accounts").get() or {}
email = (os.environ.get("EMAIL") or "").strip().lower()

def restore(u, a):
    db.reference(f"accounts/{u}/giftSeen").delete()
    if a.get("card"): db.reference(f"col/{u}/c/{a['card']}").set(1)

if not email:
    upd = {"col": None, "qs": None, "ach": None, "trades": None, "tradePairs": None, "tradePartners": None,
           "players": {u: {"p": a.get("pseudo") or "?"} for u, a in acc.items()}}
    db.reference().update(upd)
    for u, a in acc.items(): restore(u, a)
    print(f"partie remise à zéro pour {len(acc)} compte(s)")
else:
    hits = [(u, a) for u, a in acc.items() if (a.get("card") == email[5:] if email.startswith("card:") else (a.get("email") or "").lower() == email)]
    if not hits: raise SystemExit("aucun compte trouvé")
    u, a = hits[0]
    upd = {f"col/{u}": None, f"qs/{u}": None, f"ach/{u}": None, f"tradePartners/{u}": None,
           f"players/{u}": {"p": a.get("pseudo") or "?"}}
    for tid, t in (db.reference("trades").get() or {}).items():
        if isinstance(t, dict) and u in (t.get("from"), t.get("to")): upd[f"trades/{tid}"] = None
    for o, parts in (db.reference("tradePartners").get() or {}).items():
        if isinstance(parts, dict) and u in parts: upd[f"tradePartners/{o}/{u}"] = None
    for wk, pairs in (db.reference("tradePairs").get() or {}).items():
        for p in (pairs or {}):
            if u in p: upd[f"tradePairs/{wk}/{p}"] = None
    c = a.get("card")
    if c and (os.environ.get("FICHE") or "").strip().lower() in ("1", "oui", "yes", "true"):
        # repartir de la première connexion : quiz et infos du verso effacés (copie de secours dans backup/fiche, illisible pour l'appli)
        import time
        bk = {"quiz": db.reference(f"quiz/{c}").get(), "quizKey": db.reference(f"quizKey/{c}").get(), "facts": db.reference(f"cards/{c}/facts").get()}
        upd[f"backup/fiche/{c}/{int(time.time())}"] = bk
        upd[f"quiz/{c}"] = None; upd[f"quizKey/{c}"] = None; upd[f"cards/{c}/facts"] = None; upd[f"cards/{c}/factsAt"] = None
        for o, q in (db.reference("qs").get() or {}).items():
            if isinstance(q, dict) and c in q: upd[f"qs/{o}/{c}"] = None
        print("fiche effacée (copie de secours gardée)")
    db.reference().update(upd)
    restore(u, a)
    print(f"compte remis à zéro (carte {c or 'aucune'})")
