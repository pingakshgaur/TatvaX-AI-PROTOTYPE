// Device preferences from Settings > Display & sound and Learning: text size, reduced motion,
// reading answers aloud, and the daily to-do reminder. Kept in this browser (like the theme), so a
// shared school computer can be set up for one class without touching anyone's account.

const KEYS = { textSize: "tatvax.textsize", reduceMotion: "tatvax.motion", autoRead: "tatvax.autoread", reminders: "tatvax.reminders" };
export const PREF_KEYS = Object.values(KEYS);

export const TEXT_SIZES = ["small", "normal", "large", "larger"];

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent("tatvax-prefs"));
}

export const getPrefs = () => ({
  textSize: TEXT_SIZES.includes(read(KEYS.textSize)) ? read(KEYS.textSize) : "normal",
  reduceMotion: read(KEYS.reduceMotion) === "reduce",
  autoRead: read(KEYS.autoRead) === "on",
  reminders: read(KEYS.reminders) !== "off",
});

// Reduced motion: the device's own setting, or the one in TatvaX.
export function prefersReducedMotion() {
  return getPrefs().reduceMotion || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export function applyPrefs() {
  const { textSize, reduceMotion } = getPrefs();
  const root = document.documentElement;
  TEXT_SIZES.forEach((size) => root.classList.toggle(`text-${size}`, size === textSize && size !== "normal"));
  root.classList.toggle("reduce-motion", reduceMotion);
}

export function setPref(name, value) {
  const stored = {
    textSize: value,
    reduceMotion: value ? "reduce" : "full",
    autoRead: value ? "on" : "off",
    reminders: value ? "on" : "off",
  }[name];
  write(KEYS[name], stored);
  applyPrefs();
}
