"""Outils communs aux Actions : connexion à la base, calendrier du jeu, envoi des notifications push."""
import json, os, datetime, firebase_admin
from zoneinfo import ZoneInfo
from firebase_admin import credentials, db, messaging
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
APP = "https://acl-sticker-album.web.app/"
NOW = datetime.datetime.now(ZoneInfo("Europe/Luxembourg"))
TODAY = NOW.date()
DAY = (TODAY - datetime.date(1970, 1, 1)).days      # même numérotation que l'appli (dayNum)
WK = (DAY + 3) // 7                                  # semaine du lundi au dimanche (weekKey)
CFG = db.reference("config/game").get() or {}

def stop(msg):
    """Fin normale (rien à faire) : message dans le journal, sans marquer l'Action en échec."""
    print(msg); raise SystemExit(0)

def in_season():
    if CFG.get("start") and str(TODAY) < CFG["start"]: return False
    if CFG.get("end") and str(TODAY) > CFG["end"]: return False
    return True

def loc(o, lang):
    return (o.get(lang) or o.get("fr") or o.get("en") or o.get("de") or "") if isinstance(o, dict) else (o or "")

def send(uid, toks, title, body, go="", tag="acl"):
    """Envoie une notification à tous les appareils d'un joueur ; supprime les jetons périmés. Renvoie le nombre d'envois réussis."""
    keys = [k for k, v in (toks or {}).items() if isinstance(v, dict) and v.get("t")]
    if not keys: return 0
    msg = messaging.MulticastMessage(tokens=[toks[k]["t"] for k in keys], notification=messaging.Notification(title=title, body=body),
        webpush=messaging.WebpushConfig(notification=messaging.WebpushNotification(icon=APP + "icon-192.png", badge=APP + "badge-96.png", tag=tag),
                                        fcm_options=messaging.WebpushFCMOptions(link=APP + (f"?go={go}" if go else ""))))
    res = messaging.send_each_for_multicast(msg); ok = 0
    for k, r in zip(keys, res.responses):
        if r.success: ok += 1
        elif isinstance(r.exception, messaging.UnregisteredError) or "not-registered" in str(r.exception).lower():
            db.reference(f"push/{uid}/{k}").delete()
    return ok
