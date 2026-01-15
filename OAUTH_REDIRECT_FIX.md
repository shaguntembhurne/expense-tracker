# OAuth Redirect URI Configuration Guide

## Current Error
```
Error 400: invalid_request
redirect_uri=exp://mirxml0-shax4434-8081.exp.direct
```

This happens because the redirect URI is not registered in your Google Cloud Console.

---

## Solution

### Your App Details
- **Expo Username**: `shax4434`
- **App Slug**: `frontend`
- **App Scheme**: `frontend`

### Required Redirect URIs

Add BOTH of these redirect URIs to your Google Cloud Console OAuth client:

1. **Expo Auth Proxy** (for managed workflow):
   ```
   https://auth.expo.io/@shax4434/frontend
   ```

2. **Custom Scheme** (for standalone builds):
   ```
   frontend://redirect
   ```

---

## Steps to Fix

### 1. Update Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project: `deepcreations-bde75`
3. Navigate to **APIs & Services** → **Credentials**
4. Find your **Web client** OAuth 2.0 Client ID
   - Look for one ending in `.apps.googleusercontent.com`
   - This should match your `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
5. Click the **Edit** button (pencil icon)
6. Scroll to **Authorized redirect URIs**
7. Click **+ ADD URI** and add:
   ```
   https://auth.expo.io/@shax4434/frontend
   ```
8. Click **+ ADD URI** again and add:
   ```
   frontend://redirect
   ```
9. Click **SAVE**
10. **Wait 5-10 minutes** for changes to propagate

### 2. Verify in Google Cloud Console

After saving, your **Authorized redirect URIs** section should show:
```
✓ https://auth.expo.io/@shax4434/frontend
✓ frontend://redirect
```

---

## Testing

After adding the redirect URIs and waiting for propagation:

1. **Restart Expo Dev Server:**
   ```bash
   # Stop current server (Ctrl+C)
   npx expo start --clear
   ```

2. **Test on your device:**
   - Open app
   - Tap "Continue with Google"
   - Should now successfully redirect

---

## Why This Happens

**Expo Go / Development:**
- Uses Expo's auth proxy: `https://auth.expo.io/@username/slug`
- Acts as intermediary between Google and your app
- Requires whitelisting in Google Cloud Console

**Direct/Custom URI:**
- Uses your app scheme: `frontend://redirect`
- Required for standalone/production builds
- Also needs whitelisting

---

## Alternative: Use Native Client IDs (More Complex)

If you want to avoid Expo's auth proxy, you can use platform-specific client IDs:

1. **Get Android Client ID:**
   - Firebase Console → Project Settings → Your Android App
   - Copy the client ID

2. **Get iOS Client ID:**
   - Firebase Console → Project Settings → Your iOS App  
   - Copy the client ID

3. **Update hook:**
   ```typescript
   Google.useAuthRequest({
     androidClientId: 'YOUR_ANDROID_CLIENT_ID',
     iosClientId: 'YOUR_IOS_CLIENT_ID',
     webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
   })
   ```

But the simpler approach is just whitelisting the redirect URIs as shown above.

---

## Troubleshooting

### Still getting error after 10 minutes?

1. **Clear Google OAuth cache:**
   - Logout from Google in the test device/browser
   - Clear browser/app cache
   - Try again

2. **Verify Client ID:**
   ```bash
   # Check your .env file
   cat frontend/.env | grep GOOGLE_CLIENT_ID
   ```
   
   Make sure it matches the client ID you edited in Google Cloud Console

3. **Check redirect URI format:**
   - Must be exactly: `https://auth.expo.io/@shax4434/frontend`
   - Note: **lowercase**, no trailing slash
   - Username and slug must match your Expo account

4. **Try in Incognito/Private mode:**
   - Sometimes cached OAuth sessions cause issues

---

## Quick Reference

| Setting | Value |
|---------|-------|
| Expo Username | `shax4434` |
| App Slug | `frontend` |
| App Scheme | `frontend` |
| Redirect URI 1 | `https://auth.expo.io/@shax4434/frontend` |
| Redirect URI 2 | `frontend://redirect` |
| Where to add | Google Cloud Console → Credentials → Web Client → Authorized redirect URIs |

---

## Next Steps After Fix

Once Google Sign-In works:

1. ✅ Test on both Android and iOS
2. ✅ Verify backend receives token correctly
3. ✅ Check JWT is stored in AsyncStorage
4. ✅ Confirm navigation to main app works

Need help? Review [GOOGLE_AUTH_SETUP.md](../GOOGLE_AUTH_SETUP.md) for complete setup guide.
