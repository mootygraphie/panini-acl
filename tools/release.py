"""Grosse mise à jour : publie le numéro de version dans config/release (fenêtre « Nouvelle version » + 1 paquet offert).
Usage : release.py V4.0  (doit correspondre à VERSION dans public/app.js, déjà déployée)  ·  release.py off  (retire le message)"""
import re, sys
from fcm import db
v = (sys.argv[1] if len(sys.argv) > 1 else "").strip()
if v.lower() == "off":
    db.reference("config/release").delete(); print("message de mise à jour retiré"); sys.exit(0)
if not re.fullmatch(r"V\d+\.\d+", v): print("version invalide (ex. V4.0)"); sys.exit(1)
live = re.search(r'const VERSION = "(V\d+\.\d+)', open("public/app.js", encoding="utf-8").read())
if not live or live.group(1) != v: print(f"la version du code ({live.group(1) if live else '?'}) ne correspond pas à {v}"); sys.exit(1)
import time
db.reference("config/release").set({"v": v, "at": int(time.time() * 1000)})
print("version publiée :", v)
