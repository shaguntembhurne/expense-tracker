import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Switch,
  Animated,
  Dimensions,
  Platform,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';

// --- Configuration & Theme (Shared) ---
const COLORS = {
  background: '#0F172A', // Slate 900
  surface: '#1E293B',    // Slate 800
  surfaceHighlight: '#334155', // Slate 700
  primary: '#10B981',    // Emerald 500
  text: '#F8FAFC',       // Slate 50
  textMuted: '#94A3B8',  // Slate 400
  danger: '#EF4444',     // Red 500
  border: 'rgba(255, 255, 255, 0.05)',
};

const { width } = Dimensions.get('window');

// --- Helper Components ---

const SectionHeader = ({ title }: { title: string }) => (
  <Text style={styles.sectionTitle}>{title}</Text>
);

const SettingRow = ({ 
  label, 
  value, 
  onPress, 
  isToggle = false, 
  isEnabled = false, 
  onToggle 
}: { 
  label: string, 
  value?: string, 
  onPress?: () => void, 
  isToggle?: boolean, 
  isEnabled?: boolean, 
  onToggle?: (val: boolean) => void 
}) => (
  <TouchableOpacity 
    style={styles.settingRow} 
    activeOpacity={isToggle ? 1 : 0.7}
    onPress={isToggle ? undefined : onPress}
  >
    <Text style={styles.settingLabel}>{label}</Text>
    {isToggle ? (
      <Switch
        trackColor={{ false: COLORS.surfaceHighlight, true: 'rgba(16, 185, 129, 0.3)' }}
        thumbColor={isEnabled ? COLORS.primary : '#F4F3F4'}
        ios_backgroundColor={COLORS.surfaceHighlight}
        onValueChange={onToggle}
        value={isEnabled}
      />
    ) : (
      <View style={styles.valueContainer}>
        {value && <Text style={styles.settingValue}>{value}</Text>}
        <Text style={styles.chevron}>›</Text>
      </View>
    )}
  </TouchableOpacity>
);

const InfoField = ({ label, value }: { label: string, value: string }) => (
  <View style={styles.infoField}>
    <Text style={styles.infoLabel}>{label}</Text>
    <TextInput 
      style={styles.infoInput} 
      value={value} 
      editable={false} // Read-only for this demo
      placeholderTextColor={COLORS.textMuted}
    />
    <View style={styles.editIcon}>
      <Text style={{ color: COLORS.primary, fontSize: 12 }}>Edit</Text>
    </View>
  </View>
);

export default function ProfileScreen() {
  const router = useRouter();
  
  // State
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(true); // Visual toggle only

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          
          {/* 1. Profile Header */}
          <View style={styles.headerContainer}>
            <View style={styles.headerGlow} />
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarTextLarge}>AM</Text>
              <View style={styles.verifiedBadge}>
                <Text style={styles.checkmark}>✓</Text>
              </View>
            </View>
            <Text style={styles.userName}>Alex Morgan</Text>
            <Text style={styles.userEmail}>alex.morgan@example.com</Text>
            <View style={styles.planBadge}>
              <Text style={styles.planText}>PREMIUM MEMBER</Text>
            </View>
          </View>

          {/* 2. Personal Info Card */}
          <View style={styles.sectionContainer}>
            <SectionHeader title="Personal Information" />
            <View style={styles.card}>
              <InfoField label="Full Name" value="Alex Morgan" />
              <View style={styles.divider} />
              <InfoField label="Email Address" value="alex.morgan@example.com" />
              <View style={styles.divider} />
              <InfoField label="Phone" value="+1 (555) 019-2834" />
            </View>
          </View>

          {/* 3. Preferences */}
          <View style={styles.sectionContainer}>
            <SectionHeader title="Preferences" />
            <View style={styles.card}>
              <SettingRow 
                label="Dark Mode" 
                isToggle 
                isEnabled={darkModeEnabled} 
                onToggle={setDarkModeEnabled} 
              />
              <View style={styles.divider} />
              <SettingRow 
                label="Push Notifications" 
                isToggle 
                isEnabled={notificationsEnabled} 
                onToggle={setNotificationsEnabled} 
              />
              <View style={styles.divider} />
              <SettingRow 
                label="Primary Currency" 
                value="USD ($)" 
                onPress={() => {}} 
              />
              <View style={styles.divider} />
              <SettingRow 
                label="Language" 
                value="English (US)" 
                onPress={() => {}} 
              />
            </View>
          </View>

          {/* 4. Security & Account */}
          <View style={styles.sectionContainer}>
            <SectionHeader title="Security" />
            <View style={styles.card}>
              <SettingRow label="Change Password" onPress={() => {}} />
              <View style={styles.divider} />
              <SettingRow label="Two-Factor Authentication" value="Enabled" onPress={() => {}} />
            </View>
          </View>

          {/* Logout Action */}
          <TouchableOpacity 
            style={styles.logoutButton}
            activeOpacity={0.8}
            onPress={() => router.replace('/')} // Simulate logout
          >
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
          
          <Text style={styles.versionText}>Version 2.4.0 (Build 102)</Text>

        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },

  // Header Styles
  headerContainer: {
    alignItems: 'center',
    marginBottom: 32,
    position: 'relative',
    marginTop: 10,
  },
  headerGlow: {
    position: 'absolute',
    top: -40,
    width: 200,
    height: 200,
    backgroundColor: COLORS.primary,
    opacity: 0.1,
    borderRadius: 100,
    blurRadius: 40, // Note: blurRadius isn't standard in pure View style without image, but opacity helps simulate
  },
  avatarLarge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  avatarTextLarge: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.text,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.background,
  },
  checkmark: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: 16,
  },
  planBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  planText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },

  // Sections
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 12,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 16,
  },

  // Info Fields
  infoField: {
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 14,
    color: COLORS.textMuted,
    width: 100,
  },
  infoInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    padding: 0,
  },
  editIcon: {
    paddingLeft: 10,
  },

  // Settings Rows
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    minHeight: 56,
  },
  settingLabel: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingValue: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginRight: 8,
  },
  chevron: {
    fontSize: 20,
    color: COLORS.textMuted,
    fontWeight: '300',
    marginTop: -2,
  },

  // Footer Actions
  logoutButton: {
    marginTop: 8,
    marginBottom: 24,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  logoutText: {
    color: COLORS.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  versionText: {
    textAlign: 'center',
    color: COLORS.surfaceHighlight,
    fontSize: 12,
    marginBottom: 20,
  },
});