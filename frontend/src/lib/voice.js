// Voice input and read-aloud. Voice input uses the browser's own speech recognition (Web Speech
// API) where it works, and otherwise records on the device and lets the TatvaX server turn the
// recording into text (/api/stt): Brave and Firefox have no working speech recognition, and
// Chrome's needs Google's servers. Read-aloud uses a browser voice when one exists for the
// language, otherwise server-side gTTS audio.
import { api } from "./api.js";

const Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const AudioCtx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
const ENGINE_KEY = "tatvax.voice-engine"; // session storage: "server" once the browser's engine failed

export const canListen = Boolean(Recognition) || Boolean(AudioCtx && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia);

// Why voice input can't start here, or null when it can: "insecure" (phones only allow the
// microphone on https addresses) or "unsupported".
export function voiceProblem(app) {
  if (typeof window === "undefined") return "unsupported";
  if (!window.isSecureContext) return "insecure";
  const canRecord = Boolean(AudioCtx && navigator.mediaDevices?.getUserMedia);
  if (!Recognition && !(app?.server_speech && canRecord)) return "unsupported";
  return null;
}

// The https form of the current address: with python run.py --lan the same port answers both.
export function secureAddress() {
  return `https://${window.location.host}${window.location.pathname}${window.location.search}`;
}

// A toast explaining what to do when voice input can't start.
export function explainVoiceProblem(problem, { app, notify, unsupported }) {
  if (problem === "insecure") {
    notify("Voice input needs the secure (https) address", {
      kind: "error",
      duration: 14000,
      detail: app?.lan_https
        ? "The phone warns once that the connection isn't private: tap Advanced, then Proceed. Or use the microphone on your keyboard."
        : "Ask whoever runs TatvaX to start it with: python run.py --lan. Until then, the microphone on your keyboard works.",
      action: app?.lan_https ? { label: "Open secure address", onClick: () => window.location.assign(secureAddress()) } : null,
    });
  } else {
    notify(unsupported, { kind: "error", duration: 7000, detail: "Tip: the microphone on your phone's keyboard works too." });
  }
}

function preferServer(app) {
  if (!app?.server_speech) return false;
  if (!Recognition) return true;
  if (typeof navigator !== "undefined" && navigator.brave) return true; // Brave's speech recognition never answers
  try { return sessionStorage.getItem(ENGINE_KEY) === "server"; } catch { return false; }
}

function useServerFromNowOn() {
  try { sessionStorage.setItem(ENGINE_KEY, "server"); } catch { /* storage unavailable */ }
}

// Start listening. Calls onInterim(text) while words arrive (browser engine only), onFinal(text)
// with what was said, onError(code) and finally onEnd(). Returns a function that stops listening
// (what was heard so far is still used). Pass { app, language } so the server engine can be used.
export function listen(locale, { app, language, onInterim, onFinal, onEnd, onError } = {}) {
  if (preferServer(app)) return listenOnServer(language || locale.split("-")[0], { onFinal, onEnd, onError });
  if (!Recognition) throw new Error("unsupported");
  const recognition = new Recognition();
  recognition.lang = locale;
  recognition.interimResults = true;
  recognition.continuous = false;

  let finalText = "";
  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    onInterim?.(finalText + interim);
  };
  recognition.onerror = (event) => {
    // The browser's speech service is missing or unreachable: use the server's from now on.
    if (["network", "service-not-allowed", "language-not-supported"].includes(event.error) && app?.server_speech) {
      useServerFromNowOn();
      onError?.("switched");
      return;
    }
    onError?.(event.error);
  };
  recognition.onend = () => {
    if (finalText.trim()) onFinal?.(finalText.trim());
    onEnd?.();
  };
  recognition.start();
  return () => recognition.stop();
}

// ------------------------------------------------------------------ recording for the server

const TARGET_RATE = 16000;
const MAX_SECONDS = 15;

