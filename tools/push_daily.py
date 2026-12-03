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
# anniversaires d'ancienneté (date d'entrée « since » sur la carte) : annoncés dans la notification du matin
ANNIV = []
if not noon:
    for k, c in (db.reference("cards").get() or {}).items():
        sc = (c or {}).get("since") or ""
        if c.get("active") is not False and len(sc) == 10 and sc[5:] == str(today)[5:] and int(sc[:4]) < today.year:
            ANNIV.append((c.get("name") or "?", today.year - int(sc[:4])))
def anniv(lang):
    if not ANNIV: return None
    n, y = ANNIV[0]; more = len(ANNIV) - 1
    return {"fr": f"Aujourd'hui, {n} fête ses {y} an{'s' if y > 1 else ''} chez ACL" + (f" (et {more} autre{'s' if more > 1 else ''})" if more else "") + ". Ton paquet du matin t'attend !",
            "en": f"Today {n} celebrates {y} year{'s' if y > 1 else ''} at ACL" + (f" (and {more} more)" if more else "") + ". Your morning pack is waiting!",
            "de": f"Heute feiert {n} {y} Jahr{'e' if y > 1 else ''} bei ACL" + (f" (und {more} weitere)" if more else "") + ". Dein Morgenpäckchen wartet!"}.get(lang)
push = db.reference("push").get() or {}
acc = db.reference("accounts").get() or {}
sent = dead = 0
for uid, toks in push.items():
    keys = [k for k, v in (toks or {}).items() if isinstance(v, dict) and v.get("t")]
    if not keys or uid not in acc: continue
    title, body = TXT.get(acc[uid].get("lang"), TXT["fr"])
    body = anniv(acc[uid].get("lang") or "fr") or body
    msg = messaging.MulticastMessage(tokens=[toks[k]["t"] for k in keys], notification=messaging.Notification(title=title, body=body),
        webpush=messaging.WebpushConfig(notification=messaging.WebpushNotification(icon="https://acl-sticker-album.web.app/icon-192.png", tag="packs"),
                                        fcm_options=messaging.WebpushFCMOptions(link="https://acl-sticker-album.web.app/?go=packs")))
    res = messaging.send_each_for_multicast(msg)
    for k, r in zip(keys, res.responses):
        if r.success: sent += 1
        elif isinstance(r.exception, (messaging.UnregisteredError,)) or "not-registered" in str(r.exception).lower():
            db.reference(f"push/{uid}/{k}").delete(); dead += 1
print(f"notifications envoyées : {sent} · jetons périmés supprimés : {dead}")
