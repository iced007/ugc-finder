// Tokens copied from docs/v2/brand.md ("Colour", "Typography", "Shape, spacing and depth").
export const colors = {
  canvas: "#FAF8F5",
  sand: "#F3EFEA",
  card: "#FFFFFF",
  ink: "#1B1A33",
  inkSoft: "#5B5870",
  muted: "#7A778C",
  line: "#E7E2DC",
  primary: "#24366B",
  primarySoft: "#E6EAF4",
  highlight: "#F0C879",
  live: "#C2185B",
  liveSoft: "#F8E1EA",
  field: "#7A778C",
  // From the iOS design canvas (Tokens board). Each text colour passes 4.5:1 on its soft ground.
  primaryFill: "#24366B",
  done: "#2F6B47",
  doneSoft: "#E1EEE4",
  attention: "#8A4B08",
  attentionSoft: "#F6E7C8",
  progress: "#2A5DA8",
  progressSoft: "#E2EAF6",
  danger: "#A1251B",
  dangerSoft: "#F6DCD7",
  /** Done order steps on the timeline. */
  thread: "#B3261E",
  /** Segmented control ground. */
  segment: "#ECE7DD",
  // Night screens (Welcome, Matched), from brand.md's rickshaw colours.
  night: "#1B1A33",
  marigold: "#F2B705",
  pinkLight: "#F48FB1",
  teal: "#00796B",
} as const;

// Font families as loaded in app/_layout.tsx. iOS cannot pick a weight inside a loaded
// family, so each weight is its own family: set the family for the weight you want.
// Styles keep fontWeight too, so the system font still has the right weight if loading fails.
export const fonts = {
  title: "PlusJakartaSans_700Bold",
  titleHeavy: "PlusJakartaSans_800ExtraBold",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

// Size and line height in points; families and weights from brand.md ("Typography").
// Titles use Plus Jakarta Sans with -0.02em letter spacing, everything else Inter.
export const type = {
  // The iOS large title size.
  h1: { fontSize: 34, lineHeight: 41, fontWeight: "700", fontFamily: fonts.title, letterSpacing: -0.7 },
  h2: { fontSize: 24, lineHeight: 28, fontWeight: "700", fontFamily: fonts.title, letterSpacing: -0.5 },
  h3: { fontSize: 20, lineHeight: 26, fontWeight: "700", fontFamily: fonts.title, letterSpacing: -0.4 },
  lead: { fontSize: 18, lineHeight: 29, fontWeight: "400", fontFamily: fonts.regular },
  body: { fontSize: 16, lineHeight: 26, fontWeight: "400", fontFamily: fonts.regular },
  label: { fontSize: 14, lineHeight: 20, fontWeight: "500", fontFamily: fonts.medium },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500", fontFamily: fonts.medium },
  button: { fontSize: 16, lineHeight: 24, fontWeight: "600", fontFamily: fonts.semibold },
} as const;

export const spacing = { gutter: 20, card: 16, tap: 44, cta: 48 } as const;

export const radius = { control: 10, button: 12, card: 16 } as const;
