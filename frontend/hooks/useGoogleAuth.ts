import { useState, useEffect } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from '../firebase';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../services/api';

// Required for expo-auth-session to work properly
WebBrowser.maybeCompleteAuthSession();

const BACKEND_URL = `${API_BASE_URL}/auth/firebase/login/`;

export function useGoogleAuth() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    // Configure Google OAuth request with Expo Auth Proxy
    // Using webClientId for both platforms works with Expo's managed workflow
    const [request, response, promptAsync] = Google.useAuthRequest({
        androidClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    });

    useEffect(() => {
        if (response?.type === 'success') {
            handleGoogleSignIn(response.params.id_token);
        } else if (response?.type === 'error') {
            setError('Google Sign-In was cancelled or failed');
            setLoading(false);
        }
    }, [response]);

    const handleGoogleSignIn = async (idToken: string) => {
        setLoading(true);
        setError(null);

        try {
            // Step 1: Create Firebase credential from Google ID token
            const credential = GoogleAuthProvider.credential(idToken);

            // Step 2: Sign in to Firebase with Google credential
            const userCredential = await signInWithCredential(auth, credential);

            // Step 3: Get Firebase ID token
            const firebaseIdToken = await userCredential.user.getIdToken();

            // Step 4: Send Firebase token to backend for verification and JWT generation
            const res = await fetch(BACKEND_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id_token: firebaseIdToken }),
            });

            const data = await res.json();

            if (!res.ok) {
                console.error('Backend error:', data);
                setError(data.error || 'Authentication failed');
                setLoading(false);
                return;
            }

            if (!data.access) {
                setError('No access token received from server');
                setLoading(false);
                return;
            }

            // Step 5: Store backend JWT token
            await AsyncStorage.setItem('authToken', data.access);

            // Step 6: Navigate to main app
            setLoading(false);
            router.replace('/(tabs)');
        } catch (err: any) {
            console.error('Google Sign-In error:', err);
            setError(err.message || 'Authentication failed');
            setLoading(false);
        }
    };

    const signInWithGoogle = async () => {
        setLoading(true);
        setError(null);

        try {
            await promptAsync();
        } catch (err: any) {
            console.error('Failed to open Google Sign-In:', err);
            setError('Failed to open Google Sign-In');
            setLoading(false);
        }
    };

    return {
        signInWithGoogle,
        loading,
        error,
    };
}
