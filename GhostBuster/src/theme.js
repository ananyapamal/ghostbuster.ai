/**
 * GhostBuster design tokens: calm and editorial, warm off-white surfaces, charcoal-navy ink,
 * muted indigo actions and soft lavender highlights.
 *
 * Fonts (loaded in index.html):
 *   Wix Madefor Display: page titles, headings, metric figures
 *   Instrument Sans:     body copy, labels, navigation, table cells
 *   Spline Sans Mono:    timestamps, shortcuts, quantitative metadata
 */
const FONT_DISPLAY = '"Wix Madefor Display", "Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif'
const FONT_SANS = '"Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif'
const FONT_MONO = '"Spline Sans Mono", ui-monospace, "SF Mono", Menlo, monospace'

export const font = {
  sans: FONT_SANS,
  h1: FONT_DISPLAY,
  h2: FONT_DISPLAY,
  display: FONT_DISPLAY,
  body: FONT_SANS,
  mono: FONT_MONO,
}

/** Primary accent: muted indigo (light theme). Kept under the old export names for existing imports. */
export const accentNeon = "#3D35B5"

/** Indigo #3D35B5 at the given alpha */
export function neonAlpha(a) {
  return `rgba(61, 53, 181, ${a})`
}

export const COLOR_SCHEMES = ["light", "dark"]

const SHARED = {
  "--gb-font-sans": FONT_SANS,
  "--gb-font-body": FONT_SANS,
  "--gb-font-display": FONT_DISPLAY,
  "--gb-font-mono": FONT_MONO,
  // Shapes: buttons/inputs 10, cards 12/16, pills full
  "--gb-radius-sm": "6px",
  "--gb-radius-md": "10px",
  "--gb-radius-lg": "12px",
  "--gb-radius-xl": "16px",
  "--gb-radius-full": "9999px",
  "--gb-glass-blur": "0px",
  // Motion
  "--gb-ease-state": "ease-out",
  "--gb-ease-enter": "cubic-bezier(0.2, 0, 0, 1)",
  "--gb-dur-state": "120ms",
  "--gb-dur-enter": "220ms",
}

const LIGHT_VARS = {
  ...SHARED,
  // Surfaces: white cards on warm off-white canvas
  "--gb-bg": "#FAF9F6",
  "--gb-bg-deep": "#F4F2ED",
  "--gb-bg-sky": "#FAF9F6",
  "--gb-bg-mist": "#F5F3EE",
  "--gb-bg-canvas": "#FAF9F6",
  "--gb-bg-elevated": "#FFFFFF",
  "--gb-bg-panel": "#FFFFFF",
  "--gb-bg-input": "#FFFFFF",
  "--gb-bg-card-start": "#FFFFFF",
  "--gb-bg-card-end": "#FFFFFF",
  "--gb-overlay": "rgba(22, 27, 46, 0.32)",
  "--gb-header-bg": "#FAF9F6",
  "--gb-divider": "#E2DFD7",
  "--gb-divider-subtle": "#EFECE5",
  // Ink: charcoal-navy primary, slate-navy secondary
  "--gb-text": "#161B2E",
  "--gb-text-strong": "#161B2E",
  "--gb-text-secondary": "#4B5268",
  "--gb-text-subtle": "#4B5268",
  "--gb-text-muted": "#5E6479",
  "--gb-text-faint": "#72788D",
  "--gb-text-dim": "#8A90A6",
  // Hairline borders
  "--gb-border": "#E2DFD7",
  "--gb-border-subtle": "#EAE7E0",
  "--gb-border-strong": "#D6D2C8",
  "--gb-surface-hover": "#F5F3EE",
  "--gb-surface-muted": "#F5F3EE",
  "--gb-surface-active": "#EFECE5",
  // Muted indigo actions, soft lavender highlights
  "--gb-accent": "#3D35B5",
  "--gb-accent-bright": "#3D35B5",
  "--gb-accent-hover": "#342DA0",
  "--gb-accent-muted": "#58579B",
  "--gb-accent-soft": "#F2EFFF",
  "--gb-accent-border": "#E2DFFF",
  "--gb-accent-glow": "rgba(61, 53, 181, 0.18)",
  "--gb-accent-text-on": "#FFFFFF",
  "--gb-lavender": "#8B89D2",
  "--gb-lavender-soft": "#F2EFFF",
  "--gb-lavender-border": "#E2DFFF",
  "--gb-on-lavender": "#3A3778",
  "--gb-focus-ring": "0 0 0 3px rgba(61, 53, 181, 0.22)",
  // Logo in indigo + lavender
  "--gb-logo-stroke": "#3D35B5",
  "--gb-logo-fill": "#F2EFFF",
  "--gb-logo-ghost": "#FFFFFF",
  "--gb-logo-ghost-stroke": "#3D35B5",
  "--gb-logo-ghost-feature": "#161B2E",
  "--gb-logo-envelope": "#8B89D2",
  "--gb-logo-envelope-deep": "#58579B",
  // Status: emerald / amber / rose, only for relationship health and due dates
  "--gb-success": "#1F7A53",
  "--gb-success-soft": "#E8F5EE",
  "--gb-warning": "#9A5B13",
  "--gb-warning-soft": "#FDF3E6",
  "--gb-danger": "#BA1A1A",
  "--gb-danger-soft": "#FFDAD6",
  // Elevation: tonal layering, hairline borders, whisper-soft shadows
  "--gb-shadow-card": "0 1px 3px rgba(22, 27, 46, 0.04), 0 4px 12px rgba(22, 27, 46, 0.03)",
  "--gb-shadow-float": "0 4px 12px rgba(22, 27, 46, 0.06), 0 12px 32px rgba(22, 27, 46, 0.08)",
  "--gb-shadow-panel": "0 1px 3px rgba(22, 27, 46, 0.04), 0 4px 12px rgba(22, 27, 46, 0.03)",
  "--gb-shadow-accent": "none",
  "--gb-inset-highlight": "none",
}

