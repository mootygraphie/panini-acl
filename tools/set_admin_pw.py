"""Applique le mot de passe provisoire (secret ADMIN_TEMP_PW) au compte ADMIN_EMAIL. N'affiche rien de sensible."""
import json, os, sys, firebase_admin
from firebase_admin import credentials, auth
firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["SA"])))
email, pw = os.environ.get("ADMIN_EMAIL", "").strip().lower(), os.environ.get("ADMIN_TEMP_PW", "")
if not email or len(pw) < 8: sys.exit("secret ADMIN_EMAIL ou ADMIN_TEMP_PW manquant (8 caractères minimum)")
auth.update_user(auth.get_user_by_email(email).uid, password=pw)
print("mot de passe provisoire appliqué")
