"""Runtime configuration, read from environment variables (and an optional .env file)."""

import hashlib
import os
import secrets
from datetime import timedelta
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def _env_bool(name: str, default: bool | None = None) -> bool | None:
    value = os.environ.get(name)
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _load_secret_key(instance_dir: Path) -> str:
    """Use TATVAX_SECRET_KEY if set, otherwise a random key persisted in the instance folder."""
    configured = os.environ.get("TATVAX_SECRET_KEY")
    if configured:
        return configured
    if os.environ.get("VERCEL"):
        # Across Vercel serverless instances /tmp is not shared, so derive a consistent key
        # from Vercel's project/deployment identity if TATVAX_SECRET_KEY wasn't set explicitly.
        seed = (
            os.environ.get("VERCEL_PROJECT_ID")
            or os.environ.get("VERCEL_PROJECT_PRODUCTION_URL")
            or os.environ.get("VERCEL_URL")
            or "tatvax-vercel-demo"
        )
        return hashlib.sha256(f"tatvax-session:{seed}".encode("utf-8")).hexdigest()
    key_file = instance_dir / "secret_key"
    if not key_file.exists():
        # Several worker processes may start at once. Write the key to a private temporary file and
        # link it into place, which only one of them can do; the others then read the winner's key.
        tmp = instance_dir / f".secret_key.{os.getpid()}.{secrets.token_hex(4)}"
        tmp.write_text(secrets.token_hex(32), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
            os.link(tmp, key_file)
        except FileExistsError:
            pass
        except OSError:  # file systems without hard links
            try:
                with open(key_file, "x", encoding="utf-8") as handle:
                    handle.write(tmp.read_text(encoding="utf-8"))
            except FileExistsError:
                pass
        finally:
            tmp.unlink(missing_ok=True)
    return key_file.read_text(encoding="utf-8").strip()


def build_config(overrides: dict | None = None) -> dict:
    overrides = overrides or {}
    on_vercel = bool(os.environ.get("VERCEL"))
    demo_mode = bool(overrides.get("DEMO_MODE", _env_bool("TATVAX_DEMO", False)))
    default_instance = (Path("/tmp") / ("tatvax-demo" if demo_mode else "tatvax")) if on_vercel else (PROJECT_ROOT / "instance")
    instance_dir = Path(overrides.get("INSTANCE_DIR") or os.environ.get("TATVAX_INSTANCE_DIR") or default_instance)
    instance_dir.mkdir(parents=True, exist_ok=True)


    config = {
        "INSTANCE_DIR": instance_dir,
        "SECRET_KEY": _load_secret_key(instance_dir),
        "DATABASE": os.environ.get("TATVAX_DATABASE") or str(instance_dir / "tatvax.db"),
        "CONTENT_DIR": Path(os.environ.get("TATVAX_CONTENT_DIR") or PROJECT_ROOT / "content"),
        "FRONTEND_DIST": Path(os.environ.get("TATVAX_FRONTEND_DIST") or PROJECT_ROOT / "frontend" / "dist"),
        # The AI Companion uses a free NVIDIA API key, entered in the teacher console or set here.
        # TATVAX_AI=off disables it entirely (study-notes answers only).
        "AI_ALLOWED": _env_bool("TATVAX_AI", True),
        "SHARED_RATE_LIMIT": bool(_env_bool("TATVAX_SHARED_RATE_LIMIT", False)),
        "NVIDIA_API_KEY": os.environ.get("NVIDIA_API_KEY", ""),
        "AI_MODEL": os.environ.get("TATVAX_MODEL", ""),
        "TEACHER_CODE": os.environ.get("TATVAX_TEACHER_CODE", ""),
        # Without an AI provider, translation falls back to free public web services (Google's
        # translate endpoint, then MyMemory), which receive the text. TATVAX_WEB_TRANSLATION=off stops that.
        "WEB_TRANSLATION": bool(_env_bool("TATVAX_WEB_TRANSLATION", True)),
        # Voice input in browsers without their own speech recognition (Brave, for one) sends the
        # recording to Google's speech service when TATVAX_GOOGLE_SPEECH_KEY is set. TATVAX_WEB_SPEECH=off stops that.
        "WEB_SPEECH": bool(_env_bool("TATVAX_WEB_SPEECH", True)),
        "GOOGLE_SPEECH_KEY": os.environ.get("TATVAX_GOOGLE_SPEECH_KEY", "").strip(),
        # Set by `python run.py --demo`: shows the demo bar and allows one-click (passwordless)
        # switching between the demo school's accounts. Never set it on a real school's server.
        "DEMO_MODE": demo_mode,
        # In a public online demo (such as a Vercel portfolio preview), keep AI provider settings
        # read-only so visitors switching to Principal can inspect the tab without altering endpoints.
        "DEMO_LOCK_AI": bool(_env_bool("TATVAX_DEMO_LOCK_AI", on_vercel and demo_mode)),
        # Isolate each visitor IP in its own copy of the demo DB and silently reset/purge after TTL.
        "DEMO_ISOLATE_IP": bool(_env_bool("TATVAX_DEMO_ISOLATE_IP", on_vercel and demo_mode)),
        "DEMO_IP_TTL_SECONDS": int(os.environ.get("TATVAX_DEMO_IP_TTL", "300")),
        # Trust X-Forwarded-For / X-Forwarded-Proto from a reverse proxy (auto-enabled on Vercel).
        "BEHIND_PROXY": bool(_env_bool("TATVAX_BEHIND_PROXY", on_vercel)),
        # Set by `python run.py --lan`: phones on the same Wi-Fi can open TatvaX, and the app shows
        # them the address and a QR code. The same port answers on http and https (LAN_HTTPS),
        # because phones only allow the microphone on https. See tatvax/network.py.
        "LAN_MODE": bool(_env_bool("TATVAX_LAN", False) or _env_bool("TATVAX_HTTPS", False)),
        "LAN_HTTPS": bool(_env_bool("TATVAX_HTTPS", False)),
        "LAN_PORT": int(os.environ.get("PORT", os.environ.get("TATVAX_PORT", "5000"))),
        "CHAT_RATE_LIMIT": int(os.environ.get("TATVAX_CHAT_RATE_LIMIT", "20")),  # messages per minute per user
        # Optional per-IP AI request cap per minute (defaults to 10 on Vercel to protect API keys).
        "IP_CHAT_RATE_LIMIT": int(os.environ.get("TATVAX_IP_CHAT_RATE_LIMIT", "10" if on_vercel else "0")),
        "MAX_MESSAGE_CHARS": 2000,
        "MAX_CONTENT_LENGTH": 2 * 1024 * 1024,
        "SESSION_COOKIE_HTTPONLY": True,
        "SESSION_COOKIE_SAMESITE": "Lax",
        "SESSION_COOKIE_SECURE": bool(_env_bool("TATVAX_SECURE_COOKIES", on_vercel)),
        "PERMANENT_SESSION_LIFETIME": timedelta(days=30),
        "JSON_SORT_KEYS": False,
        "TESTING": False,
    }
    config.update(overrides)
    return config
