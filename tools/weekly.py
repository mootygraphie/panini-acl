"""Rendez-vous de la semaine.
  cup   (vendredi) : Coupe des services — le service dont les membres ont collé le plus de nouvelles cartes en moyenne cette semaine gagne ; chaque membre reçoit 1 paquet.
  recap (lundi)    : Résumé de la semaine — cartes, quiz, échanges et paquets de chacun depuis lundi dernier, puis remise à zéro des compteurs.
  init             : remise à zéro des compteurs de la semaine, sans rien envoyer."""
import sys, time
from fcm import stop, db, DAY, WK, NOW, in_season, loc, send
mode = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] else ("cup" if NOW.weekday() == 4 else "recap" if NOW.weekday() == 0 else "")
if not mode: stop("rien à faire aujourd'hui")
players = db.reference("players").get() or {}
acc = db.reference("accounts").get() or {}
push = db.reference("push").get() or {}
lang = lambda u: (acc.get(u) or {}).get("lang") or "fr"
cards = db.reference("cards").get() or {}
def sec_of(u):  # service du joueur = section de sa carte
    k = (acc.get(u) or {}).get("card"); c = cards.get(k) if k else None
    return c.get("sec") if isinstance(c, dict) else None
for u, p in players.items():  # remet à jour le service de chacun (au cas où sa carte aurait changé)
    if isinstance(p, dict) and u in acc and p.get("sec") != sec_of(u):
        p["sec"] = sec_of(u); db.reference(f"players/{u}/sec").set(p["sec"])
now_ms = int(time.time() * 1000)

def snapshot():
    upd = {}
    for u, p in players.items():
        if u not in acc or not isinstance(p, dict): continue
        for k, w in (("own", "w0"), ("qp", "wq"), ("tr", "wt"), ("pk", "wp")): upd[f"{u}/{w}"] = p.get(k) or 0
    if upd: db.reference("players").update(upd)
    print("compteurs de la semaine remis à zéro :", len(upd) // 4)

if mode == "init": snapshot(); stop("ok")
if not in_season(): stop("hors saison")

if mode == "cup":
    if db.reference(f"cup/{WK}").get(): stop("coupe déjà attribuée")
    secs = db.reference("sections").get() or {}
    grp = {}
    for u, p in players.items():
        if u in acc and isinstance(p, dict) and p.get("sec") and p.get("p"):
            grp.setdefault(p["sec"], []).append((u, max(0, (p.get("own") or 0) - (p.get("w0") if p.get("w0") is not None else (p.get("own") or 0)))))
    score = {s: sum(x for _, x in m) / len(m) for s, m in grp.items() if m}
    if not score or max(score.values()) <= 0: stop("personne n'a progressé cette semaine")
    win = max(score, key=lambda s: (score[s], len(grp[s])))
    avg = round(score[win], 1)
    db.reference(f"cup/{WK}").set({"sec": win, "avg": avg, "n": len(grp[win]), "at": now_ms, "board": {s: round(v, 1) for s, v in score.items()}})
    members = {u for u, _ in grp[win]}
    def cup_pk(p):  # 1 paquet de 5 cartes par membre
        p = p or {}; p["bonus"] = (p.get("bonus") or 0) + 1; p["full"] = min((p.get("full") or 0) + 1, p["bonus"]); return p
    for u in members: db.reference(f"col/{u}/pk").transaction(cup_pk)
    n = 0
    for u, toks in push.items():
        if u not in acc: continue
        name, L = loc(secs.get(win, {}).get("name"), lang(u)), lang(u)
        T = {"fr": (f"Coupe des services : {name} gagne la semaine !", "Ton service gagne : un paquet de 5 cartes t'attend." if u in members else f"{str(avg).replace('.', ',')} nouvelles cartes par personne. Revanche lundi !"),
             "en": (f"Department Cup: {name} wins the week!", "Your department wins: a 5-card pack is waiting for you." if u in members else f"{avg} new cards per person. Rematch on Monday!"),
             "de": (f"Abteilungs-Cup: {name} gewinnt die Woche!", "Deine Abteilung gewinnt: ein Päckchen mit 5 Karten wartet auf dich." if u in members else f"{str(avg).replace('.', ',')} neue Karten pro Person. Revanche am Montag!")}
        n += send(u, toks, *T.get(L, T["fr"]), go="rank", tag="cup")
    print(f"coupe : {win} ({avg}) · {len(members)} membres récompensés · notifications : {n}")

if mode == "recap":
    n = 0
    for u, p in players.items():
        if u not in acc or not isinstance(p, dict) or p.get("w0") is None: continue
        d = {k: max(0, (p.get(k) or 0) - (p.get(w) or 0)) for k, w in (("own", "w0"), ("qp", "wq"), ("tr", "wt"), ("pk", "wp"))}
        db.reference(f"accounts/{u}/week").set({"wk": WK - 1, "at": now_ms, **d})
        if not any(d.values()) or u not in push: continue
        L = lang(u)
        parts = {"fr": [f"+{d['own']} carte{'s' if d['own'] > 1 else ''}", f"{d['qp']} quiz réussi{'s' if d['qp'] > 1 else ''}", f"{d['tr']} échange{'s' if d['tr'] > 1 else ''}", f"{d['pk']} paquet{'s' if d['pk'] > 1 else ''} ouvert{'s' if d['pk'] > 1 else ''}"],
                 "en": [f"+{d['own']} card{'s' if d['own'] != 1 else ''}", f"{d['qp']} quiz{'zes' if d['qp'] != 1 else ''} right", f"{d['tr']} trade{'s' if d['tr'] != 1 else ''}", f"{d['pk']} pack{'s' if d['pk'] != 1 else ''} opened"],
                 "de": [f"+{d['own']} Karte{'n' if d['own'] != 1 else ''}", f"{d['qp']} Quiz richtig", f"{d['tr']} Tausch{'e' if d['tr'] != 1 else ''}", f"{d['pk']} Päckchen geöffnet"]}
        title = {"fr": "Ta semaine en bref", "en": "Your week at a glance", "de": "Deine Woche im Überblick"}
        body = " · ".join(x for x, v in zip(parts.get(L, parts["fr"]), (d["own"], d["qp"], d["tr"], d["pk"])) if v)
        n += send(u, push[u], title.get(L, title["fr"]), body, go="home", tag="week")
    snapshot()
    print("résumés envoyés :", n)
