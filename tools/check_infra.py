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
