# Quick Start - Environment Setup

This is a quick reference for setting up the environment variables. For detailed instructions, see [GOOGLE_AUTH_SETUP.md](./GOOGLE_AUTH_SETUP.md).

## Frontend Setup

1. **Create environment file:**
   ```bash
   cd frontend
   cp .env.example .env
   ```

2. **Edit `frontend/.env` and fill in your values:**
   ```env
   # Get from Firebase Console > Project Settings > General
   EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSy...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
   EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc123
   EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
   
   # Get from Google Cloud Console > Credentials (use Web Client ID)
   EXPO_PUBLIC_GOOGLE_CLIENT_ID=123456789-xxx.apps.googleusercontent.com
   ```

## Backend Setup

1. **Create environment file:**
   ```bash
   cd backend
   cp .env.example .env
   ```

2. **Get your service account JSON:**
   - Go to Firebase Console > Project Settings > Service Accounts
   - Click "Generate new private key"
   - Download the JSON file

3. **Convert JSON to single line:**
   ```bash
   # Option 1: Using Python
   python3 -c "import json; print(json.dumps(json.load(open('path/to/serviceAccountKey.json'))))"
   
   # Option 2: Using jq
   jq -c . path/to/serviceAccountKey.json
   ```

4. **Edit `backend/.env`:**
   ```env
   DJANGO_SECRET_KEY=your-django-secret-key
   DEBUG=True
   
   # Paste the entire JSON as a single line (no line breaks!)
   FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"..."}
   ```

## Android SHA-1 (Required for Android)

```bash
# For development/debug builds
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

Copy the SHA-1 fingerprint and add it to:
- Firebase Console > Project Settings > Your Android App > SHA certificate fingerprints

## Verify Setup

```bash
# Start backend
cd backend
python manage.py runserver

# Start frontend (in new terminal)
cd frontend
npx expo start
```

Test the "Continue with Google" button in your app!

## Troubleshooting

### Frontend error: "Firebase configuration incomplete"
- Check that all EXPO_PUBLIC_FIREBASE_* variables are set in `frontend/.env`
- Restart Expo dev server after changing .env

### Backend error: "FIREBASE_SERVICE_ACCOUNT_JSON environment variable not set"
- Check that `backend/.env` exists and contains the variable
- Verify the JSON is valid (no line breaks, proper quotes)
- Ensure you're loading environment variables in Django settings

### Android: "Google Sign-In Error 10"
- This means SHA-1 certificate is missing or incorrect
- Generate SHA-1 fingerprint and add to Firebase Console
- Wait 5-10 minutes for changes to propagate

For more help, see [GOOGLE_AUTH_SETUP.md](./GOOGLE_AUTH_SETUP.md).
