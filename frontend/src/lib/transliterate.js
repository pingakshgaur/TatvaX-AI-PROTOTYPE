// Indian-language text written in English letters ("अवलोकन" -> "Avalokan", "ವಿಷಯಗಳು" -> "Vishayagalu"),
// for people who speak a language but read it more easily in the Roman alphabet.
//
// The Brahmic scripts in Unicode share one layout: the same offset from the start of each script's
// block is the same sound (ISCII). So one table serves Devanagari, Bengali-Assamese, Gurmukhi,
// Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam. The spelling is the everyday, accent-free
// one people type in messages ("aa", "ee", "oo", "sh"), not scholarly ISO 15919. Urdu's script
// doesn't write most vowels, so it can't be converted this way.

const BLOCKS = [0x0900, 0x0980, 0x0a00, 0x0a80, 0x0b00, 0x0b80, 0x0c00, 0x0c80, 0x0d00];

const CONSONANTS = {
  0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "ng",
  0x1a: "ch", 0x1b: "chh", 0x1c: "j", 0x1d: "jh", 0x1e: "ny",
  0x1f: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n",
  0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x29: "n",
  0x2a: "p", 0x2b: "ph", 0x2c: "b", 0x2d: "bh", 0x2e: "m",
  0x2f: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v",
  0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h",
  // Devanagari letters with a nukta, and Bengali-Assamese extras (ৰ, ৱ).
  0x58: "q", 0x59: "kh", 0x5a: "g", 0x5b: "z", 0x5c: "r", 0x5d: "rh", 0x5e: "f", 0x5f: "y",
};
const BENGALI_EXTRA = { 0x09f0: "r", 0x09f1: "w", 0x09ce: "t" };

const VOWELS = {
  0x05: "a", 0x06: "aa", 0x07: "i", 0x08: "ee", 0x09: "u", 0x0a: "oo", 0x0b: "ri", 0x0c: "li",
  0x0d: "e", 0x0e: "e", 0x0f: "e", 0x10: "ai", 0x11: "o", 0x12: "o", 0x13: "o", 0x14: "au", 0x60: "ri", 0x61: "li",
};

const SIGNS = {
  0x3e: "aa", 0x3f: "i", 0x40: "ee", 0x41: "u", 0x42: "oo", 0x43: "ri", 0x44: "ri",
  0x45: "e", 0x46: "e", 0x47: "e", 0x48: "ai", 0x49: "o", 0x4a: "o", 0x4b: "o", 0x4c: "au",
  0x57: "au", // Tamil and Malayalam write "au" with a length mark
  0x62: "li", 0x63: "li",
};

// Malayalam "chillu" letters: a consonant with no vowel after it.
const CHILLU = { 0x0d7a: "n", 0x0d7b: "n", 0x0d7c: "r", 0x0d7d: "l", 0x0d7e: "l", 0x0d7f: "k" };

// A nukta under a consonant changes its sound (ज -> ज़ = z, फ -> फ़ = f, Punjabi ਸ -> ਸ਼ = sh).
const NUKTA = { k: "q", kh: "kh", g: "g", j: "z", ph: "f", d: "r", dh: "rh", y: "y", s: "sh", l: "l" };

const VIRAMA = 0x4d;
const NUKTA_SIGN = 0x3c;

// Languages that don't say the "a" after a consonant at the end of a word, or in the middle of
// many words (Hindi "kamal", not "kamala"; "apnee", not "apanee"). Tamil, Telugu, Kannada,
// Malayalam and Sanskrit do say it.
const DROPS_SCHWA = new Set(["hi", "mr", "pa", "gu", "ne", "gom", "bn", "as", "or"]);

// Tamil writes k/g, t/d, p/b with one letter each: hard at the start of a word and when doubled,
// soft between vowels and after a nasal ("பாடங்கள்" is "paadangal").
const TAMIL_SOFT = { k: "g", t: "d", p: "b", ch: "s" };

const FINAL_M = new Set(["ml", "kn", "te", "sa"]);

export const CAN_TRANSLITERATE = new Set(["hi", "bn", "mr", "te", "ta", "gu", "kn", "ml", "pa", "or", "as", "ne", "sa", "gom"]);

function offsetOf(code) {
  for (const base of BLOCKS) {
    if (code >= base && code < base + 0x80) return code - base;
  }
  return -1;
}

const isIndic = (ch) => offsetOf(ch.codePointAt(0)) >= 0;

