"""TatvAI remembers the conversation: follow-ups, questions about the chat itself, long chats and
recent questions from other sessions, with an AI provider and without one."""

from conftest import ask, register
from test_units import FakeAI

from tatvax import memory


def chat(client, message, conversation_id=None, **body):
    events = ask(client, message, conversation_id=conversation_id, **body)
    text = next((e["text"] for e in reversed(events) if e["type"] == "replace"), "".join(e["text"] for e in events if e["type"] == "delta"))
    return text, events[0]["conversation_id"], events[-1]


# --------------------------------------------------------------------------- without an AI provider

def test_a_follow_up_keeps_the_topic(client):
    _text, convo, _ = chat(client, "What is photosynthesis?", subject="science")
    text, _, _ = chat(client, "What are its products?", convo, subject="science")
    assert "Photosynthesis" in text and "glucose" in text.lower()


def test_tell_me_more_shows_something_new(client):
    first, convo, _ = chat(client, "What is photosynthesis?", subject="science")
    more, _, _ = chat(client, "Tell me more about it", convo, subject="science")
    assert "couldn't find" not in more
    assert memory.shown_headings(more).isdisjoint(memory.shown_headings(first))


def test_questions_about_the_conversation(client):
    _t, convo, _ = chat(client, "What is photosynthesis?", subject="science")
    chat(client, "What is a fraction?", convo)
    assert "What is photosynthesis?" in chat(client, "What was my first question?", convo)[0]
    assert "What was my first question?" in chat(client, "What did I just ask?", convo)[0]
    summary = chat(client, "Summarise our chat", convo)[0]
    assert "1. What is photosynthesis?" in summary and "2. What is a fraction?" in summary
    assert "previous answer again" in chat(client, "Repeat your last answer", convo)[0]


def test_a_name_given_in_the_chat_is_remembered(client):
    _t, convo, _ = chat(client, "My name is Riya. What is a noun?")
    assert "Riya" in chat(client, "What is my name?", convo)[0]
    assert "Riya" in chat(client, "My name is Riya. What's my name?")[0]


def test_a_new_session_remembers_recent_questions(client):
    chat(client, "What is photosynthesis?", subject="science")
    text, _, _ = chat(client, "What did I ask before?")  # a new conversation
    assert "new session" in text and "What is photosynthesis?" in text


def test_staff_follow_up_requests(client):
    register(client)  # the first account is the Owner
    first, convo, _ = chat(client, "Make a lesson plan on fractions for Class 6", mode="helpdesk")
    again, _, _ = chat(client, "Now make the same for Class 7", convo, mode="helpdesk")
    assert "Lesson plan: Fractions" in first and "**Class:** 6" in first
    assert "Lesson plan: Fractions" in again and "**Class:** 7" in again


# --------------------------------------------------------------------------- with an AI provider

def test_follow_ups_search_the_notes_for_the_earlier_topic(app, client):
    fake = FakeAI(chunks=["Answer."])
    app.extensions["tatvax"].tutor.ai = fake
    _t, convo, _ = chat(client, "What is photosynthesis?", subject="all")
    chat(client, "What are its products?", convo, subject="all")
    latest = fake.calls[1]["messages"][-1]["content"]
    assert "Photosynthesis" in latest.split("<relevant_notes>")[1]  # the notes for the earlier topic
    assert fake.calls[1]["messages"][0]["content"].endswith("What is photosynthesis?")  # history replayed


def test_long_chats_keep_their_first_questions(app, client):
    fake = FakeAI(chunks=["Ok."])
    app.extensions["tatvax"].tutor.ai = fake
    _t, convo, _ = chat(client, "Question number one about volcanoes")
    for i in range(2, 15):
        chat(client, f"Question number {i}", convo)
    call = fake.calls[-1]
    replayed = " ".join(m["content"] for m in call["messages"][:-1])
    assert "volcanoes" not in replayed  # past the replayed history...
    assert "1. Question number one about volcanoes" in call["messages"][-1]["content"]  # ...but still remembered


def test_older_turns_drop_their_notes_to_fit_more_history(app, client):
    fake = FakeAI(chunks=["Ok."])
    app.extensions["tatvax"].tutor.ai = fake
    _t, convo, _ = chat(client, "What is photosynthesis?", subject="all")
    for question in ("What is a fraction?", "What is a noun?", "What is democracy?"):
        chat(client, question, convo, subject="all")
    history = [m for m in fake.calls[-1]["messages"][:-1] if m["role"] == "user"]
    assert "<relevant_notes>" not in history[0]["content"] and "What is photosynthesis?" in history[0]["content"]
    assert "<relevant_notes>" in history[-1]["content"]


def test_a_new_session_tells_the_ai_about_recent_questions(app, client):
    fake = FakeAI(chunks=["Ok."])
    app.extensions["tatvax"].tutor.ai = fake
    chat(client, "What is photosynthesis?", subject="science")
    chat(client, "Explain the topic I asked about earlier more simply")
    latest = fake.calls[-1]["messages"][-1]["content"]
    assert "<memory>" in latest and "- What is photosynthesis?" in latest


def test_the_ai_is_told_the_name_given_in_the_chat(app, client):
    fake = FakeAI(chunks=["Ok."])
    app.extensions["tatvax"].tutor.ai = fake
    _t, convo, _ = chat(client, "My name is Riya. What is a noun?")
    chat(client, "What is my name?", convo)
    assert "Student name: Riya" in fake.calls[-1]["messages"][-1]["content"]


def test_followup_detection():
    assert memory.looks_like_followup("What are its products?")
    assert memory.looks_like_followup("Tell me more")
    assert not memory.looks_like_followup("Explain the process of photosynthesis in green plants")
