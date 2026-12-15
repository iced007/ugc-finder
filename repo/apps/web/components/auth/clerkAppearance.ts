// Brand tokens (docs/v2/brand.md) for Clerk's screens. 2.75rem is the 44px tap target.
const tapTarget = { minHeight: "2.75rem" };
const flat = { backgroundImage: "none", boxShadow: "none" };
const bordered = { border: "1px solid var(--color-line)", boxShadow: "none" };
const link = { color: "var(--color-accent-ink)" };

export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--color-primary)",
    colorForeground: "var(--color-ink)",
    colorMutedForeground: "var(--color-ink-soft)",
    colorBackground: "var(--color-card)",
    colorInput: "var(--color-paper)",
    colorInputForeground: "var(--color-ink)",
    colorDanger: "var(--color-danger)",
    borderRadius: "var(--radius-control)",
    fontFamily: "var(--font-sans)",
  },
  elements: {
    rootBox: { width: "100%", maxWidth: "25rem" },
    cardBox: {
      width: "100%",
      maxWidth: "100%",
      border: "1px solid var(--color-line)",
      borderRadius: "var(--radius-card)",
      boxShadow: "var(--shadow-card)",
    },
    card: { boxShadow: "none", border: "none" },
    headerTitle: {
      fontFamily: "var(--font-display)",
      fontSize: "1.5rem",
      fontWeight: 800,
      letterSpacing: "-0.02em",
    },
    // brand.md: no gradients, and no arrow on a form submit.
    formButtonPrimary: {
      ...tapTarget,
      ...flat,
      fontSize: "0.9375rem",
      "&::after": { display: "none" },
    },
    buttonArrowIcon: { display: "none" },
    formFieldInput: { ...tapTarget, ...bordered },
    socialButtonsBlockButton: { ...tapTarget, ...bordered },
    socialButtonsIconButton: { ...tapTarget, ...bordered },
    footer: { background: "var(--color-card)" },
    footerAction: { alignItems: "center" },
    otpCodeFieldInput: { height: "2.75rem" },
    formFieldInputShowPasswordButton: { ...tapTarget, minWidth: "2.75rem" },
    footerActionLink: {
      ...link,
      ...tapTarget,
      display: "inline-flex",
      alignItems: "center",
    },
    formFieldAction: link,
  },
};