// Float samples at the device's rate -> 16 kHz 16-bit PCM, averaging the samples that fall into
// each output sample (a simple low-pass while downsampling).
export function toPcm16(chunks, rate) {
  const length = chunks.reduce((n, c) => n + c.length, 0);
  const ratio = rate / TARGET_RATE;
  const out = new Int16Array(Math.floor(length / ratio));
  let chunk = 0;
  let offset = 0;
  let consumed = 0;
  for (let i = 0; i < out.length; i++) {
    const end = Math.floor((i + 1) * ratio);
    let sum = 0;
    let count = 0;
    while (consumed < end && chunk < chunks.length) {
      sum += chunks[chunk][offset];
      count++;
      consumed++;
      if (++offset >= chunks[chunk].length) { chunk++; offset = 0; }
    }
    const v = Math.max(-1, Math.min(1, count ? sum / count : 0));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

function base64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// Records until the speaker pauses (or MAX_SECONDS), then asks the server what was said.
function listenOnServer(language, { onFinal, onEnd, onError }) {
  // Created now, inside the tap, so phones allow it to run without another tap.
  const ctx = new AudioCtx();
  let finish = null;
  let stopped = false;
  const stop = () => { stopped = true; finish?.(); };

  (async () => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      ctx.close().catch(() => {});
      onError?.(err?.name === "NotFoundError" ? "audio-capture" : "not-allowed");
      onEnd?.();
      return;
    }
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    let heard = false;
    let noise = 0;
    let blocks = 0;
    let quietSince = 0;
    const started = performance.now();
    if (!stopped) {
      await ctx.resume().catch(() => {});
      await new Promise((resolve) => {
        finish = resolve;
        node.onaudioprocess = (event) => {
          const data = event.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(data));
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
          const level = Math.sqrt(sum / data.length);
          const now = performance.now();
          // The first few blocks give the room's noise level; speech is well above it.
          if (blocks++ < 4) { noise = Math.max(noise, level); return; }
          if (level > Math.max(0.015, noise * 2.5)) { heard = true; quietSince = now; }
          const elapsed = now - started;
          if ((heard && now - quietSince > 1300) || elapsed > MAX_SECONDS * 1000 || (!heard && elapsed > 8000)) resolve();
        };
        source.connect(node);
        node.connect(ctx.destination); // silent: the processor writes nothing to its output
      });
    }
    node.onaudioprocess = null;
    node.disconnect();
    source.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    const rate = ctx.sampleRate;
    ctx.close().catch(() => {});

    // Stopped by hand: send what was recorded even if it was quiet.
    if (!heard && !(stopped && chunks.length > 4)) { onError?.("no-speech"); onEnd?.(); return; }
    try {
      const pcm = toPcm16(chunks, rate);
      const { text } = await api("/api/stt", { method: "POST", body: { audio: base64(new Uint8Array(pcm.buffer)), language } });
      if (text) onFinal?.(text);
      else onError?.("no-speech");
    } catch (err) {
      onError?.(err?.status === 429 ? "busy" : "server");
    }
    onEnd?.();
  })();
  return stop;
}

let audio = null;
let finish = null;

function browserVoice(langCode) {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang.toLowerCase().startsWith(`${langCode}-in`))
    || voices.find((v) => v.lang.toLowerCase().split("-")[0] === langCode)
    || null;
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (audio) {
    audio.pause();
    URL.revokeObjectURL(audio.src);
    audio = null;
  }
  if (finish) {
    const done = finish;
    finish = null;
    done();
  }
}

// Resolves when speech ends or is stopped; rejects when no voice is available.
export function speak(text, { langCode, serverLanguages = [] }) {
  stopSpeaking();
  return new Promise((resolve, reject) => {
    finish = resolve;
    const voice = browserVoice(langCode);
    if (voice) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.95;
      utterance.onend = stopSpeaking;
      utterance.onerror = stopSpeaking;
      window.speechSynthesis.speak(utterance);
      return;
    }
    if (!serverLanguages.includes(langCode)) {
      finish = null;
      reject(new Error("no-voice"));
      return;
    }
    fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: langCode }),
    })
      .then((response) => {
        if (!response.ok) throw new Error("tts-failed");
        return response.blob();
      })
      .then((blob) => {
        if (finish !== resolve) return; // stopped while loading
        audio = new Audio(URL.createObjectURL(blob));
        audio.onended = stopSpeaking;
        audio.onerror = stopSpeaking;
        return audio.play();
      })
      .catch((err) => {
        finish = null;
        reject(err);
      });
  });
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => window.speechSynthesis.getVoices());
}
