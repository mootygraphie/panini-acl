"""L'heure dorée : une heure surprise par semaine, un jour ouvré entre 9 h et 16 h (heure du Luxembourg).
Lancé toutes les 10 minutes en journée : choisit le moment de la semaine (secret, golden/plan), l'ouvre (golden/live) et prévient tout le monde."""
import random, time
from fcm import stop, db, NOW, DAY, WK, CFG, in_season, send
if not in_season(): stop("hors saison")
if not CFG.get("weekends") and NOW.weekday() >= 5: stop("week-end")
mins = NOW.hour * 60 + NOW.minute
import sys
if "replan" in sys.argv[1:] and not (db.reference("golden/live").get() or {}).get("wk") == WK: db.reference(f"golden/plan/{WK}").delete()  # nouveau tirage (si l'heure de la semaine n'est pas encore passée)
plan = db.reference(f"golden/plan/{WK}").get()
if not plan:
    monday = DAY - (DAY + 3) % 7
    days = [d for d in range(DAY, monday + 5) if d > DAY or mins < 15 * 60]
    if not days: stop("plus de créneau cette semaine")
    d = random.choice(days)
    m = random.randrange(max(9 * 60, mins + 20) if d == DAY else 9 * 60, 16 * 60 + 1, 10)
    plan = {"d": d, "m": m}
    db.reference(f"golden/plan/{WK}").set(plan)
    print("heure dorée prévue (moment gardé secret)")
live = db.reference("golden/live").get() or {}
if live.get("wk") == WK: stop("déjà ouverte cette semaine")
if DAY < plan["d"] or (DAY == plan["d"] and mins < plan["m"]): stop("pas encore")
if mins > 17 * 60 + 30: stop("trop tard aujourd'hui")
t = int(time.time() * 1000)
db.reference("golden/live").set({"wk": WK, "from": t, "to": t + 3600 * 1000})
TXT = {"fr": ("L'heure dorée a commencé !", "Un paquet offert pour tous ceux qui passent dans l'heure."),
       "en": ("Golden hour has started!", "A free pack for everyone who drops by within the hour."),
       "de": ("Die goldene Stunde hat begonnen!", "Ein Gratis-Päckchen für alle, die in der nächsten Stunde vorbeischauen.")}
acc = db.reference("accounts").get() or {}
n = sum(send(u, toks, *TXT.get((acc.get(u) or {}).get("lang"), TXT["fr"]), go="home", tag="golden") for u, toks in (db.reference("push").get() or {}).items() if u in acc)
print("heure dorée ouverte · notifications :", n)
