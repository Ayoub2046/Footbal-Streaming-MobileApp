export interface ThemeColors {
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderAccent: string;
  primary: string;
  primaryLight: string;
  accentBlue: string;
  accentPink: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  success: string;
  warning: string;
  live: string;
  gold: string;
  overlayDark: string;
  tabBar: string;
  inputBg: string;
}

export const DARK_COLORS: ThemeColors = {
  background: '#080B18',
  backgroundSecondary: '#11162A',
  surface: '#171D35',
  surfaceElevated: '#1F2747',
  border: 'rgba(255, 255, 255, 0.08)',
  borderAccent: 'rgba(124, 58, 237, 0.45)',
  primary: '#7C3AED',
  primaryLight: '#9F67FF',
  accentBlue: '#2563EB',
  accentPink: '#C026D3',
  text: '#FFFFFF',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  success: '#22C55E',
  warning: '#F59E0B',
  live: '#EF4444',
  gold: '#FBBF24',
  overlayDark: 'rgba(8, 11, 24, 0.78)',
  tabBar: '#0D1122',
  inputBg: 'rgba(23, 29, 53, 0.85)',
};

export const LIGHT_COLORS: ThemeColors = {
  background: '#F4F6FB',
  backgroundSecondary: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceElevated: '#EBF0FA',
  border: 'rgba(17, 22, 42, 0.09)',
  borderAccent: 'rgba(124, 58, 237, 0.35)',
  primary: '#7C3AED',
  primaryLight: '#8B5CF6',
  accentBlue: '#2563EB',
  accentPink: '#C026D3',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  success: '#16A34A',
  warning: '#D97706',
  live: '#DC2626',
  gold: '#D97706',
  overlayDark: 'rgba(15, 23, 42, 0.65)',
  tabBar: '#FFFFFF',
  inputBg: '#F1F5F9',
};

export const GRADIENTS = {
  primaryButton: ['#7C3AED', '#6D28D9', '#2563EB'] as const,
  accentPurple: ['#9333EA', '#7C3AED'] as const,
  heroOverlay: ['rgba(8,11,24,0.1)', 'rgba(8,11,24,0.55)', '#080B18'] as const,
  posterOverlay: ['transparent', 'rgba(8,11,24,0.35)', 'rgba(8,11,24,0.95)'] as const,
  cardGlow: ['rgba(124, 58, 237, 0.24)', 'rgba(37, 99, 235, 0.14)'] as const,
  brandMark: ['#C026D3', '#7C3AED', '#2563EB'] as const,
  freeBanner: ['#1E1B4B', '#31105E', '#172554'] as const,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  heroTitle: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5, lineHeight: 34 },
  h1: { fontSize: 24, fontWeight: '700' as const, letterSpacing: -0.3, lineHeight: 30 },
  h2: { fontSize: 20, fontWeight: '700' as const, letterSpacing: -0.2, lineHeight: 26 },
  h3: { fontSize: 17, fontWeight: '700' as const, lineHeight: 22 },
  subtitle: { fontSize: 15, fontWeight: '600' as const, lineHeight: 20 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyMedium: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  micro: { fontSize: 10, fontWeight: '700' as const, letterSpacing: 0.6, lineHeight: 14 },
} as const;
