import firebase_admin
from firebase_admin import credentials
import os
import json
import sys

def init_firebase():
    """
    Initialize Firebase Admin SDK using service account credentials from environment variable.
    
    Required environment variable:
    - FIREBASE_SERVICE_ACCOUNT_JSON: Full JSON string of the service account key
    
    The JSON should be the complete contents of your serviceAccountKey.json file.
    """
    if not firebase_admin._apps:
        # Get JSON string from environment variable
        service_account_json = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
        
        if not service_account_json:
            error_msg = (
                "❌ FIREBASE_SERVICE_ACCOUNT_JSON environment variable not set.\n"
                "Google Authentication will not work.\n"
                "Please set this variable to the full JSON content of your Firebase service account key."
            )
            print(error_msg)
            
            # Only raise error in non-test environments
            if 'test' not in sys.argv:
                raise ValueError("Firebase credentials not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON environment variable.")
            return
        
        try:
            # Parse JSON string into dictionary
            cert_dict = json.loads(service_account_json)
            cred = credentials.Certificate(cert_dict)
            firebase_admin.initialize_app(cred)
            print("✅ Firebase Admin SDK initialized successfully")
        except json.JSONDecodeError as e:
            print(f"❌ Invalid JSON in FIREBASE_SERVICE_ACCOUNT_JSON: {e}")
            raise ValueError("Invalid Firebase service account JSON format")
        except Exception as e:
            print(f"❌ Failed to initialize Firebase: {e}")
            raise

