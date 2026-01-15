import { Platform } from 'react-native';

export const COLORS = {
  // Brand - Professional Indigo
  primary: '#4F46E5', // Indigo 600
  primaryDark: '#4338CA', // Indigo 700
  secondary: '#10B981', // Emerald 500
  accent: '#10B981', // Emerald

  // Backgrounds - Clean White & Soft Slates
  background: '#FFFFFF', // Pure White
  surface: '#FFFFFF', // White cards
  surfaceHighlight: '#F8FAFC', // Slate 50
  surfaceLight: '#F1F5F9', // Slate 100

  // Text - High Contrast Slate
  text: '#0F172A', // Slate 900
  textSecondary: '#64748B', // Slate 500
  textMuted: '#94A3B8', // Slate 400
  textInverse: '#FFFFFF',

  // Status
  success: '#10B981',
  error: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',

  // Border
  border: '#E2E8F0', // Slate 200
  borderLight: '#F1F5F9', // Slate 100

  // Overlays
  overlay: 'rgba(15, 23, 42, 0.5)',
};

export const SPACING = {
  xxs: 2,
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
};

export const FONTS = {
  regular: { fontWeight: '400' as const },
  medium: { fontWeight: '500' as const },
  bold: { fontWeight: '600' as const }, // Slightly less heavy for modern look
  heavy: { fontWeight: '800' as const },
};

export const SIZES = {
  borderRadius: 16,
  borderRadiusSm: 8,
  borderRadiusLg: 24,
  icon: 24,
  iconSm: 16,
  iconLg: 32,
};

export const SHADOWS = {
  small: {
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
};
