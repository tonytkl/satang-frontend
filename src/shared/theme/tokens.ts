import type { ViewStyle } from "react-native";

export const palette = {
  midnight: "#1c3144",
  moss: "#596f62",
  grass: "#7ea16b",
  sprout: "#c3d898",
  berry: "#70161e",
  white: "#ffffff",
  ink: "#17212b",
  mist: "#f5f7f2",
  stone: "#e3e8df",
  muted: "#87928a",
} as const;

export const colors = {
  primary: palette.midnight,
  secondary: palette.moss,
  accent: palette.grass,
  highlight: palette.sprout,
  danger: palette.berry,
  background: palette.mist,
  surface: palette.white,
  surfaceMuted: "#edf1e9",
  text: palette.midnight,
  textSecondary: palette.moss,
  textMuted: palette.muted,
  border: palette.stone,
  backdrop: "rgba(28, 49, 68, 0.35)",
  onPrimary: palette.white,
  onAccent: palette.midnight,
  success: palette.grass,
  warning: "#a56726",
  disabled: "#b7c0b7",
} as const;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  "6xl": 64,
} as const;

export const padding = {
  screenHorizontal: spacing.xl,
  screenVertical: spacing["2xl"],
  card: spacing.lg,
  compact: spacing.md,
  controlHorizontal: spacing.lg,
  controlVertical: spacing.md,
} as const;

export const layout = {
  contentMaxWidth: 560,
  sectionGap: spacing["2xl"],
  itemGap: spacing.md,
  inlineGap: spacing.sm,
} as const;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const iconSizes = {
  xs: 18,
  sm: 20,
  md: 22,
  lg: 24,
  xl: 28,
  "2xl": 32,
  "3xl": 36,
} as const;

export const typography = {
  fontFamily: {
    heading: {
      medium: "Montserrat_500Medium",
      semibold: "Montserrat_600SemiBold",
      bold: "Montserrat_700Bold",
    },
    body: {
      regular: "Roboto_400Regular",
      medium: "Roboto_500Medium",
      semibold: "Roboto_600SemiBold",
      bold: "Roboto_700Bold",
    },
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    "2xl": 24,
    "3xl": 30,
    "4xl": 36,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.7,
  },
  fontWeight: {
    regular: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },
  letterSpacing: {
    tight: -0.3,
    normal: 0,
    wide: 0.4,
  },
} as const;

export const borderWidths = {
  hairline: 0.5,
  thin: 1,
  thick: 2,
} as const;

type ShadowToken = Pick<
  ViewStyle,
  "shadowColor" | "shadowOffset" | "shadowOpacity" | "shadowRadius" | "elevation"
>;

export const shadows = {
  sm: {
    shadowColor: palette.midnight,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: palette.midnight,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
} satisfies Record<string, ShadowToken>;

export const designTokens = {
  palette,
  colors,
  spacing,
  padding,
  layout,
  radii,
  iconSizes,
  typography,
  borderWidths,
  shadows,
} as const;
