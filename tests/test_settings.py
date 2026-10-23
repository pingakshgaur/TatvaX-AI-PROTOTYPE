"""Settings: profile colour, answer length, password change, clearing chats, and the warm theme."""

from conftest import ask, register
from test_units import FakeAI


def test_profile_colour_and_answer_length(client):
    register(client)
    user = client.patch("/api/me", json={"avatar_color": "coral", "answer_style": "short"}).get_json()["user"]
    assert user["avatar_color"] == "coral" and user["answer_style"] == "short"
    assert client.patch("/api/me", json={"avatar_color": None}).get_json()["user"]["avatar_color"] is None
    assert client.patch("/api/me", json={"avatar_color": "rainbow"}).status_code == 400
    assert client.patch("/api/me", json={"answer_style": "essay"}).status_code == 400


def test_new_accounts_have_balanced_answers(client):
    assert register(client).get_json()["user"]["answer_style"] == "balanced"


def test_the_warm_theme_can_be_saved(client):
    # The app offers "warm"; the server used to reject it, so the choice was never kept.
    register(client)
    assert client.patch("/api/me", json={"theme": "warm"}).get_json()["user"]["theme"] == "warm"


def test_answer_length_reaches_the_ai(app, client):
    fake = FakeAI(chunks=["Ok."])
    app.extensions["tatvax"].tutor.ai = fake
    client.patch("/api/me", json={"answer_style": "detailed"})
    ask(client, "What is a fraction?")
    assert "prefers detailed answers" in fake.calls[-1]["messages"][-1]["content"]
    client.patch("/api/me", json={"answer_style": "balanced"})
    ask(client, "What is a decimal?")
    assert "Answer length" not in fake.calls[-1]["messages"][-1]["content"]


def test_change_password(app, client):
    register(client, email="pw@example.test", password="first-password")
    assert client.post("/api/me/password", json={"current": "wrong-one", "new": "second-password"}).status_code == 403
    assert client.post("/api/me/password", json={"current": "first-password", "new": "short"}).status_code == 400
    assert client.post("/api/me/password", json={"current": "first-password", "new": "second-password"}).get_json() == {"ok": True}
    other = app.test_client()
    assert other.post("/api/auth/login", json={"email": "pw@example.test", "password": "first-password"}).status_code == 401
    assert other.post("/api/auth/login", json={"email": "pw@example.test", "password": "second-password"}).status_code == 200


def test_guests_cant_change_a_password(client):
    ask(client, "What is a fraction?")  # makes a guest profile
    assert client.post("/api/me/password", json={"current": "x", "new": "longer-password"}).status_code == 401


def test_clear_chat_history_keeps_progress(app, client):
    ask(client, "What is a fraction?")
    ask(client, "What is a noun?")
    xp = client.get("/api/me").get_json()["user"]["xp"]
    assert client.delete("/api/conversations").get_json() == {"deleted": 2}
    assert client.get("/api/conversations").get_json()["conversations"] == []
    assert client.get("/api/me").get_json()["user"]["xp"] == xp
    # Someone else's chats are untouched.
    other = app.test_client()
    ask(other, "What is a verb?")
    client.delete("/api/conversations")
    assert len(other.get("/api/conversations").get_json()["conversations"]) == 1
