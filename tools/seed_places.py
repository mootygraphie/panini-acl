"""Crée les cartes « Nos lieux » (adresse, position GPS, rayon, rareté).
Ne crée que les cartes absentes : une carte déjà modifiée dans l'appli n'est jamais écrasée.
Les photos s'ajoutent ensuite dans l'admin de l'appli."""
import json, os, firebase_admin
from firebase_admin import credentials, db
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])), {"databaseURL": "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"})
tri = lambda fr, en=None, de=None: {"fr": fr, "en": en or fr, "de": de or fr}
KIND = {"hq": ("Siège", "Head office", "Hauptsitz"), "agency": ("Agence", "Branch", "Filiale"), "tech": ("Centre technique", "Technical centre", "Technikzentrum"), "track": ("Piste / circuit", "Track", "Strecke")}
BER = "54, route de Longwy, L-8080 Bertrange"
ING = "34, route d'Ettelbruck, L-9160 Ingeldorf"
MON = "152, rue de Limpach, L-3932 Mondercange"
GB = {"lat": 49.601628, "lng": 6.068588, "rad": 150}
L = [
    ("lieu-shop-bertrange", "Shop Bertrange", "agency", BER, "Le magasin et l'accueil des membres.", "C", GB, True),
    ("lieu-diagnostic-center", "Diagnostic Center", "tech", BER, "On y diagnostique les voitures des membres.", "C", GB, False),
    ("lieu-garage-sr", "Garage SR", "tech", BER, "L'atelier du service routier.", "C", GB, False),
    ("lieu-call-center", "Call Center", "hq", BER, "Le 26000 répond ici, jour et nuit.", "R", GB, False),
    ("lieu-facturation", "Facturation", "hq", BER, "Là où chaque facture trouve sa place.", "R", GB, False),
    ("lieu-karting", "Karting", "track", MON, "La piste de karting de Mondercange.", "R", {"lat": 49.547245, "lng": 5.974095, "rad": 50}, False),
    ("lieu-paddock", "Le Paddock", "=Restaurant", MON, "Le restaurant du karting de Mondercange.", "R", {"lat": 49.547054, "lng": 5.975126, "rad": 50}, True),
    ("lieu-acl-sport", "ACL Sport", "=Sport automobile", MON, "Le pôle sport automobile de l'ACL.", "E", {"lat": 49.546972, "lng": 5.976833, "rad": 50}, False),
    ("lieu-shop-ingeldorf", "Shop Ingeldorf", "agency", ING, "Le magasin ACL du nord du pays.", "E", {"lat": 49.8539, "lng": 6.130485, "rad": 50}, True),
]
cards = {}
for i, (k, n, kind, addr, desc, r, geo, ph) in enumerate(L):
    place = tri(kind[1:]) if kind.startswith("=") else tri(*KIND[kind])
    cards[k] = {"fam": "l", "name": n, "role": tri(desc), "yr": None, "ord": i + 1, "r": r, "rf": True, "active": True, "look": None, "ph": False,
                "facts": [{"k": "place", "a": place}, {"k": "city", "a": tri(addr)}], "geo": geo, "since": None, "qty": None, "ev": None}
data = {"places": {"section": {"fam": "l", "col": "#7ED9A6", "ic": "", "name": tri("Nos lieux", "Our places", "Unsere Orte"), "sub": tri("Là où l'ACL travaille", "Where ACL works", "Wo der ACL arbeitet")}, "cards": cards}}
pl = data["places"]
secs = db.reference("sections").get() or {}
sid = next((k for k, v in secs.items() if isinstance(v, dict) and v.get("fam") == "l"), None)
if not sid:
    sid = "lieux"; sec = dict(pl["section"]); sec["ord"] = max([v.get("ord") or 0 for v in secs.values() if isinstance(v, dict)] + [0]) + 1
    db.reference(f"sections/{sid}").set(sec); print("section créée :", sid)
made = 0
for k, v in pl["cards"].items():
    if db.reference(f"cards/{k}/name").get() is not None: print("déjà là :", k); continue
    v = dict(v); v["sec"] = sid
    db.reference(f"cards/{k}").set({x: y for x, y in v.items() if y is not None}); made += 1
print("lieux créés :", made, "· section :", sid)
