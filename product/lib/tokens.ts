// The design system's tokens: the one place a colour, a space, a corner or a size of type is written. The root layout
// turns them into CSS variables («--color-text»…); app/globals.css uses the variables alone (tests/design.test.ts holds
// that no colour is written there). The /design page shows them.

export const COLORS = {
  bg: "#f6f5f1",
  surface: "#ffffff",
  text: "#1c1e22",
  muted: "#585e68",
  line: "#d9d6cf",
  accent: "#1d5bb8",
  "accent-strong": "#174a96",
  "on-accent": "#ffffff",
  focus: "#7aa7e8",
  danger: "#a8251c",
  "danger-bg": "#fbeceb",
  new: "#1d5bb8",
  "new-bg": "#e4edfa",
  accepted: "#1b6e40",
  "accepted-bg": "#e1f2e7",
  closed: "#585e68",
  "closed-bg": "#ebe9e4",
} as const;

export const SPACE = { "1": "4px", "2": "8px", "3": "12px", "4": "16px", "5": "24px", "6": "32px", "7": "48px" } as const;

export const RADIUS = { small: "6px", large: "12px", round: "999px" } as const;

export const TEXT = { small: "0.875rem", body: "1rem", large: "1.25rem", title: "1.75rem" } as const;

export const FONT = `system-ui, "Segoe UI", "Noto Sans Arabic", "Geeza Pro", Tahoma, Arial, sans-serif`;

/** The tokens as one CSS rule on :root. */
export function tokensCss(): string {
  const lines = [
    ...Object.entries(COLORS).map(([k, v]) => `--color-${k}: ${v};`),
    ...Object.entries(SPACE).map(([k, v]) => `--space-${k}: ${v};`),
    ...Object.entries(RADIUS).map(([k, v]) => `--radius-${k}: ${v};`),
    ...Object.entries(TEXT).map(([k, v]) => `--text-${k}: ${v};`),
    `--font: ${FONT};`,
  ];
  return `:root{${lines.join("")}}`;
}
