# Google Firebase Authentication Setup Guide

This guide walks you through setting up Google Authentication using Firebase for your Expo React Native app with Django backend.

## Table of Contents
1. [Firebase Console Setup](#firebase-console-setup)
2. [Google Cloud Console Setup](#google-cloud-console-setup)
3. [Frontend Configuration](#frontend-configuration)
4. [Backend Configuration](#backend-configuration)
5. [Android SHA-1 Setup](#android-sha-1-setup)
6. [Testing](#testing)
7. [Troubleshooting](#troubleshooting)

---

## Firebase Console Setup

### 1. Create/Access Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select your existing project (`deepcreations-bde75`)
3. Click on the **Settings** gear icon → **Project Settings**

### 2. Enable Google Authentication

1. In Firebase Console, go to **Authentication** → **Sign-in method**
2. Click on **Google** provider
3. Toggle **Enable**
4. Set a public-facing name for your project
5. Add a support email
6. Click **Save**

### 3. Get Firebase Configuration

1. In **Project Settings** → **General** tab
2. Scroll down to **Your apps** section
3. If you haven't added a web app:
   - Click **Add app** → Select **Web** (</> icon)
   - Register app with a nickname
4. Copy the Firebase configuration values:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`
   - `measurementId`

### 4. Add Android App (Required for Android)

1. In **Project Settings** → **Your apps**
2. Click **Add app** → Select **Android**
3. Enter your Android package name (from `app.json` → `android.package`)
   - Example: `com.yourcompany.expensetracker`
4. **Important**: Add SHA-1 certificate fingerprint (see [Android SHA-1 Setup](#android-sha-1-setup))
5. Download `google-services.json` (optional, for native build)

### 5. Add iOS App (Required for iOS)

1. In **Project Settings** → **Your apps**
2. Click **Add app** → Select **iOS**
3. Enter your iOS bundle ID (from `app.json` → `ios.bundleIdentifier`)
4. Download `GoogleService-Info.plist` (optional, for native build)

### 6. Get Service Account Key (Backend)

1. In **Project Settings** → **Service accounts** tab
2. Click **Generate new private key**
3. Download the JSON file
4. **⚠️ IMPORTANT**: Keep this file secure and NEVER commit it to git

---

## Google Cloud Console Setup

### 1. Access Google Cloud Console

1. In Firebase Console → **Project Settings** → **Service accounts**
2. Click **Manage service account permissions** (opens Google Cloud Console)
3. Or go directly to [Google Cloud Console](https://console.cloud.google.com/)

### 2. Create OAuth 2.0 Credentials

1. Go to **APIs & Services** → **Credentials**
2. Your Firebase project should already have OAuth 2.0 Client IDs created
3. Find the **Web client (auto created by Google Service)** - this is your `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
4. Copy the **Client ID** (format: `xxxxx.apps.googleusercontent.com`)

> **Note**: For Expo apps using `expo-auth-session`, you need the **Web Client ID**, not the Android or iOS client IDs.

### 3. Configure Authorized Redirect URIs (for Web)

1. Click on the Web client ID
2. Under **Authorized redirect URIs**, ensure you have:
   - `https://auth.expo.io/@your-username/your-app-slug`
   - For local development: `http://localhost:19006` (if using web)

---

## Frontend Configuration

### 1. Create Environment File

```bash
cd frontend
cp .env.example .env
```

### 2. Fill in Environment Variables

Edit `frontend/.env`:

```env
# From Firebase Console → Project Settings → General
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSy...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
EXPO_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc123
EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX

# From Google Cloud Console → Credentials → Web Client ID
EXPO_PUBLIC_GOOGLE_CLIENT_ID=123456789-xxxxxxxx.apps.googleusercontent.com
```

### 3. Update .gitignore

Ensure `.env` is in your `.gitignore`:

```bash
echo ".env" >> .gitignore
```

---

## Backend Configuration

### 1. Create Environment File

```bash
cd backend
cp .env.example .env
```

### 2. Set Service Account JSON

You need to convert the downloaded service account JSON file to a single-line string:

**Option A: Manual (copy-paste)**
```bash
# Open the downloaded JSON file
cat path/to/serviceAccountKey.json

# Copy the entire content and paste it as a single line in .env
```

**Option B: Using Python**
```bash
python3 -c "import json; print(json.dumps(json.load(open('path/to/serviceAccountKey.json'))))"
```

**Option C: Using jq**
```bash
jq -c . path/to/serviceAccountKey.json
```

Edit `backend/.env`:

```env
DJANGO_SECRET_KEY=your-django-secret-key
DEBUG=True

# Paste the entire JSON as a single line
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"..."}
```

### 3. Load Environment Variables

Ensure your Django project loads environment variables. You can use `python-dotenv`:

```bash
pip install python-dotenv
```

In `backend/settings.py`:
```python
from dotenv import load_dotenv
load_dotenv()
```

---

## Android SHA-1 Setup

### Why SHA-1 is Required

Google Sign-In on Android requires SHA-1 certificate fingerprints to verify your app's identity.

### Get SHA-1 for Development

For **Expo Go** or **Expo Development Build**:

```bash
# Debug keystore (for development)
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

Look for the **SHA-1** value in the output:
```
Certificate fingerprints:
SHA1: AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD
```

### Get SHA-1 for Production

For **standalone/production builds**:

```bash
# Your release keystore
keytool -list -v -keystore path/to/your/release.keystore -alias your-key-alias
```

### Add SHA-1 to Firebase

1. Go to Firebase Console → **Project Settings**
2. Scroll to **Your apps** → Select your Android app
3. Click **Add fingerprint**
4. Paste the SHA-1 fingerprint
5. Click **Save**

> **⚠️ Important**: You need different SHA-1 fingerprints for:
> - Debug builds (development)
> - Release builds (production)
> - Expo Go (if using Expo Go app)

### Expo-specific Notes

If using **Expo Go**, you also need the Expo Go app's SHA-1. Expo publishes their certificates, or build your own dev client with `eas build`.

For managed Expo apps, consider using **EAS Build** for consistent certificates:
```bash
eas build:configure
eas build --platform android --profile development
```

---

## Testing

### 1. Start Backend Server

```bash
cd backend
python manage.py runserver 0.0.0.0:8000
```

### 2. Start Frontend

```bash
cd frontend
npx expo start
```

### 3. Test Google Sign-In Flow

1. Open app on device/emulator
2. Tap **"Continue with Google"**
3. Select a Google account from the picker
4. Verify successful sign-in and navigation to main app
5. Check that JWT token is stored in AsyncStorage

### 4. Verify Backend

Monitor Django console logs:
```
✅ Firebase Admin SDK initialized successfully
POST /api/auth/firebase/login/ - 200 OK
```

Check database:
```bash
python manage.py shell
>>> from django.contrib.auth.models import User
>>> User.objects.all()
```

---

## Troubleshooting

### "Firebase configuration incomplete" Error

**Cause**: Missing environment variables in `.env`

**Fix**: Ensure all `EXPO_PUBLIC_FIREBASE_*` variables are set in `frontend/.env`

### "Google Sign-In Error: 10" (Android)

**Cause**: Missing or incorrect SHA-1 certificate in Firebase Console

**Fix**: 
1. Generate correct SHA-1 for your keystore
2. Add it to Firebase Console
3. Wait a few minutes for changes to propagate

### "Invalid Firebase token" on Backend

**Cause**: 
- Clock skew between devices
- Expired token
- Wrong Firebase project

**Fix**:
1. Check device time settings
2. Verify `FIREBASE_SERVICE_ACCOUNT_JSON` matches your Firebase project
3. Ensure backend and frontend use the same Firebase project

### "FIREBASE_SERVICE_ACCOUNT_JSON environment variable not set"

**Cause**: Backend can't find environment variable

**Fix**:
1. Verify `.env` file exists in backend directory
2. Ensure `python-dotenv` is installed
3. Check that `load_dotenv()` is called in `settings.py`

### OAuth Redirect Not Working

**Cause**: Wrong redirect URI configured

**Fix**:
1. For Expo: Use `https://auth.expo.io/@username/slug`
2. Ensure redirect URI is added in Google Cloud Console
3. Check Expo app slug in `app.json`

### "Email not found in token"

**Cause**: User's Google account doesn't have a verified email

**Fix**: Ensure test accounts have verified emails

---

## Security Notes

- ✅ Never commit `.env` files to git
- ✅ Keep `serviceAccountKey.json` secure
- ✅ Use environment variables for all secrets
- ✅ Rotate credentials if exposed
- ✅ Use different Firebase projects for dev/staging/production

---

## Next Steps

After successful setup:

1. **iOS Configuration**: Add iOS-specific OAuth client if needed
2. **Error Handling**: Customize error messages in the app
3. **User Profile**: Extract and display user info (name, photo)
4. **Token Refresh**: Implement token refresh logic
5. **Sign Out**: Add sign-out functionality

---

## Support

- [Firebase Documentation](https://firebase.google.com/docs/auth)
- [Expo Auth Session](https://docs.expo.dev/guides/authentication/#google)
- [Django REST Framework](https://www.django-rest-framework.org/)
