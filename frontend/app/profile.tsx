import React, { useState, useEffect, useCallback } from "react";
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
    Modal,
    Switch,
} from "react-native";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    User,
    updateProfile
} from "firebase/auth";
import { auth } from "../firebase";
import { useRouter, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../services/api";
import { Feather } from "@expo/vector-icons";
import { COLORS, SPACING, FONTS, SIZES, SHADOWS } from "../constants/theme";

const BACKEND_URL = `${API_BASE_URL}/auth/firebase/login/`;

// 1. Fallback / Dummy Data
const GUEST_USER = {
    uid: 'guest',
    email: 'guest@finvault.app',
    displayName: 'Guest User',
    photoURL: null,
    isAnonymous: true,
};

const MOCK_PROFILE_DATA = {
    plan: 'Free Plan',
    version: 'v1.0.2',
    notifications: true,
    language: 'English',
};

export default function ProfileScreen() {
    // Auth State
    const [user, setUser] = useState<User | null>(null);
    const [hasToken, setHasToken] = useState<boolean>(false);
    const [savedEmail, setSavedEmail] = useState<string | null>(null); // For persistence
    const [isInitializing, setIsInitializing] = useState(true);

    // Form State
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [authMode, setAuthMode] = useState<'profile' | 'login' | 'signup'>('profile');

    // Modals State
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [securityModalVisible, setSecurityModalVisible] = useState(false);
    const [prefModalVisible, setPrefModalVisible] = useState(false);

    // Local Profile State (for editing)
    const [editName, setEditName] = useState("");
    const [editEmail, setEditEmail] = useState("");
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);

    const router = useRouter();

    // 1. REFRESH DATA ON FOCUS (Critical for "Email Update" without re-login)
    useFocusEffect(
        useCallback(() => {
            checkAuthStatus();
        }, [])
    );

    const checkAuthStatus = async () => {
        try {
            const token = await AsyncStorage.getItem("authToken");
            const lastEmail = await AsyncStorage.getItem("lastEmail");

            if (token) {
                setHasToken(true);
                if (lastEmail) setSavedEmail(lastEmail);
            } else {
                setHasToken(false);
                setSavedEmail(null);
            }

            // If we have a Firebase user, ensure state is synced
            if (auth.currentUser) {
                setUser(auth.currentUser);
                setEditName(auth.currentUser.displayName || "");
                setEditEmail(auth.currentUser.email || lastEmail || "");
            }
        } catch (e) {
            console.error("Token/Email check failed", e);
        } finally {
            setIsInitializing(false);
        }
    };

    // 2. Firebase Listener
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                setHasToken(true);
                setAuthMode('profile');
                setEditName(currentUser.displayName || "");
                setEditEmail(currentUser.email || "");

                // Persist email for offline/restart scenario
                if (currentUser.email) {
                    await AsyncStorage.setItem("lastEmail", currentUser.email);
                }
            }
        });
        return unsubscribe;
    }, []);

    // 3. Graceful Backend Sync
    const sendTokenToBackend = async (firebaseToken: string) => {
        try {
            const res = await fetch(BACKEND_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id_token: firebaseToken }),
            });

            const data = await res.json();
            if (!res.ok) {
                console.warn("Backend Sync Warning:", data);
                return;
            }

            if (data.access) {
                await AsyncStorage.setItem("authToken", data.access);
                setHasToken(true);
            }
        } catch (error: any) {
            console.error('Backend Connection Failed (Offline Mode):', error);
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
            if (authMode === 'login') {
                userCred = await signInWithEmailAndPassword(auth, email, password);
            } else {
                userCred = await createUserWithEmailAndPassword(auth, email, password);
            }

            const token = await userCred.user.getIdToken();
            await sendTokenToBackend(token);

            // Persist locally immediately
            await AsyncStorage.setItem("lastEmail", email);

            setAuthMode('profile');
            setEmail('');
            setPassword('');

        } catch (err: any) {
            let message = "An error occurred.";
            if (err.code === 'auth/invalid-credential') message = "Invalid email or password.";
            if (err.code === 'auth/email-already-in-use') message = "Email already in use.";
            if (err.code === 'auth/weak-password') message = "Password must be at least 6 chars.";
            Alert.alert("Authentication Error", message);
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        try {
            await signOut(auth);
            await AsyncStorage.removeItem("authToken");
            await AsyncStorage.removeItem("lastEmail");
            setUser(null);
            setHasToken(false);
            setSavedEmail(null);

            // Redirect to dedicated Auth screen
            router.replace('/auth');
        } catch (e: any) {
            console.error("Logout Issue", e);
        }
    };

    // 4. Update Profile Logic
    const handleSaveProfile = async () => {
        if (!user) return;
        setLoading(true);
        try {
            await updateProfile(user, { displayName: editName });
            setEditModalVisible(false);
            Alert.alert("Success", "Profile updated successfully.");
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    // 5. Determine Active User State
    const isLoggedIn = hasToken || !!user;

    // MERGE Logic: prefer Firebase User, then Saved Email, then Default
    const displayEmail = user?.email || savedEmail || 'user@finvault.app';
    const displayName = user?.displayName || 'User';

    const activeUser = isLoggedIn ? {
        uid: user?.uid || 'user',
        email: displayEmail,
        displayName: displayName,
        photoURL: user?.photoURL
    } : GUEST_USER;

    const isGuest = !isLoggedIn;

    // 6. View Rendering

    // Auth Forms
    if (authMode === 'login' || authMode === 'signup') {
        return (
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="dark-content" />
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                        <TouchableOpacity style={styles.backBtn} onPress={() => setAuthMode('profile')}>
                            <Feather name="arrow-left" size={24} color={COLORS.text} />
                        </TouchableOpacity>
                        <View style={styles.headerSection}>
                            <View style={styles.logoContainer}>
                                <Feather name="shield" size={32} color={COLORS.primary} />
                            </View>
                            <Text style={styles.appName}>FinVault</Text>
                            <Text style={styles.tagline}>Financial freedom starts{"\n"}<Text style={styles.taglineBold}>right here.</Text></Text>
                        </View>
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
                                <TouchableOpacity style={[styles.primaryButton, loading && { opacity: 0.7 }]} onPress={handleAuth} disabled={loading}>
                                    {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryButtonText}>{authMode === 'login' ? "Sign In" : "Create Account"}</Text>}
                                </TouchableOpacity>
                                <View style={styles.divider}>
                                    <View style={styles.dividerLine} />
                                    <Text style={styles.dividerText}>OR</Text>
                                    <View style={styles.dividerLine} />
                                </View>
                                <TouchableOpacity style={styles.secondaryButton} onPress={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')} disabled={loading}>
                                    <Text style={styles.secondaryButtonText}>{authMode === 'login' ? "Create New Account" : "Already have an account? Sign In"}</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        );
    }

    // Profile View
    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />
            <ScrollView contentContainerStyle={styles.profileScroll}>

                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <Feather name="x" size={24} color={COLORS.text} />
                </TouchableOpacity>

                {/* Header */}
                <View style={styles.profileHeader}>
                    <View style={[styles.avatarContainer, isGuest && { backgroundColor: COLORS.textMuted }]}>
                        <Text style={styles.avatarText}>{activeUser.email?.[0]?.toUpperCase() || "G"}</Text>
                        {!isGuest && (
                            <View style={styles.verifiedBadge}>
                                <Feather name="check" size={12} color="#FFF" />
                            </View>
                        )}
                    </View>
                    <Text style={styles.profileName}>{isGuest ? "Guest User" : (activeUser.displayName || "User")}</Text>
                    <Text style={styles.profileEmail}>{activeUser.email}</Text>
                    <View style={[styles.planBadge, isGuest && { opacity: 0.5 }]}>
                        <Text style={styles.planText}>{MOCK_PROFILE_DATA.plan}</Text>
                    </View>
                </View>

                {/* General Section */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>General</Text>
                </View>
                <View style={styles.section}>
                    <TouchableOpacity style={styles.menuItem} onPress={() => !isGuest && setEditModalVisible(true)}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                            <Feather name="user" size={20} color={COLORS.text} />
                        </View>
                        <Text style={styles.menuText}>Personal Info</Text>
                        {!isGuest && <Feather name="chevron-right" size={20} color={COLORS.textMuted} />}
                    </TouchableOpacity>
                    <View style={styles.divider} />
                    <TouchableOpacity style={styles.menuItem} onPress={() => !isGuest && setSecurityModalVisible(true)}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                            <Feather name="shield" size={20} color={COLORS.text} />
                        </View>
                        <Text style={styles.menuText}>Security</Text>
                        {!isGuest && <Feather name="chevron-right" size={20} color={COLORS.textMuted} />}
                    </TouchableOpacity>
                </View>

                {/* Preferences Section */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Preferences</Text>
                </View>
                <View style={styles.section}>
                    <TouchableOpacity style={styles.menuItem} onPress={() => !isGuest && setPrefModalVisible(true)}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                            <Feather name="bell" size={20} color={COLORS.text} />
                        </View>
                        <Text style={styles.menuText}>Notifications & Language</Text>
                        {!isGuest && <Feather name="chevron-right" size={20} color={COLORS.textMuted} />}
                    </TouchableOpacity>
                </View>

                {/* Support Section */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Support</Text>
                </View>
                <View style={styles.section}>
                    <TouchableOpacity style={styles.menuItem} onPress={() => Alert.alert("Help Center", "Support chat coming soon.")}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                            <Feather name="help-circle" size={20} color={COLORS.text} />
                        </View>
                        <Text style={styles.menuText}>Help Center</Text>
                        <Feather name="chevron-right" size={20} color={COLORS.textMuted} />
                    </TouchableOpacity>
                    <View style={styles.divider} />

                    {isGuest ? (
                        <TouchableOpacity style={styles.menuItem} onPress={() => setAuthMode('login')}>
                            <View style={[styles.iconBox, { backgroundColor: COLORS.primary + '20' }]}>
                                <Feather name="log-in" size={20} color={COLORS.primary} />
                            </View>
                            <Text style={[styles.menuText, { color: COLORS.primary, fontWeight: '700' }]}>Sign In / Sign Up</Text>
                            <Feather name="chevron-right" size={20} color={COLORS.textMuted} />
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
                            <View style={[styles.iconBox, { backgroundColor: '#FEE2E2' }]}>
                                <Feather name="log-out" size={20} color={COLORS.error} />
                            </View>
                            <Text style={[styles.menuText, { color: COLORS.error }]}>Log Out</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <Text style={styles.versionText}>FinVault {MOCK_PROFILE_DATA.version}</Text>
            </ScrollView>

            {/* --- MODALS --- */}

            {/* Edit Profile Modal */}
            <Modal animationType="slide" transparent={true} visible={editModalVisible} onRequestClose={() => setEditModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Edit Profile</Text>
                            <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                                <Feather name="x" size={24} color={COLORS.text} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.modalBody}>
                            <Text style={styles.inputLabel}>Full Name</Text>
                            <TextInput style={styles.input} value={editName} onChangeText={setEditName} placeholder="Enter your name" />

                            <Text style={[styles.inputLabel, { marginTop: 16 }]}>Email Address</Text>
                            <TextInput style={[styles.input, { opacity: 0.6 }]} value={editEmail} editable={false} />
                            <Text style={styles.helperText}>Email cannot be changed directly.</Text>

                            <TouchableOpacity style={[styles.primaryButton, { marginTop: 24 }]} onPress={handleSaveProfile} disabled={loading}>
                                {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryButtonText}>Save Changes</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Security Modal */}
            <Modal animationType="slide" transparent={true} visible={securityModalVisible} onRequestClose={() => setSecurityModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Security</Text>
                            <TouchableOpacity onPress={() => setSecurityModalVisible(false)}>
                                <Feather name="x" size={24} color={COLORS.text} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.modalBody}>
                            <TouchableOpacity style={styles.menuItem} onPress={() => Alert.alert("Reset Password", "A password reset link has been sent to your email.")}>
                                <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                                    <Feather name="key" size={20} color={COLORS.text} />
                                </View>
                                <Text style={styles.menuText}>Change Password</Text>
                                <Feather name="chevron-right" size={20} color={COLORS.textMuted} />
                            </TouchableOpacity>
                            <Text style={styles.helperText}>Manage your password and security settings here.</Text>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Preferences Modal */}
            <Modal animationType="slide" transparent={true} visible={prefModalVisible} onRequestClose={() => setPrefModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Preferences</Text>
                            <TouchableOpacity onPress={() => setPrefModalVisible(false)}>
                                <Feather name="x" size={24} color={COLORS.text} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.modalBody}>
                            <View style={styles.prefRow}>
                                <Text style={styles.menuText}>Push Notifications</Text>
                                <Switch
                                    value={notificationsEnabled}
                                    onValueChange={setNotificationsEnabled}
                                    trackColor={{ false: COLORS.border, true: COLORS.primary }}
                                />
                            </View>
                            <View style={styles.divider} />
                            <View style={styles.prefRow}>
                                <Text style={styles.menuText}>Language</Text>
                                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>English</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </Modal>

        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    scrollContent: { flexGrow: 1, paddingHorizontal: SPACING.l, justifyContent: "center", paddingVertical: SPACING.xl },
    profileScroll: { paddingBottom: 100 },

    // Header
    profileHeader: { alignItems: 'center', paddingVertical: SPACING.xl, backgroundColor: COLORS.surface, marginBottom: SPACING.m, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
    avatarContainer: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.m, ...SHADOWS.medium, position: 'relative' },
    avatarText: { ...FONTS.heavy, fontSize: 40, color: '#FFF' },
    verifiedBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: COLORS.secondary, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: COLORS.surface },
    profileName: { ...FONTS.bold, fontSize: 24, color: COLORS.text, marginTop: 4 },
    profileEmail: { ...FONTS.medium, fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
    planBadge: { marginTop: SPACING.s, backgroundColor: COLORS.surfaceHighlight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
    planText: { fontSize: 12, ...FONTS.bold, color: COLORS.text },

    // Sections
    sectionHeader: { paddingHorizontal: SPACING.l, marginTop: SPACING.l, marginBottom: SPACING.s },
    sectionTitle: { fontSize: 13, ...FONTS.bold, color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
    section: { backgroundColor: COLORS.surface, marginHorizontal: SPACING.l, borderRadius: SIZES.borderRadius, padding: 8, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.small },
    menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8 },
    menuText: { flex: 1, marginLeft: SPACING.m, ...FONTS.medium, fontSize: 16, color: COLORS.text },
    menuValue: { ...FONTS.medium, fontSize: 14, color: COLORS.textSecondary, marginRight: 8 },
    iconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

    // Footer
    versionText: { textAlign: 'center', marginTop: SPACING.xl, marginBottom: SPACING.xl, color: COLORS.textMuted, fontSize: 12 },

    // Auth Styles
    backBtn: { position: 'absolute', top: 10, left: 24, zIndex: 10, padding: 8, backgroundColor: COLORS.surface, borderRadius: 12, ...SHADOWS.small },
    headerSection: { marginBottom: SPACING.xl, alignItems: "flex-start" },
    logoContainer: { width: 56, height: 56, borderRadius: 18, backgroundColor: COLORS.surfaceHighlight, alignItems: "center", justifyContent: "center", marginBottom: SPACING.l, borderWidth: 1, borderColor: COLORS.border },
    appName: { ...FONTS.heavy, fontSize: 24, color: COLORS.text, letterSpacing: -0.5, marginBottom: 8 },
    tagline: { fontSize: 32, fontWeight: "300", color: COLORS.text, lineHeight: 40, letterSpacing: -1 },
    taglineBold: { fontWeight: "800", color: COLORS.primary },
    formContainer: { gap: 20 },
    inputGroup: { gap: 8 },
    inputLabel: { fontSize: 14, fontWeight: "600", color: COLORS.text, marginLeft: 4 },
    input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 18, color: COLORS.text, fontSize: 16, ...SHADOWS.small },
    actionContainer: { marginTop: 10 },
    primaryButton: { backgroundColor: COLORS.primary, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", ...SHADOWS.medium },
    primaryButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", letterSpacing: 0.5 },
    divider: { flexDirection: "row", alignItems: "center", marginVertical: 20, height: 1, backgroundColor: COLORS.border },
    dividerLine: { flex: 1 },
    dividerText: { marginHorizontal: 10, color: COLORS.textMuted, fontSize: 12, fontWeight: "600" },
    secondaryButton: { alignItems: "center", paddingVertical: 10 },
    secondaryButtonText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "600" },

    // Modal Styles
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, minHeight: '40%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
    modalBody: { gap: 16 },
    helperText: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
    prefRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }
});
