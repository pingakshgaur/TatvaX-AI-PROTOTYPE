"""Vercel serverless entrypoint for the TatvaX portfolio demo deployment.

Vercel mounts the repository read-only (/var/task) and exposes only /tmp as writable.
This entrypoint:
- Defaults runtime storage to /tmp/tatvax-demo (override via TATVAX_INSTANCE_DIR / TATVAX_DATABASE).
- Enables Sunrise Public School demo mode (TATVAX_DEMO=1) and pre-seeds the SQLite database on
  cold start so visitors land in a populated school and cannot hijack the first-user Owner role.
- Locks AI provider mutations in the public demo (TATVAX_DEMO_LOCK_AI=1) while keeping the AI
  Settings UI viewable for Principal persona visitors.
- Enables ProxyFix (TATVAX_BEHIND_PROXY=1) and Secure cookies (TATVAX_SECURE_COOKIES=1).

Set TATVAX_SECRET_KEY in Vercel Environment Variables so sessions survive cold starts.
"""

import logging
import os
import tempfile
from pathlib import Path

from tatvax import create_app, demo

log = logging.getLogger(__name__)


def _truthy(value: str | None, default: bool = True) -> bool:
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def build_vercel_app(instance_dir: Path | None = None):
    demo_enabled = _truthy(os.environ.get("TATVAX_DEMO"), True)
    lock_ai = _truthy(os.environ.get("TATVAX_DEMO_LOCK_AI"), demo_enabled)
    behind_proxy = _truthy(os.environ.get("TATVAX_BEHIND_PROXY"), True)
    secure_cookies = _truthy(os.environ.get("TATVAX_SECURE_COOKIES"), True)

    default_dir = Path(tempfile.gettempdir()) / ("tatvax-demo" if demo_enabled else "tatvax")
    folder = Path(instance_dir or os.environ.get("TATVAX_INSTANCE_DIR") or default_dir)
    database = Path(os.environ.get("TATVAX_DATABASE") or (folder / "tatvax.db"))

    if demo_enabled and not database.exists():
        try:
            demo.build(folder, reset=False)
        except FileExistsError:
            pass

    if not os.environ.get("TATVAX_SECRET_KEY"):
        log.warning("TATVAX_SECRET_KEY is not set; sessions will reset across Vercel cold starts.")

    return create_app({
        "INSTANCE_DIR": folder,
        "DATABASE": str(database),
        "DEMO_MODE": demo_enabled,
        "DEMO_LOCK_AI": lock_ai,
        "BEHIND_PROXY": behind_proxy,
        "SESSION_COOKIE_SECURE": secure_cookies,
    })


app = build_vercel_app()
