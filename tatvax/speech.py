"""Server-side speech: text-to-speech with gTTS, used when the browser has no voice for a language,
and speech-to-text for browsers without their own (Brave, Firefox, or a failed browser service).

Audio is handled in memory, so nothing is written to disk."""

import io
import json
import logging
import os
import re
import unicodedata
from functools import lru_cache

import requests

log = logging.getLogger(__name__)

MAX_SPEECH_CHARS = 2500

_LATEX_REPLACEMENTS = [
    (re.compile(r"\\frac\{([^{}]*)\}\{([^{}]*)\}"), r"\1 / \2"),
    (re.compile(r"\\sqrt\{([^{}]*)\}"), r"√\1"),
    (re.compile(r"\\(times|cdot)"), " × "),
    (re.compile(r"\\div"), " ÷ "),
    (re.compile(r"\\(leq|le)\b"), " ≤ "),
    (re.compile(r"\\(geq|ge)\b"), " ≥ "),
    (re.compile(r"\\pi\b"), "π"),
    (re.compile(r"\^\{?2\}?"), "²"),
    (re.compile(r"\^\{?3\}?"), "³"),
    (re.compile(r"\\[a-zA-Z]+"), " "),
]


@lru_cache(maxsize=1)
def supported_languages() -> frozenset:
    try:
        from gtts.lang import tts_langs

        return frozenset(tts_langs())
    except Exception:  # gTTS missing or its language list failed to load
        log.warning("gTTS is unavailable; server-side speech is disabled")
        return frozenset()


def clean_for_speech(text: str) -> str:
    """Strip Markdown, LaTeX syntax and emoji while keeping every letter, including the
    vowel signs (matras) of Indic scripts."""
    text = re.sub(r"```.*?```", " ", text, flags=re.DOTALL)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)          # links -> link text
    for pattern, replacement in _LATEX_REPLACEMENTS:
        text = pattern.sub(replacement, text)
    text = re.sub(r"[$`*_#>{}|~]", " ", text)
    text = re.sub(r"^\s*[-+]\s+", "", text, flags=re.MULTILINE)      # bullet markers
    text = "".join(ch for ch in text if unicodedata.category(ch) not in {"So", "Cs", "Co"})
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > MAX_SPEECH_CHARS:
        cut = text.rfind(".", 0, MAX_SPEECH_CHARS)
        text = text[: cut + 1 if cut > MAX_SPEECH_CHARS // 2 else MAX_SPEECH_CHARS]
    return text


@lru_cache(maxsize=64)
def synthesize(text: str, language: str) -> bytes:
    from gtts import gTTS

    buffer = io.BytesIO()
    gTTS(text=text, lang=language, slow=False).write_to_fp(buffer)
    return buffer.getvalue()


# --------------------------------------------------------------------------- speech-to-text

SAMPLE_RATE = 16000                         # the browser sends 16 kHz, 16-bit, mono PCM
MAX_SPEECH_SECONDS = 20
MAX_SPEECH_BYTES = SAMPLE_RATE * 2 * MAX_SPEECH_SECONDS

# Google's speech service endpoint for browsers without built-in Web Speech (Brave, Firefox).
# Requires TATVAX_GOOGLE_SPEECH_KEY in the environment; TATVAX_WEB_SPEECH=off disables /api/stt.
_GOOGLE_SPEECH = "https://www.google.com/speech-api/v2/recognize"


class SpeechError(Exception):
    pass


def _speech_key(api_key: str | None = None) -> str:
    if api_key is not None:
        return api_key.strip()
    try:
        from flask import current_app, has_app_context

        if has_app_context():
            configured = current_app.config.get("GOOGLE_SPEECH_KEY")
            if configured:
                return str(configured).strip()
    except ImportError:
        pass
    return os.environ.get("TATVAX_GOOGLE_SPEECH_KEY", "").strip()


def transcribe(pcm: bytes, locale: str, api_key: str | None = None) -> str:
    """Words spoken in 16 kHz 16-bit mono PCM, as text ("" when nothing was understood)."""
    key = _speech_key(api_key)
    if not key:
        raise SpeechError("Speech-to-text API key is not configured (set TATVAX_GOOGLE_SPEECH_KEY)")
    try:
        response = requests.post(
            _GOOGLE_SPEECH,
            params={"client": "chromium", "lang": locale, "key": key, "output": "json"},
            data=pcm,
            headers={"Content-Type": f"audio/l16; rate={SAMPLE_RATE}"},
            timeout=20,
        )
    except requests.RequestException as exc:
        raise SpeechError("The speech service couldn't be reached") from exc
    if response.status_code != 200:
        raise SpeechError(f"The speech service answered {response.status_code}")
    # One JSON object per line; the first lines are often empty results.
    for line in response.text.splitlines():
        try:
            results = json.loads(line).get("result") or []
        except ValueError:
            continue
        for result in results:
            for alternative in result.get("alternative") or []:
                text = str(alternative.get("transcript", "")).strip()
                if text:
                    return text
    return ""