// One word -> syllables: { c: consonant or "", v: vowel or "a" (inherent) or "" (none), tail: nasal/visarga }.
function syllables(word) {
  const out = [];
  let doubleNext = false; // Punjabi addak: the next consonant is said twice ("pakka")
  for (const ch of word) {
    const code = ch.codePointAt(0);
    const off = offsetOf(code);
    const last = out[out.length - 1];
    if (code === 0x0a70) { if (last) last.tail += "n"; continue; } // Punjabi tippi: a nasal
    if (code === 0x0a71) { doubleNext = true; continue; }
    const consonant = BENGALI_EXTRA[code] || CHILLU[code] || CONSONANTS[off];
    if (consonant && !(code >= 0x0a70 && code <= 0x0a71)) {
      if (doubleNext) { out.push({ c: consonant[0], v: "", tail: "" }); doubleNext = false; }
      out.push({ c: consonant, v: CHILLU[code] ? "" : "a", tail: "", inherent: !CHILLU[code] });
    } else if (off === NUKTA_SIGN) {
      if (last && NUKTA[last.c]) last.c = NUKTA[last.c];
    } else if (SIGNS[off]) {
      if (last) { last.v = SIGNS[off]; last.inherent = false; }
    } else if (off === VIRAMA) {
      if (last) { last.v = ""; last.inherent = false; }
    } else if (VOWELS[off]) {
      out.push({ c: "", v: VOWELS[off], tail: "" });
    } else if (off === 0x01 || off === 0x02) { // candrabindu, anusvara: a nasal
      if (last) last.tail += "n"; else out.push({ c: "", v: "", tail: "n" });
    } else if (off === 0x03) { // visarga
      if (last) last.tail += "h";
    } else if (off === 0x50) {
      out.push({ c: "", v: "om", tail: "" });
    } else if (off >= 0x66 && off <= 0x6f) { // the script's own digits
      out.push({ c: "", v: "", tail: String(off - 0x66) });
    }
  }
  return out;
}

function renderWord(word, lang) {
  const units = syllables(word);
  if (DROPS_SCHWA.has(lang)) {
    // Final "a" goes ("kamal"), unless the word is a single syllable ("na").
    const last = units[units.length - 1];
    if (units.length > 1 && last?.inherent && !last.tail) last.v = "";
    // In the middle, a consonant's "a" goes when a vowel comes before it and a consonant with
    // its own vowel comes after ("apanee" -> "apnee"), working from the right as Hindi does.
    // Not before "y" ("vishayon", not "vishyon").
    for (let i = units.length - 2; i >= 1; i--) {
      const prev = units[i - 1], cur = units[i], next = units[i + 1];
      if (cur.inherent && !cur.tail && cur.c && prev.v && next.c && next.v && next.c !== "y") {
        cur.v = "";
        i--; // two dropped vowels can't sit side by side
      }
    }
  }
  let out = "";
  units.forEach((u, i) => {
    let c = u.c;
    if (lang === "ta" && TAMIL_SOFT[c] && i > 0) {
      const prev = units[i - 1];
      const next = units[i + 1];
      // Either half of a doubled letter stays hard ("மதிப்பு" is "madhippu").
      const doubled = (prev.c === c && prev.v === "") || (u.v === "" && next?.c === c);
      const afterVowel = prev.v !== "";
      const afterNasal = prev.v === "" && ["ng", "ny", "n", "m"].includes(prev.c);
      if (!doubled && (afterVowel || afterNasal)) c = TAMIL_SOFT[c];
    }
    // The nasal sign is said "m" before p, b and m ("sambandh", not "sanbandh"), and at the end of
    // a word in the southern languages and Sanskrit ("അവലോകനം" is "avalokanam").
    const atEnd = i === units.length - 1 && FINAL_M.has(lang);
    const tail = u.tail === "n" && (atEnd || /^[pbm]/.test(units[i + 1]?.c || "")) ? "m" : u.tail;
    out += c + u.v + tail;
  });
  // Malayalam "ന്റ" is said "nt" ("എന്റെ" is "ente").
  if (lang === "ml") out = out.replace(/nr/g, "nt");
  // A nasal written twice is said once ("ങ്ങ" -> "ng", "ஞ்ஞ" -> "ny").
  return out.replace(/ngng/g, "ng").replace(/ngg(?=[aeiou])/g, "ng").replace(/nyny/g, "ny");
}

export function transliterate(text, lang) {
  if (!text || !CAN_TRANSLITERATE.has(lang)) return text;
  let out = "";
  let word = "";
  for (const ch of text) {
    if (isIndic(ch)) { word += ch; continue; }
    if (word) { out += renderWord(word, lang); word = ""; }
    out += ch === "।" || ch === "॥" ? "." : ch;
  }
  if (word) out += renderWord(word, lang);
  // Labels read better with a capital: "avalokan" -> "Avalokan".
  return out.replace(/^(\s*)([a-z])/, (_m, space, first) => space + first.toUpperCase());
}
