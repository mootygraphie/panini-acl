"""Vérifie ce que la clé de service peut faire sur le projet (sans rien modifier)."""
import json, os, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession
sa = json.loads(os.environ["SA"])
P = sa["project_id"]
cr = service_account.Credentials.from_service_account_info(sa, scopes=["https://www.googleapis.com/auth/cloud-platform"])
s = AuthorizedSession(cr)
print("projet:", P, "| compte:", sa["client_email"].split("@")[0])
def get(label, url, pick=None):
    r = s.get(url)
    try: j = r.json()
    except Exception: j = {}
    out = pick(j) if (pick and r.ok) else (j.get("error", {}).get("message", "")[:160] if not r.ok else "ok")
    print(f"[{r.status_code}] {label}: {out}")
get("Facturation (Blaze)", f"https://cloudbilling.googleapis.com/v1/projects/{P}/billingInfo", lambda j: "ACTIVE" if j.get("billingEnabled") else "INACTIVE")
perms = ["firebasehosting.sites.update","firebasedatabase.instances.update","cloudfunctions.functions.create",
         "iam.serviceAccounts.actAs","artifactregistry.repositories.create","cloudbuild.builds.create",
         "serviceusage.services.enable","run.services.create","firebaseauth.users.create","storage.buckets.update",
         "firebaserules.releases.create","resourcemanager.projects.getIamPolicy"]
r = s.post(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}:testIamPermissions", json={"permissions": perms})
have = set(r.json().get("permissions", [])) if r.ok else set()
print(f"[{r.status_code}] permissions :")
for p in perms: print("   ", "OK " if p in have else "-- ", p)
get("Services activés", f"https://serviceusage.googleapis.com/v1/projects/{P}/services?filter=state:ENABLED&pageSize=200",
    lambda j: ", ".join(sorted(x["config"]["name"].split(".")[0] for x in j.get("services", []))))
get("Sites Hosting", f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites", lambda j: [x["name"].split("/")[-1] for x in j.get("sites", [])])
get("Bucket Storage", f"https://storage.googleapis.com/storage/v1/b/{P}.firebasestorage.app", lambda j: j.get("location"))

# traduction automatique : rôles du compte d'exécution des fonctions + appel de test
try:
    num = s.get(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}").json().get("projectNumber")
    m = f"serviceAccount:{num}-compute@developer.gserviceaccount.com"
    pol = s.post(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}:getIamPolicy", json={}).json()
    print("rôles du compte d'exécution :", ", ".join(sorted(b["role"] for b in pol.get("bindings", []) if m in b.get("members", []))) or "aucun")
except Exception as e: print("rôles : impossible", type(e).__name__)
r = s.post("https://translation.googleapis.com/language/translate/v2", json={"q": ["Bonjour"], "target": "de", "format": "text"})
print(f"[{r.status_code}] test de traduction :", r.json()["data"]["translations"][0]["translatedText"] if r.ok else r.text[:160])

# état des traductions (totaux seulement)
try:
    cr2 = service_account.Credentials.from_service_account_info(sa, scopes=["https://www.googleapis.com/auth/firebase.database", "https://www.googleapis.com/auth/userinfo.email"])
    s2 = AuthorizedSession(cr2); U = "https://panini-acl-default-rtdb.europe-west1.firebasedatabase.app"
    cards = s2.get(U + "/cards.json").json() or {}; quiz = s2.get(U + "/quiz.json").json() or {}
    n = full = 0
    for c in cards.values():
        if not isinstance(c, dict): continue
        fs = c.get("facts") or []; fs = fs if isinstance(fs, list) else list(fs.values())
        for f in fs:
            if not (isinstance(f, dict) and f.get("a") and f.get("k") != "plate"): continue
            a = f["a"] if isinstance(f["a"], dict) else {"fr": f["a"]}; n += 1
            if a.get("en") and a.get("de") and a.get("en") != a.get("fr") and a.get("de") != a.get("fr"): full += 1
    qt = sum(1 for q in quiz.values() if isinstance(q, dict) and isinstance(q.get("s"), dict) and q["s"].get("en") != q["s"].get("fr"))
    print(f"réponses : {full}/{n} traduites en EN et DE · quiz traduits : {qt}/{len(quiz)}")
except Exception as e: print("état des traductions : impossible", type(e).__name__)
