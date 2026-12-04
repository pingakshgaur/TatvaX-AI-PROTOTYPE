"""Vercel serverless entrypoint for the TatvaX portfolio demo deployment.

Vercel mounts the repository read-only (/var/task) and exposes only /tmp as writable.
This entrypoint:
- Defaults runtime storage to /tmp/tatvax-demo (override via TATVAX_INSTANCE_DIR / TATVAX_DATABASE).
- Enables Sunrise Public School demo mode (TATVAX_DEMO=1) and pre-seeds a clean master template
  database on cold start so visitors cannot hijack the first-user Owner role.
- Isolates every visitor IP in its own copy of the demo DB (TATVAX_DEMO_ISOLATE_IP=1) and silently
  resets/removes inactive sandboxes after 5 minutes (TATVAX_DEMO_IP_TTL=300) to save cloud space.
- Locks AI provider mutations in the public demo (TATVAX_DEMO_LOCK_AI=1) while keeping a greyed-out
  frontend decoy visible in AI Settings; real keys come strictly from Vercel Environment Variables.
- Enforces a 10 requests/minute per-IP cap on AI calls (TATVAX_IP_CHAT_RATE_LIMIT=10).
- Enables ProxyFix (TATVAX_BEHIND_PROXY=1) and Secure cookies (TATVAX_SECURE_COOKIES=1).

Set TATVAX_SECRET_KEY in Vercel Environment Variables so sessions survive cold starts.
"""

import logging
import os
import tempfile
from pathlib import Path
from urllib.parse import parse_qsl, urlencode

from tatvax import create_app, db, demo

log = logging.getLogger(__name__)


class _VercelPathFix:
    """Restore original /api/... PATH_INFO when Vercel CLI rewrites /api/(.*) to /api/index.py."""

    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        qs = environ.get("QUERY_STRING", "")
        if qs and "__vpath=" in qs:
            pairs = parse_qsl(qs, keep_blank_values=True)
            vpath = None
            rest = []
            for k, v in pairs:
                if k == "__vpath" and vpath is None:
                    vpath = v
                else:
                    rest.append((k, v))
            if vpath and vpath.startswith("/api/"):
                environ["PATH_INFO"] = vpath
                environ["QUERY_STRING"] = urlencode(rest, doseq=True)
        return self.wsgi_app(environ, start_response)


def _truthy(value: str | None, default: bool = True) -> bool:
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def build_vercel_app(instance_dir: Path | None = None):
    demo_enabled = _truthy(os.environ.get("TATVAX_DEMO"), True)
    lock_ai = _truthy(os.environ.get("TATVAX_DEMO_LOCK_AI"), demo_enabled)
    isolate_ip = _truthy(os.environ.get("TATVAX_DEMO_ISOLATE_IP"), demo_enabled)
    ip_ttl = int(os.environ.get("TATVAX_DEMO_IP_TTL", "300"))
    ip_rate_limit = int(os.environ.get("TATVAX_IP_CHAT_RATE_LIMIT", "10"))
    behind_proxy = _truthy(os.environ.get("TATVAX_BEHIND_PROXY"), True)
    secure_cookies = _truthy(os.environ.get("TATVAX_SECURE_COOKIES"), True)

    default_dir = Path(tempfile.gettempdir()) / ("tatvax-demo" if demo_enabled else "tatvax")
    folder = Path(instance_dir or os.environ.get("TATVAX_INSTANCE_DIR") or default_dir)
    template_dir = folder / "template" if isolate_ip else folder
    database = Path(os.environ.get("TATVAX_DATABASE") or (template_dir / "tatvax.db"))

    if demo_enabled and not database.exists():
        try:
            demo.build(template_dir, reset=False)
            # Checkpoint WAL so per-IP copies are a single self-contained SQLite file.
            conn = db.connect(str(database))
            try:
                conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            finally:
                conn.close()
        except FileExistsError:
            pass

    if not os.environ.get("TATVAX_SECRET_KEY"):
        log.warning("TATVAX_SECRET_KEY is not set; sessions will reset across Vercel cold starts.")

    flask_app = create_app({
        "INSTANCE_DIR": folder,
        "DATABASE": str(database),
        "DEMO_MODE": demo_enabled,
        "DEMO_LOCK_AI": lock_ai,
        "DEMO_ISOLATE_IP": isolate_ip,
        "DEMO_IP_TTL_SECONDS": ip_ttl,
        "IP_CHAT_RATE_LIMIT": ip_rate_limit,
        "BEHIND_PROXY": behind_proxy,
        "SESSION_COOKIE_SECURE": secure_cookies,
    })
    flask_app.wsgi_app = _VercelPathFix(flask_app.wsgi_app)
    return flask_app


app = build_vercel_app()
