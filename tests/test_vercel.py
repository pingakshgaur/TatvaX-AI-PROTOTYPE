"""Tests for Vercel portfolio demo configuration and hardening."""

import os
import time
from pathlib import Path

from tatvax import create_app
from tatvax.security import limiter


def test_vercel_env_defaults_config(tmp_path, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("TATVAX_DEMO", "1")
    monkeypatch.setenv("TATVAX_INSTANCE_DIR", str(tmp_path))
    monkeypatch.delenv("TATVAX_BEHIND_PROXY", raising=False)
    monkeypatch.delenv("TATVAX_SECURE_COOKIES", raising=False)
    monkeypatch.delenv("TATVAX_DEMO_LOCK_AI", raising=False)
    monkeypatch.delenv("TATVAX_DEMO_ISOLATE_IP", raising=False)
    monkeypatch.delenv("TATVAX_IP_CHAT_RATE_LIMIT", raising=False)

    app = create_app({"TESTING": True})
    assert app.config["BEHIND_PROXY"] is True
    assert app.config["SESSION_COOKIE_SECURE"] is True
    assert app.config["DEMO_MODE"] is True
    assert app.config["DEMO_LOCK_AI"] is True
    assert app.config["DEMO_ISOLATE_IP"] is True
    assert app.config["IP_CHAT_RATE_LIMIT"] == 10


def test_vercel_demo_cold_start_prevents_owner_takeover_and_locks_ai(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    monkeypatch.delenv("TATVAX_INSTANCE_DIR", raising=False)
    monkeypatch.delenv("TATVAX_DATABASE", raising=False)
    limiter.reset()

    from api.index import build_vercel_app

    app = build_vercel_app(instance_dir=tmp_path / "vercel-demo")
    app.config["TESTING"] = True
    client = app.test_client()

    # Bootstrap exposes decoy lock flag and hides LAN phone mode.
    boot = client.get("/api/bootstrap").get_json()["app"]
    assert boot["demo"] is True
    assert boot["ai_locked"] is True
    assert boot["ai_provider"] == "managed"
    assert boot["lan_mode"] is False

    # Demo school is pre-seeded on cold start.
    res = client.get("/api/demo")
    assert res.status_code == 200
    assert res.get_json()["school"] == "Sunrise Public School"

    # A random new registrant cannot hijack the Owner role.
    reg = client.post(
        "/api/auth/register",
        json={"name": "Random Visitor", "email": "visitor@example.com", "password": "password123"},
    )
    assert reg.status_code == 201
    user = reg.get_json()["user"]
    assert user["is_owner"] is False
    assert user["staff"] is False

    # Photo questions are blocked in demo mode.
    photo_res = client.post(
        "/api/chat",
        json={"message": "solve this", "mode": "subject", "subject": "mathematics", "image": "data:image/png;base64,AAAA"},
    )
    assert photo_res.status_code == 403

    # Switching to Principal returns locked decoy payload and blocks all AI mutations.
    sw = client.post("/api/demo/switch", json={"persona": "principal"})
    assert sw.status_code == 200
    ai_get = client.get("/api/admin/ai")
    assert ai_get.status_code == 200
    assert ai_get.get_json()["locked"] is True
    assert ai_get.get_json()["providers"] == []
    assert client.put("/api/admin/ai", json={"provider": "custom", "base_url": "http://127.0.0.1:9999"}).status_code == 403
    assert client.get("/api/admin/ai/key?provider=nvidia").status_code == 403
    assert client.get("/api/admin/ai/models?provider=nvidia").status_code == 403
    assert client.post("/api/admin/ai/test", json={"provider": "nvidia"}).status_code == 403


def test_per_ip_10_rpm_rate_limit(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    limiter.reset()

    from api.index import build_vercel_app

    app = build_vercel_app(instance_dir=tmp_path / "vercel-rl")
    app.config["TESTING"] = True
    app.config["AI_ALLOWED"] = False
    client = app.test_client()

    ip_a = {"X-Forwarded-For": "198.51.100.10"}
    ip_b = {"X-Forwarded-For": "198.51.100.20"}

    for _ in range(10):
        res = client.post("/api/chat", json={"message": "What is BODMAS?", "mode": "subject", "subject": "mathematics"}, headers=ip_a)
        assert res.status_code == 200
        res.get_data()

    # 11th request from the same IP is blocked with 429.
    blocked = client.post("/api/chat", json={"message": "What is BODMAS?", "mode": "subject", "subject": "mathematics"}, headers=ip_a)
    assert blocked.status_code == 429

    # A different IP is unaffected.
    other = client.post("/api/chat", json={"message": "What is BODMAS?", "mode": "subject", "subject": "mathematics"}, headers=ip_b)
    assert other.status_code == 200
    other.get_data()


def test_per_ip_demo_sandbox_isolation_and_ttl_reset(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    monkeypatch.setenv("TATVAX_DEMO_IP_TTL", "5")
    limiter.reset()

    from api.index import build_vercel_app

    folder = tmp_path / "vercel-iso"
    app = build_vercel_app(instance_dir=folder)
    app.config["TESTING"] = True
    c1 = app.test_client()
    c2 = app.test_client()

    ip_a = {"X-Forwarded-For": "203.0.113.11"}
    ip_b = {"X-Forwarded-For": "203.0.113.22"}

    # IP A switches to Star student and adds a unique to-do.
    assert c1.post("/api/demo/switch", json={"persona": "star"}, headers=ip_a).status_code == 200
    assert c1.post("/api/todos", json={"title": "IP-A secret preview task"}, headers=ip_a).status_code == 201
    titles_a = [t["title"] for t in c1.get("/api/todos", headers=ip_a).get_json()["todos"]]
    assert "IP-A secret preview task" in titles_a

    # IP B switches to the same Star student and must NOT see IP A's change.
    assert c2.post("/api/demo/switch", json={"persona": "star"}, headers=ip_b).status_code == 200
    titles_b = [t["title"] for t in c2.get("/api/todos", headers=ip_b).get_json()["todos"]]
    assert "IP-A secret preview task" not in titles_b

    # Age IP A's sandbox marker past TTL (simulate >5 minutes of inactivity).
    sandboxes = list((folder / "sandboxes").glob("ip_*"))
    assert len(sandboxes) == 2
    old_time = time.time() - 600
    for box in sandboxes:
        marker = box / ".last_seen"
        if marker.exists():
            os.utime(marker, (old_time, old_time))

    # Next request from IP A silently resets its sandbox to the clean original state.
    assert c1.post("/api/demo/switch", json={"persona": "star"}, headers=ip_a).status_code == 200
    titles_a_after = [t["title"] for t in c1.get("/api/todos", headers=ip_a).get_json()["todos"]]
    assert "IP-A secret preview task" not in titles_a_after


def test_behind_proxy_resolves_client_ip_from_forwarded_for(tmp_path):
    from tatvax.security import client_ip

    app = create_app({
        "INSTANCE_DIR": tmp_path,
        "DATABASE": str(tmp_path / "proxy.db"),
        "BEHIND_PROXY": True,
        "TESTING": True,
    })

    @app.get("/api/_test_ip")
    def _test_ip():
        return {"ip": client_ip()}

    res = app.test_client().get("/api/_test_ip", headers={"X-Forwarded-For": "203.0.113.42"})
    assert res.status_code == 200
    assert res.get_json()["ip"] == "203.0.113.42"


def test_vercel_rewrite_vpath_restores_api_route_and_query(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    from api.index import build_vercel_app

    app = build_vercel_app(instance_dir=tmp_path / "vercel-vpath")
    app.config["TESTING"] = True
    client = app.test_client()

    res = client.get("/api/index.py?__vpath=/api/search&q=BODMAS")
    assert res.status_code == 200
    assert len(res.get_json()["results"]) >= 1


def test_stale_conversation_id_recovers_in_demo_mode(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    limiter.reset()
    from api.index import build_vercel_app

    app = build_vercel_app(instance_dir=tmp_path / "vercel-stale-convo")
    app.config["TESTING"] = True
    app.config["AI_ALLOWED"] = False
    client = app.test_client()

    # Posting with a stale conversation_id (e.g. after 5-min reset or cold start) starts a fresh chat cleanly.
    res = client.post(
        "/api/chat",
        json={"message": "What is BODMAS?", "mode": "subject", "subject": "mathematics", "conversation_id": 999999},
    )
    assert res.status_code == 200
    res.get_data()
