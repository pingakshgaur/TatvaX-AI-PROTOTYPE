// Profile colours a person can pick in Settings > Profile (the server keeps the key).
// No choice keeps the original teal-to-indigo gradient.
export const AVATAR_COLORS = {
  teal: "var(--c-teal)",
  indigo: "var(--c-indigo)",
  saffron: "var(--c-saffron)",
  coral: "var(--c-coral)",
  plum: "var(--c-plum)",
  leaf: "var(--c-leaf)",
  sky: "#0ea5e9",
  slate: "#64748b",
};

export const avatarBackground = (key) => AVATAR_COLORS[key] || null;
