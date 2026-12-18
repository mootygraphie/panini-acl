"""Active les API Google nécessaires au déploiement (idempotent)."""
import json, os, time
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession
sa = json.loads(os.environ["SA"]); P = sa["project_id"]
s = AuthorizedSession(service_account.Credentials.from_service_account_info(sa, scopes=["https://www.googleapis.com/auth/cloud-platform"]))
apis = ["cloudbilling.googleapis.com", "run.googleapis.com", "eventarc.googleapis.com", "cloudfunctions.googleapis.com", "cloudbuild.googleapis.com", "artifactregistry.googleapis.com", "fcm.googleapis.com", "fcmregistrations.googleapis.com", "firebaseinstallations.googleapis.com", "cloudscheduler.googleapis.com", "pubsub.googleapis.com", "translate.googleapis.com"]
r = s.post(f"https://serviceusage.googleapis.com/v1/projects/{P}/services:batchEnable", json={"serviceIds": apis})
print("activation des API :", r.status_code, "" if r.ok else r.text[:200])
time.sleep(20)
b = s.get(f"https://cloudbilling.googleapis.com/v1/projects/{P}/billingInfo")
print("formule Blaze :", ("ACTIVE" if b.json().get("billingEnabled") else "INACTIVE") if b.ok else f"{b.status_code} {b.text[:150]}")

# traduction automatique : le compte d'exécution des fonctions doit pouvoir appeler Cloud Translation
try:
    num = s.get(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}").json().get("projectNumber")
    member = f"serviceAccount:{num}-compute@developer.gserviceaccount.com"
    pol = s.post(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}:getIamPolicy", json={}).json()
    b = next((x for x in pol.get("bindings", []) if x["role"] == "roles/cloudtranslate.user"), None)
    if b and member in b["members"]: print("traduction : droit déjà accordé")
    else:
        if b: b["members"].append(member)
        else: pol.setdefault("bindings", []).append({"role": "roles/cloudtranslate.user", "members": [member]})
        r = s.post(f"https://cloudresourcemanager.googleapis.com/v1/projects/{P}:setIamPolicy", json={"policy": pol})
        print("traduction : droit accordé" if r.ok else f"traduction : droit non accordé ({r.status_code})")
except Exception as e:
    print("traduction : vérification du droit impossible", type(e).__name__)
