"""TatvAI, the AI Companion: a tutor for students, a staff assistant for teachers and school leaders."""

import pytest
from conftest import ask, register, stream_events
from test_units import FakeAI

from tatvax import staff


def staff_ask(client, message, mode="helpdesk", **body):
    response = client.post("/api/chat", json={"message": message, "mode": mode, "language": "en", **body})
    assert response.status_code == 200, response.get_data(as_text=True)
    events = stream_events(response)
    text = next((e["text"] for e in reversed(events) if e["type"] == "replace"), "".join(e["text"] for e in events if e["type"] == "delta"))
    return text, events[-1]


@pytest.fixture
def school(app):
    """A principal (the first account, so the Owner), a teacher and two students."""
    principal, teacher, student, quiet = (app.test_client() for _ in range(4))
    register(principal, name="Mrs Rao", email="principal@school.test")
    register(teacher, name="Mr Iyer", email="teacher@school.test", teacher_code="staff-code")
    register(student, name="Asha Verma", email="asha@school.test")
    register(quiet, name="Ravi Kumar", email="ravi@school.test")
    student.patch("/api/me", json={"grade": 7})
    quiet.patch("/api/me", json={"grade": 7})
    ask(student, "What is a fraction?")
    return {"principal": principal, "teacher": teacher, "student": student, "quiet": quiet}


def test_each_account_gets_its_own_companion(school):
    personas = {name: c.get("/api/me").get_json()["user"]["persona"] for name, c in school.items()}
    assert personas == {"principal": "leader", "teacher": "teacher", "student": "student", "quiet": "student"}


def test_staff_get_a_staff_assistant_with_the_schools_data(app, school):
    fake = FakeAI(chunks=["Here is your plan."])
    app.extensions["tatvax"].tutor.ai = fake
    staff_ask(school["teacher"], "Make a lesson plan on fractions for Class 7")
    system, question = fake.calls[0]["system"], fake.calls[0]["messages"][-1]["content"]
    assert "You are not a tutor here" in system and "lesson plans" in system
    assert "<school_data>" in system and "Asha Verma" in system and "Ravi Kumar" in system
    assert "Role: Teacher" in question and "<staff_context>" in question
    assert "school leadership" not in system  # the leadership brief is for principals

    staff_ask(school["principal"], "Plan the annual day")
    assert "school leadership" in fake.calls[1]["system"]


def test_students_keep_the_tutor_and_never_see_school_data(app, school):
    fake = FakeAI(chunks=["A fraction is a part of a whole."])
    app.extensions["tatvax"].tutor.ai = fake
    ask(school["student"], "Which students need extra help?")
    system = fake.calls[0]["system"]
    assert "patient AI Companion" in system and "<school_data>" not in system and "Ravi Kumar" not in system


def test_staff_questions_earn_no_xp_and_stay_out_of_the_class_numbers(app, school):
    fake = FakeAI(chunks=["Done."])
    app.extensions["tatvax"].tutor.ai = fake
    _text, done = staff_ask(school["teacher"], "Write a circular about sports day")
    assert done["xp_gained"] == 0 and done["badges"] == []
    overview = school["principal"].get("/api/admin/overview").get_json()
    assert overview["counts"]["questions"] == 1  # only the student's question


# --------------------------------------------------------------------------- without an AI provider

def test_who_needs_help_from_the_schools_data(school):
    text, done = staff_ask(school["teacher"], "Which students need extra help?")
    assert "Ravi Kumar" in text and "hasn't started yet" in text
    assert any("remarks" in s.lower() for s in done["suggestions"])


def test_class_summary(school):
    text, _ = staff_ask(school["principal"], "How are my students doing this week?")
    assert "School-wide summary" in text and "registered students" in text
    text, _ = staff_ask(school["teacher"], "How are my students doing this week?")
    assert "Class summary" in text


def test_lesson_plan_from_the_notes(school):
    text, done = staff_ask(school["teacher"], "Make a lesson plan on fractions for Class 6")
    assert "Lesson plan" in text and "Fractions" in text and "Class:** 6" in text and "| Stage |" in text
    assert any("worksheet" in s.lower() for s in done["suggestions"])


def test_worksheet_with_an_answer_key(school):
    text, _ = staff_ask(school["teacher"], "Create a 5-question worksheet on science with answers")
    assert text.count("**5.**") == 1 and "**6.**" not in text and "Answer key" in text and "(- " not in text


def test_report_card_remarks(app, school):
    text, _ = staff_ask(school["teacher"], "Write report card remarks for Asha")
    assert "Report card remarks: Asha Verma (Class 7)" in text
    text, _ = staff_ask(school["teacher"], "Write report card remarks")
    assert "Tell me which student" in text


def test_messages_to_parents(school):
    text, _ = staff_ask(school["principal"], "Draft a circular to parents about the parent-teacher meeting")
    assert "Circular" in text and "Dear Parents" in text and "parent-teacher meeting" in text and "Principal" in text


def test_assignment_tracking(school):
    school["teacher"].post("/api/admin/assignments", json={"title": "Read about plants", "kind": "reading",
                                                            "subjects": ["science"], "grade": 7})
    text, _ = staff_ask(school["teacher"], "Who hasn't finished the latest assignment?")
    assert "Read about plants" in text and "Asha Verma" in text and "Ravi Kumar" in text


def test_role_permissions_limit_what_staff_can_see(app, school):
    from tatvax import db as tatvax_db

    # Take "View students" away from the Teacher role.
    conn = tatvax_db.connect(app.config["DATABASE"])
    row = conn.execute("SELECT id, permissions FROM roles WHERE key = 'teacher'").fetchone()
    import json

    perms = [p for p in json.loads(row["permissions"]) if p != "view_students"]
    conn.execute("UPDATE roles SET permissions = ? WHERE id = ?", (json.dumps(perms), row["id"]))
    conn.commit()
    conn.close()
    text, _ = staff_ask(school["teacher"], "Which students need extra help?")
    assert "doesn't include *View students*" in text and "Ravi" not in text


def test_subject_questions_from_staff_use_the_notes(school):
    text, done = staff_ask(school["teacher"], "What is photosynthesis?")
    assert "Photosynthesis" in text
    assert done["suggestions"][0] == "Make a lesson plan on photosynthesis"


def test_unknown_requests_get_the_list_of_what_works_offline(school):
    text, _ = staff_ask(school["principal"], "zzqx blorf")
    assert "Without an AI provider connected I can still" in text and "plan meetings" in text


def test_students_asking_tatvai_a_study_question_get_the_subject_notes(school):
    text, done = staff_ask(school["student"], "What is photosynthesis?")
    assert "Science" in text and "Photosynthesis" in text
    assert not any("What should I know about" in s for s in done["suggestions"])


@pytest.mark.parametrize("question, intent", [
    ("Which students need extra help?", "attention"),
    ("Which subjects need attention across the school?", "summary"),
    ("Who hasn't finished the quiz?", "assignments"),
    ("Make a lesson plan with a quiz at the end", "lesson"),
    ("Create a worksheet on tenses", "worksheet"),
    ("Write a WhatsApp message about the holiday", "message"),
    ("Write report card remarks for Kabir", "remarks"),
    ("Plan an agenda for the staff meeting", "agenda"),
    ("Tell me a story", None),
])
def test_intents(question, intent):
    assert staff.detect_intent(question) == intent
