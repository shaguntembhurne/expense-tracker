import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../../firebase";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../../services/api";
import { Feather } from "@expo/vector-icons";
import { COLORS, SPACING, FONTS, SIZES, SHADOWS } from "../../constants/theme";
import { useGoogleAuth } from "../../hooks/useGoogleAuth";

const BACKEND_URL = `${API_BASE_URL}/auth/firebase/login/`;

export default function AuthScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const router = useRouter();

  // Google Sign-In hook
  const { signInWithGoogle, loading: googleLoading, error: googleError } = useGoogleAuth();

  // Show Google error if present
  React.useEffect(() => {
    if (googleError) {
      Alert.alert("Google Sign-In Error", googleError);
    }
  }, [googleError]);

  const sendTokenToBackend = async (firebaseToken: string) => {
    try {
      const res = await fetch(BACKEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: firebaseToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        Alert.alert("Backend Error", JSON.stringify(data));
        return;
      }

      if (!data.access) {
        Alert.alert("Login Error", "No access token received from server");
        return;
      }

      await AsyncStorage.setItem("authToken", data.access);
      router.replace("/(tabs)");
    } catch (error: any) {
      console.error('Login error:', error);
      Alert.alert("Login Failed", error.message || "Something went wrong");
    }
  };

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert("Missing fields", "Enter email and password");
      return;
    }

    setLoading(true);
    try {
      let userCred;
      if (isLoginMode) {
        userCred = await signInWithEmailAndPassword(auth, email, password);
      } else {
        userCred = await createUserWithEmailAndPassword(auth, email, password);
      }

      const token = await userCred.user.getIdToken();
      await sendTokenToBackend(token);
    } catch (err: any) {
      let errorMessage = err.message;
      if (err.code === 'auth/email-already-in-use') errorMessage = "Email already in use.";
      if (err.code === 'auth/invalid-email') errorMessage = "Invalid email format.";
      if (err.code === 'auth/weak-password') errorMessage = "Password too weak.";
      if (err.code === 'auth/user-not-found') errorMessage = "User not found.";
      if (err.code === 'auth/wrong-password') errorMessage = "Incorrect password.";
      Alert.alert("Authentication Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            <View style={styles.logoContainer}>
              <Feather name="shield" size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.appName}>FinVault</Text>
            <Text style={styles.tagline}>
              Financial freedom starts{"\n"}
              <Text style={styles.taglineBold}>right here.</Text>
            </Text>
          </View>

          {/* Form Section */}
          <View style={styles.formContainer}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                placeholder="hello@example.com"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                placeholder="••••••••"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
            </View>

            <View style={styles.actionContainer}>
              <TouchableOpacity
                style={[styles.primaryButton, loading && { opacity: 0.7 }]}
                onPress={handleAuth}
                disabled={loading || googleLoading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>{isLoginMode ? "Sign In" : "Create Account"}</Text>
                )}
              </TouchableOpacity>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Google Sign-In Button */}
              <TouchableOpacity
                style={[styles.googleButton, googleLoading && { opacity: 0.7 }]}
                onPress={signInWithGoogle}
                disabled={loading || googleLoading}
              >
                {googleLoading ? (
                  <ActivityIndicator color="#1F2937" />
                ) : (
                  <>
                    <Feather name="globe" size={20} color="#1F2937" style={styles.googleIcon} />
                    <Text style={styles.googleButtonText}>Continue with Google</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setIsLoginMode(!isLoginMode)}
                disabled={loading || googleLoading}
              >
                <Text style={styles.secondaryButtonText}>
                  {isLoginMode ? "Create New Account" : "Already have an account? Sign In"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.l,
    justifyContent: "center",
    paddingVertical: SPACING.xl,
  },

  // Header Styles
  headerSection: {
    marginBottom: SPACING.xl,
    alignItems: "flex-start",
  },
  logoContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceHighlight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.m,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  appName: {
    ...FONTS.heavy,
    fontSize: 24,
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 32,
    fontWeight: "300",
    color: COLORS.text,
    lineHeight: 40,
    letterSpacing: -1,
  },
  taglineBold: {
    fontWeight: "800",
    color: COLORS.primary,
  },

  // Form Styles
  formContainer: {
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginLeft: 4,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 18,
    color: COLORS.text,
    fontSize: 16,
    ...SHADOWS.small,
  },

  // Actions
  actionContainer: {
    marginTop: 10,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.medium,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Google Button
  googleButton: {
    backgroundColor: "#FFFFFF",
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    borderWidth: 1.5,
    borderColor: COLORS.border,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  googleIcon: {
    marginRight: 12,
  },
  googleButtonText: {
    color: "#1F2937",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  // Divider
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerLine: {
    flex: 1,
  },
  dividerText: {
    marginHorizontal: 10,
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },

  secondaryButton: {
    alignItems: "center",
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
});