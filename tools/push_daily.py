"""Notification push du matin : « tes paquets du jour sont arrivés » (jours ouvrés, pendant la saison)."""
import json, os, datetime, firebase_admin
from zoneinfo import ZoneInfo
from firebase_admin import credentials, db, messaging
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
now = datetime.datetime.now(ZoneInfo("Europe/Luxembourg")); today = now.date(); noon = now.hour >= 12
cfg = db.reference("config/game").get() or {}
if not cfg.get("weekends") and today.weekday() >= 5: raise SystemExit("week-end : rien à envoyer")
if cfg.get("start") and str(today) < cfg["start"]: raise SystemExit("saison pas commencée")
if cfg.get("end") and str(today) > cfg["end"]: raise SystemExit("saison terminée")
n = cfg.get("packsPerDay", 2)
# les paquets sont étalés : un à minuit, un à midi (avec 2 par jour) ; rappel le matin et juste après midi
TXT = {"fr": ("Ton paquet de midi est arrivé" if noon else "Ton paquet du matin est arrivé", "Un nouveau paquet t'attend. Qui vas-tu trouver ?"),
       "en": ("Your noon pack is here" if noon else "Your morning pack is here", "A new pack is waiting for you. Who will you find?"),
       "de": ("Dein Mittagspäckchen ist da" if noon else "Dein Morgenpäckchen ist da", "Ein neues Päckchen wartet auf dich. Wen findest du heute?")}
if noon and n < 2: raise SystemExit("un seul paquet par jour : pas de rappel à midi")
push = db.reference("push").get() or {}
acc = db.reference("accounts").get() or {}
sent = dead = 0
for uid, toks in push.items():
    keys = [k for k, v in (toks or {}).items() if isinstance(v, dict) and v.get("t")]
    if not keys or uid not in acc: continue
    title, body = TXT.get(acc[uid].get("lang"), TXT["fr"])
    msg = messaging.MulticastMessage(tokens=[toks[k]["t"] for k in keys], notification=messaging.Notification(title=title, body=body),
        webpush=messaging.WebpushConfig(notification=messaging.WebpushNotification(icon="https://acl-sticker-album.web.app/icon-192.png", tag="packs"),
                                        fcm_options=messaging.WebpushFCMOptions(link="https://acl-sticker-album.web.app/?go=packs")))
    res = messaging.send_each_for_multicast(msg)
    for k, r in zip(keys, res.responses):
        if r.success: sent += 1
        elif isinstance(r.exception, (messaging.UnregisteredError,)) or "not-registered" in str(r.exception).lower():
            db.reference(f"push/{uid}/{k}").delete(); dead += 1
print(f"notifications envoyées : {sent} · jetons périmés supprimés : {dead}")
