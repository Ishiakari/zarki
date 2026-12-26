import { FONT_FAMILY } from './fonts';

// Zarki Native Monochrome Palette (Zinc / OLED neutral surfaces with calm semantic accents)
export { FONT_FAMILY };

export const Colors = {
  light: {
    background: "#FAFAFA",
    surface0: "#FAFAFA",
    surface1: "#FFFFFF",
    surface2: "#F4F4F5",
    card: "#FFFFFF",
    cardBorder: "#E4E4E7",
    cardBorderFocus: "#18181B",
    primary: "#18181B",
    primaryLight: "#3F3F46",
    primaryPressed: "#27272A",
    primarySoft: "#18181B12",
    accent: "#18181B",
    accentSoft: "#18181B12",
    text: "#09090B",
    textSecondary: "#52525B",
    textMuted: "#A1A1AA",
    placeholder: "#A1A1AA",
    success: "#2F8F63",
    successSoft: "#2F8F6318",
    danger: "#D64545",
    dangerText: "#B91C1C",
    dangerSurface: "#FEE2E2",
    dangerSoft: "#FEE2E2",
    info: "#52525B",
    warning: "#B88635",
    warningSoft: "#FEF3C7",
    tabBar: "#FFFFFF",
    tabInactive: "#71717A",
    divider: "#E4E4E7",
    shadow: "#000000",
  },
  dark: {
    background: "#09090B",   // Surface 0: Calm OLED neutral near-black
    surface0: "#09090B",
    surface1: "#141416",     // Surface 1: Native dark charcoal cards
    surface2: "#1F1F23",     // Surface 2: Elevated chips, pills, keypad keys
    card: "#141416",
    cardBorder: "#27272B",
    cardBorderFocus: "#A1A1AA",
    primary: "#3F3F46",      // Graphite primary (10.3:1 contrast with #FFFFFF)
    primaryLight: "#E4E4E7", // Crisp silver-white for icons & highlights
    primaryPressed: "#52525B",
    primarySoft: "#FFFFFF14", // Subtle 8% white glass tint
    accent: "#3F3F46",
    accentSoft: "#FFFFFF14",
    text: "#F4F4F5",         // Soft off-white (easy on eyes)
    textSecondary: "#A1A1AA",
    textMuted: "#71717A",
    placeholder: "#71717A",
    success: "#5EBA8A",      // Desaturated calm sage-emerald for positive cashflow
    successSoft: "#17261F",
    danger: "#E07070",       // Desaturated calm coral for expenses/debts
    dangerText: "#F2A3A3",
    dangerSurface: "#28191B",
    dangerSoft: "#28191B",
    info: "#D4D4D8",         // Neutral silver
    warning: "#D4A759",      // Muted warm sand
    warningSoft: "#2B2416",
    tabBar: "#141416",
    tabInactive: "#71717A",
    divider: "#222226",
    shadow: "#000000",
  },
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
