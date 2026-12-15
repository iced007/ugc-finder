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
} as const;

// Size and line height in points. Plus Jakarta Sans and Inter are not bundled yet,
// so text uses the system font.
export const type = {
  h1: { fontSize: 32, lineHeight: 35, fontWeight: "700" },
  h2: { fontSize: 24, lineHeight: 28, fontWeight: "700" },
  h3: { fontSize: 20, lineHeight: 26, fontWeight: "700" },
  lead: { fontSize: 18, lineHeight: 29, fontWeight: "400" },
  body: { fontSize: 16, lineHeight: 26, fontWeight: "400" },
  label: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  button: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
} as const;

export const spacing = { gutter: 20, card: 16, tap: 44, cta: 48 } as const;

export const radius = { control: 10, card: 16 } as const;