const DARK_VARS = {
  ...SHARED,
  "--gb-bg": "#131520",
  "--gb-bg-deep": "#10121B",
  "--gb-bg-sky": "#131520",
  "--gb-bg-mist": "#191C2A",
  "--gb-bg-canvas": "#131520",
  "--gb-bg-elevated": "#1F2333",
  "--gb-bg-panel": "#191C2A",
  "--gb-bg-input": "#191C2A",
  "--gb-bg-card-start": "#191C2A",
  "--gb-bg-card-end": "#191C2A",
  "--gb-overlay": "rgba(0, 0, 0, 0.6)",
  "--gb-header-bg": "#131520",
  "--gb-divider": "#2F3448",
  "--gb-divider-subtle": "#272B3E",
  "--gb-text": "#ECEDF4",
  "--gb-text-strong": "#ECEDF4",
  "--gb-text-secondary": "#B8BDD0",
  "--gb-text-subtle": "#B8BDD0",
  "--gb-text-muted": "#A0A6BA",
  "--gb-text-faint": "#8A90A6",
  "--gb-text-dim": "#72788D",
  "--gb-border": "#2F3448",
  "--gb-border-subtle": "#272B3E",
  "--gb-border-strong": "#3A4058",
  "--gb-surface-hover": "#1F2333",
  "--gb-surface-muted": "#1F2333",
  "--gb-surface-active": "#272B3E",
  "--gb-accent": "#C3C0FF",
  "--gb-accent-bright": "#C3C0FF",
  "--gb-accent-hover": "#D4D2FF",
  "--gb-accent-muted": "#C3C0FF",
  "--gb-accent-soft": "#2A2758",
  "--gb-accent-border": "#413F82",
  "--gb-accent-glow": "rgba(195, 192, 255, 0.2)",
  "--gb-accent-text-on": "#1D00A5",
  "--gb-lavender": "#8B89D2",
  "--gb-lavender-soft": "#2A2758",
  "--gb-lavender-border": "#413F82",
  "--gb-on-lavender": "#E2DFFF",
  "--gb-focus-ring": "0 0 0 3px rgba(195, 192, 255, 0.3)",
  "--gb-logo-stroke": "#C3C0FF",
  "--gb-logo-fill": "#2A2758",
  "--gb-logo-ghost": "#ECEDF4",
  "--gb-logo-ghost-stroke": "#C3C0FF",
  "--gb-logo-ghost-feature": "#131520",
  "--gb-logo-envelope": "#8B89D2",
  "--gb-logo-envelope-deep": "#58579B",
  "--gb-success": "#6FD3A2",
  "--gb-success-soft": "#173B2B",
  "--gb-warning": "#F2B66D",
  "--gb-warning-soft": "#3D2A12",
  "--gb-danger": "#FFB4AB",
  "--gb-danger-soft": "#4A1512",
  "--gb-shadow-card": "0 1px 3px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.2)",
  "--gb-shadow-float": "0 4px 12px rgba(0, 0, 0, 0.35), 0 12px 32px rgba(0, 0, 0, 0.35)",
  "--gb-shadow-panel": "0 1px 3px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.2)",
  "--gb-shadow-accent": "none",
  "--gb-inset-highlight": "none",
}

export const THEME_VARS = {
  dark: DARK_VARS,
  light: LIGHT_VARS,
}

export function applyTheme(colorScheme = "light") {
  const mode = COLOR_SCHEMES.includes(colorScheme) ? colorScheme : "light"
  const root = document.documentElement
  root.dataset.theme = mode
  root.style.colorScheme = mode === "light" ? "light" : "dark"
  const vars = THEME_VARS[mode]
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value)
  }
}