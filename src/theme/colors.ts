import { FONT_FAMILY } from './fonts';

// Tarsi Refined Surface & Typographic Tokens (Module 2269)
export { FONT_FAMILY };
export const Colors = {
  light: {
    background: "#F8FAF9",
    surface0: "#F8FAF9",
    surface1: "#FFFFFF",
    surface2: "#F0F4F2",
    card: "#FFFFFF",
    cardBorder: "#E2E8E5",
    primary: "#508A59",
    primaryLight: "#3D6B44",
    primaryPressed: "#3E6E46",
    primarySoft: "#508A591A",
    accent: "#508A59",
    accentSoft: "#508A591A",
    text: "#111827",
    textSecondary: "#4B5563",
    textMuted: "#9CA3AF",
    placeholder: "#9CA3AF",
    success: "#508A59",
    successSoft: "#508A591A",
    danger: "#EF4444",
    dangerText: "#B91C1C",
    dangerSurface: "#FEE2E2",
    dangerSoft: "#FEE2E2",
    info: "#0284C7",
    warning: "#F59E0B",
    warningSoft: "#FEF3C7",
    tabBar: "#FFFFFF",
    tabInactive: "#6B7280",
    divider: "#E5E7EB",
    shadow: "#000000"
  },
  dark: {
    background: "#0B0F0E", // Surface 0: Deep OLED canvas
    surface0: "#0B0F0E",
    surface1: "#151C1A",   // Surface 1: Cards & containers (improved contrast)
    surface2: "#1D2724",   // Surface 2: Elevated modals & chips
    card: "#151C1A",
    cardBorder: "#24322E",
    cardBorderFocus: "#508A59",
    primary: "#508A59",
    primaryLight: "#74B87E",
    primaryPressed: "#43794B",
    primarySoft: "#508A5930",
    accent: "#508A59",
    accentSoft: "#508A5930",
    text: "#F9FAFB",
    textSecondary: "#9EADA8",
    textMuted: "#5C6E67",
    placeholder: "#7C8E88",
    success: "#508A59",
    successSoft: "#508A5925",
    danger: "#F87171",
    dangerText: "#FCA5A5",
    dangerSurface: "#3A181A",
    dangerSoft: "#451A1A",
    info: "#7DD3FC",
    warning: "#FBBF24",
    warningSoft: "#451A03",
    tabBar: "#151C1A",
    tabInactive: "#768782",
    divider: "#1F2B27",
    shadow: "#000000"
  }
};

export const theme = Colors.dark;

export const typography = {
  metricHero: {
    fontFamily: FONT_FAMILY,
    fontSize: 34,
    lineHeight: 42,
    fontWeight: '800' as const,
    letterSpacing: -0.8,
  },
  title1: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800' as const,
    letterSpacing: -0.4,
  },
  title2: {
    fontFamily: FONT_FAMILY,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  headline: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
  },
  subheadline: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as const,
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500' as const,
  },
  footnote: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
  },
  caption: {
    fontFamily: FONT_FAMILY,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700' as const,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
  },
  micro: {
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700' as const,
  },
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

