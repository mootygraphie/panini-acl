"""Active les API Google nécessaires au déploiement (idempotent)."""
import json, os, time
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession
sa = json.loads(os.environ["SA"]); P = sa["project_id"]
s = AuthorizedSession(service_account.Credentials.from_service_account_info(sa, scopes=["https://www.googleapis.com/auth/cloud-platform"]))
apis = ["cloudbilling.googleapis.com", "run.googleapis.com", "eventarc.googleapis.com", "cloudfunctions.googleapis.com", "cloudbuild.googleapis.com", "artifactregistry.googleapis.com", "fcm.googleapis.com", "fcmregistrations.googleapis.com", "firebaseinstallations.googleapis.com", "cloudscheduler.googleapis.com", "pubsub.googleapis.com"]
r = s.post(f"https://serviceusage.googleapis.com/v1/projects/{P}/services:batchEnable", json={"serviceIds": apis})
print("activation des API :", r.status_code, "" if r.ok else r.text[:200])
time.sleep(20)
b = s.get(f"https://cloudbilling.googleapis.com/v1/projects/{P}/billingInfo")
print("formule Blaze :", ("ACTIVE" if b.json().get("billingEnabled") else "INACTIVE") if b.ok else f"{b.status_code} {b.text[:150]}")
