"""Tests for Vercel portfolio demo configuration and hardening."""

from tatvax import create_app


def test_vercel_env_defaults_config(tmp_path, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("TATVAX_DEMO", "1")
    monkeypatch.setenv("TATVAX_INSTANCE_DIR", str(tmp_path))
    monkeypatch.delenv("TATVAX_BEHIND_PROXY", raising=False)
    monkeypatch.delenv("TATVAX_SECURE_COOKIES", raising=False)
    monkeypatch.delenv("TATVAX_DEMO_LOCK_AI", raising=False)

    app = create_app({"TESTING": True})
    assert app.config["BEHIND_PROXY"] is True
    assert app.config["SESSION_COOKIE_SECURE"] is True
    assert app.config["DEMO_MODE"] is True
    assert app.config["DEMO_LOCK_AI"] is True


def test_vercel_demo_cold_start_prevents_owner_takeover_and_locks_ai(tmp_path, monkeypatch):
    monkeypatch.setenv("TATVAX_SECRET_KEY", "test-vercel-secret-key-0123456789")
    monkeypatch.delenv("TATVAX_INSTANCE_DIR", raising=False)
    monkeypatch.delenv("TATVAX_DATABASE", raising=False)

    from api.index import build_vercel_app

    app = build_vercel_app(instance_dir=tmp_path / "vercel-demo")
    app.config["TESTING"] = True
    client = app.test_client()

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

    # Switching to Principal in demo mode allows viewing AI settings, but mutations are locked.
    sw = client.post("/api/demo/switch", json={"persona": "principal"})
    assert sw.status_code == 200
    assert client.get("/api/admin/ai").status_code == 200
    assert client.put("/api/admin/ai", json={"provider": "custom", "base_url": "http://127.0.0.1:9999"}).status_code == 403
    assert client.get("/api/admin/ai/key?provider=nvidia").status_code == 403
    assert client.get("/api/admin/ai/models?provider=nvidia").status_code == 403
    assert client.post("/api/admin/ai/test", json={"provider": "nvidia"}).status_code == 403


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
