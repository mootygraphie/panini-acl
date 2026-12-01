"""Crée le site Firebase Hosting « acl-sticker-album » s'il n'existe pas (idempotent)."""
import json, os
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession
sa = json.loads(os.environ["SA"]); P = sa["project_id"]
s = AuthorizedSession(service_account.Credentials.from_service_account_info(sa, scopes=["https://www.googleapis.com/auth/cloud-platform"]))
sites = [x["name"].split("/")[-1] for x in s.get(f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites").json().get("sites", [])]
if "acl-sticker-album" in sites: print("site déjà présent")
else:
    r = s.post(f"https://firebasehosting.googleapis.com/v1beta1/projects/{P}/sites?siteId=acl-sticker-album", json={})
    print("création du site :", r.status_code, "" if r.ok else r.text[:300])
    r.raise_for_status()
