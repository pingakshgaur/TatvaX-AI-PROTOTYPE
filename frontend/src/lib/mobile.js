// Phones and tablets: screen-size checks, vibration feedback, installing TatvaX as an app,
// the system share sheet, keeping the screen on during an assessment, and edge swipes.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { prefersReducedMotion } from "./prefs.js";

export const PHONE_QUERY = "(max-width: 760px)";
export const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia?.(query).matches);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return undefined;
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener?.("change", update);
    return () => list.removeEventListener?.("change", update);
  }, [query]);
  return Boolean(matches);
}

export const useIsPhone = () => useMediaQuery(PHONE_QUERY);

// Opened from the home screen (installed) rather than in a browser tab.
export function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export function isIOS() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

// ------------------------------------------------------------------ vibration

const HAPTICS_KEY = "tatvax.haptics";
const PATTERNS = {
  tap: 8,
  correct: [14, 40, 22],
  incorrect: [60, 50, 60],
  success: [20, 60, 20, 60, 40],
  warning: [30, 80, 30],
};

// Desktop Chrome has navigator.vibrate too, with nothing to vibrate; only offer it on touch screens.
export const canVibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
  && Boolean(window.matchMedia?.(TOUCH_QUERY).matches);

export function hapticsOn() {
  return readStorage(HAPTICS_KEY) !== "off";
}

export function setHaptics(on) {
  writeStorage(HAPTICS_KEY, on ? "on" : "off");
  if (on) vibrate("tap");
}

// A short buzz on phones that support it (Android; iPhones ignore vibrate). Silent when the
// learner turned vibration off or prefers reduced motion.
export function vibrate(kind = "tap") {
  if (!canVibrate || !hapticsOn()) return;
  if (prefersReducedMotion()) return;
  try { navigator.vibrate(PATTERNS[kind] ?? kind); } catch { /* not allowed before the first tap */ }
}

// ------------------------------------------------------------------ installing the app

// The browser offers installation once (beforeinstallprompt); keep that offer for the install button.
let deferredPrompt = null;
const installListeners = new Set();
const emitInstall = () => installListeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    emitInstall();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    emitInstall();
  });
}

function installSnapshot() {
  if (typeof window === "undefined" || isStandalone()) return "installed";
  if (deferredPrompt) return "available";
  // iPhones and iPads never fire beforeinstallprompt; they install from Safari's share menu.
  if (isIOS() && window.isSecureContext) return "ios";
  if (!window.isSecureContext) return "needs-https";
  return "unavailable";
}

export function useInstall() {
  const state = useSyncExternalStore((fn) => { installListeners.add(fn); return () => installListeners.delete(fn); }, installSnapshot);
  const install = async () => {
    if (!deferredPrompt) return false;
    const prompt = deferredPrompt;
    deferredPrompt = null;
    prompt.prompt();
    const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" }));
    emitInstall();
    return choice.outcome === "accepted";
  };
  return { state, install };
}

// ------------------------------------------------------------------ sharing

export const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

// The phone's share sheet (WhatsApp, Messages and so on). Returns "shared", "cancelled" or
// "unsupported", so callers can fall back to copying a link.
export async function share({ title, text, url }) {
  if (!canShare) return "unsupported";
  const data = { title, text, url: url && new URL(url, window.location.href).href };
  if (navigator.canShare && !navigator.canShare(data)) return "unsupported";
  try {
    await navigator.share(data);
    return "shared";
  } catch (err) {
    return err?.name === "AbortError" ? "cancelled" : "unsupported";
  }
}

// ------------------------------------------------------------------ keeping the screen on

// While active, the phone's screen stays on (during a timed assessment, for example).
// The browser drops the lock when the tab is hidden, so take it again when it comes back.
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return undefined;
    let lock = null;
    let live = true;
    const take = async () => {
      if (document.visibilityState !== "visible" || lock) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => { lock = null; });
        if (!live) lock.release().catch(() => {});
      } catch { /* refused, for example in power saving mode */ }
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", take);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

// ------------------------------------------------------------------ the on-screen keyboard

// Adds "keyboard-open" to <html> while someone types on a touch screen, so the bottom tab bar
// can step aside and leave the space to the text box.
export function watchKeyboard() {
  if (typeof window === "undefined") return () => {};
  const root = document.documentElement;
  const editable = (el) => el && (el.isContentEditable || (el.tagName === "TEXTAREA")
    || (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes(el.type)));
  let timer = 0;
  // Deferred a moment: moving from one text box to the next fires focusout before focusin.
  const update = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const touch = window.matchMedia?.(TOUCH_QUERY).matches; // checked each time: a tablet can gain a keyboard
      root.classList.toggle("keyboard-open", Boolean(touch && editable(document.activeElement)));
      // iOS keeps the layout height and covers it with the keyboard; tell CSS how much is hidden.
      const vv = window.visualViewport;
      const hidden = touch && vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      root.style.setProperty("--keyboard-inset", `${Math.round(hidden)}px`);
    }, 30);
  };
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", update);
  window.visualViewport?.addEventListener("resize", update);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("focusin", update);
    document.removeEventListener("focusout", update);
    window.visualViewport?.removeEventListener("resize", update);
    root.classList.remove("keyboard-open");
  };
}

// ------------------------------------------------------------------ swipes

// Horizontal swipes on an element: onSwipe("left" | "right", startX). Mostly-vertical moves
// are left alone, so scrolling still works. Ignores swipes that begin on sliders and text boxes.
export function useSwipe(ref, onSwipe, { threshold = 60, enabled = true } = {}) {
  const handler = useRef(onSwipe);
  handler.current = onSwipe;
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    let start = null;
    const down = (e) => {
      if (e.touches.length !== 1 || e.target.closest?.("input, textarea, [contenteditable], .no-swipe, .table-wrap, pre, .katex-display")) {
        start = null;
        return;
      }
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    };
    const up = (e) => {
      if (!start) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const quick = Date.now() - start.t < 600;
      if (quick && Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.6) handler.current(dx < 0 ? "left" : "right", start.x);
      start = null;
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchend", up);
    };
  }, [ref, threshold, enabled]);
}
