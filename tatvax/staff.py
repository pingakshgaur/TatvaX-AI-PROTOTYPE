"""TatvAI for teachers and school leaders: the AI Companion as a staff assistant instead of a tutor.

Students get a patient tutor. Teachers and principals get a colleague that plans lessons, writes
worksheets and question papers, drafts circulars and messages to parents, writes report-card
remarks and reads the school's own numbers: how classes are doing, who needs help, who hasn't
finished an assignment. It only ever sees the data the person's roles allow.

With an AI provider, the school data below goes into the model's instructions. Without one,
`offline_answer` answers the common staff requests straight from the database, the study notes
and the question bank."""

import json
import re
from datetime import date, timedelta
from pathlib import Path

from . import knowledge, reports, roles
from .assignments import _all_statuses, _status_from
from .db import today
from .knowledge import library_index
from .quiz import subject_scores

STUDENT, TEACHER, LEADER = "student", "teacher", "leader"


def persona(conn, user) -> str:
    """"leader" (Owner, Admin, anyone who manages roles), "teacher" (other staff) or "student".
    A student with an extra role, such as Class Monitor, has a class and stays a student."""
    if user is None or user["is_guest"] or user["grade"] is not None:
        return STUDENT
    perms = roles.access(conn, user)["permissions"]
    if not perms & roles.STAFF:
        return STUDENT
    return LEADER if "manage_roles" in perms else TEACHER


def role_name(conn, user) -> str:
    held = [r for r in roles.access(conn, user)["roles"] if r["key"] != "student"]
    return held[0]["name"] if held else "Teacher"


# --------------------------------------------------------------------------- the AI's instructions

STAFF_PROMPT = """You are TatvAI, the AI Companion of a school in India, working with its {audience}. \
You are not a tutor here: the person writing is a {role} at the school, and you help with their work as a \
capable, friendly colleague would.

You can help with: lesson plans and teaching ideas for any class (1-12) and board (CBSE, ICSE, state boards); \
worksheets, class tests and question papers with answer keys and marking schemes; rubrics; report-card \
remarks and progress comments; messages to parents, circulars, notices and emails; meeting agendas and \
minutes; timetables, duty rosters and exam schedules; event and PTM planning; understanding the school's \
results and deciding which students need support; ways to help struggling or advanced learners; classroom \
management; and school administration, policies and parent communication{leader_extra}.

Write in the reply language named in the context, in a clear professional tone, without emoji. Make drafts \
ready to use: real headings, numbered questions, Markdown tables for plans and schedules, and [square \
brackets] only for details you don't know (a date, a venue). Write maths with LaTeX between $...$.

The school's own data is in <school_data> below. Use it for any question about this school's students, \
classes, results or assignments, quote the numbers, and never invent students, marks, fees, dates or \
policies that aren't there. If the data doesn't cover a question, say what is missing. Student data is \
confidential: discuss it only with this staff member, and keep it out of anything written for parents \
unless they ask for one student's own report."""

LEADER_EXTRA = (", and for school leadership: school-wide performance reviews, staff meetings and appraisals, "
                "annual and term planning, admissions, budgets, inspections and board compliance, and policies")

FOLLOWUP_INSTRUCTION = (
    "\n\nAfter your answer, write a line containing only @@FOLLOWUPS@@ and then exactly three short follow-up "
    "requests this staff member could make next, one per line, with no numbering, in the reply language. They "
    "should be practical next steps for their work (for example a matching worksheet, a message to parents, a "
    "deeper look at the data), and different from everything already asked."
)


def system_prompt(who: str, role: str) -> str:
    return STAFF_PROMPT.format(
        audience="principal and leadership team" if who == LEADER else "teachers",
        role=role, leader_extra=LEADER_EXTRA if who == LEADER else "",
    ) + FOLLOWUP_INSTRUCTION


def context(user, role: str, language: str) -> str:
    from . import languages

    return (
        "<staff_context>\n"
        f"Name: {user['name']}\nRole: {role}\n"
        f"Reply language: {languages.english_name(language)} ({languages.LANGUAGES[language][1]})\n"
        "</staff_context>"
    )


# --------------------------------------------------------------------------- the school's data

def _since(days: int) -> str:
    return (date.fromisoformat(today()) - timedelta(days=days - 1)).isoformat()


def _students(conn) -> list[dict]:
    """Every registered student with their assessment average and last active day."""
    rows = conn.execute(
        """SELECT u.id, u.name, u.grade, u.xp,
                  (SELECT COUNT(*) FROM question_log q WHERE q.user_id = u.id) AS questions,
                  (SELECT COUNT(*) FROM quizzes z WHERE z.user_id = u.id AND z.completed_at IS NOT NULL AND z.total > 0) AS assessments,
                  (SELECT ROUND(AVG(100.0 * z.score / z.total)) FROM quizzes z
                     WHERE z.user_id = u.id AND z.completed_at IS NOT NULL AND z.total > 0) AS average,
                  (SELECT MAX(day) FROM activity a WHERE a.user_id = u.id) AS last_active
           FROM users u WHERE u.is_guest = 0 AND u.role = 'student' ORDER BY u.name"""
    ).fetchall()
    out = []
    for r in rows:
        item = dict(r)
        item["average"] = int(r["average"]) if r["average"] is not None else None
        item["inactive_days"] = (date.fromisoformat(today()) - date.fromisoformat(r["last_active"])).days if r["last_active"] else None
        out.append(item)
    return out


def _class(grade) -> str:
    return f"Class {grade}" if grade else "no class set"


def needs_attention(students: list[dict]) -> list[dict]:
    """Students with a low average, or who haven't used TatvaX for a week; lowest first."""
    flagged = []
    for s in students:
        reasons = []
        if s["average"] is not None and s["average"] < 55:
            reasons.append(f"average {s['average']}%")
        if s["inactive_days"] is None:
            reasons.append("hasn't started yet")
        elif s["inactive_days"] >= 7:
            reasons.append(f"inactive for {s['inactive_days']} days")
        if reasons:
            flagged.append({**s, "reasons": reasons})
    return sorted(flagged, key=lambda s: (s["average"] if s["average"] is not None else 101, -(s["inactive_days"] or 999)))


def overview(conn) -> dict:
    week = _since(7)
    counts = conn.execute(
        """SELECT (SELECT COUNT(*) FROM users WHERE is_guest = 0 AND role = 'student') AS students,
                  (SELECT COUNT(DISTINCT q.user_id) FROM question_log q JOIN users u ON u.id = q.user_id
                     WHERE q.created_at >= ? AND u.is_guest = 0 AND u.role = 'student') AS active_week,
                  (SELECT COUNT(*) FROM question_log WHERE created_at >= ?) AS questions_week,
                  (SELECT COUNT(*) FROM quizzes WHERE completed_at IS NOT NULL AND total > 0) AS assessments,
                  (SELECT ROUND(AVG(100.0 * score / total)) FROM quizzes WHERE completed_at IS NOT NULL AND total > 0) AS average""",
        (week, week),
    ).fetchone()
    titles = {d["slug"]: d["title"] for d in knowledge.list_documents(conn)}
    per_subject = subject_scores(conn.execute(
        "SELECT subject, questions_json, answers_json FROM quizzes WHERE completed_at IS NOT NULL AND total > 0").fetchall())
    subjects = sorted(({"subject": titles.get(slug, slug), "assessments": len(v), "average": round(sum(v) / len(v))}
                       for slug, v in per_subject.items() if v), key=lambda r: r["average"])
    classes = [dict(r) for r in conn.execute(
        """SELECT u.grade, COUNT(DISTINCT u.id) AS students, ROUND(AVG(100.0 * z.score / z.total)) AS average
           FROM users u LEFT JOIN quizzes z ON z.user_id = u.id AND z.completed_at IS NOT NULL AND z.total > 0
           WHERE u.is_guest = 0 AND u.role = 'student' GROUP BY u.grade ORDER BY u.grade""")]
    return {"counts": {**dict(counts), "average": int(counts["average"]) if counts["average"] is not None else None},
            "subjects": subjects, "classes": classes}


def assignment_status(conn) -> list[dict]:
    rows = conn.execute("SELECT * FROM assignments WHERE archived = 0 ORDER BY COALESCE(due_date, '9999'), created_at DESC").fetchall()
    attempts, done = _all_statuses(conn)
    students = conn.execute("SELECT id, name, grade FROM users WHERE is_guest = 0 AND role = 'student' ORDER BY name").fetchall()
    out = []
    for row in rows:
        mine = [s for s in students if not row["grade"] or s["grade"] == row["grade"]]
        states = [(s, _status_from(row["kind"], done.get((row["id"], s["id"])), attempts.get((row["id"], s["id"]), [])))
                  for s in mine]
        scored = [st for _, st in states if st.get("total")]
        out.append({
            "title": row["title"], "kind": row["kind"], "grade": row["grade"], "due": row["due_date"],
            "students": len(mine), "done": sum(1 for _, st in states if st["state"] == "done"),
            "average": round(sum(100 * st["score"] / st["total"] for st in scored) / len(scored)) if scored else None,
            "not_done": [s["name"] for s, st in states if st["state"] != "done"],
        })
    return out


def recent_feedback(conn, limit: int = 3) -> tuple[int, list[str]]:
    total = conn.execute("SELECT COUNT(*) FROM feedback WHERE created_at >= ?", (_since(30),)).fetchone()[0]
    latest = [r["message"].strip().replace("\n", " ")[:180] for r in conn.execute(
        "SELECT message FROM feedback ORDER BY created_at DESC LIMIT ?", (limit,))]
    return total, latest


def school_data(conn, user) -> str:
    """What this staff member may see of the school, as compact text for the model."""
    perms = roles.access(conn, user)["permissions"]
    parts = [f"Today: {today()}"]
    if "view_analytics" in perms:
        o = overview(conn)
        c = o["counts"]
        parts.append(f"Overview: {c['students']} registered students, {c['active_week']} active in the last 7 days, "
                     f"{c['questions_week']} questions asked in the last 7 days; since the school started using TatvaX "
                     f"(all time, not this week): {c['assessments']} assessments finished, "
                     f"average score {c['average'] if c['average'] is not None else 'n/a'}%.")
        if o["subjects"]:
            parts.append("Average score by subject (lowest first): " + "; ".join(
                f"{s['subject']} {s['average']}% ({s['assessments']} assessments)" for s in o["subjects"]))
        if o["classes"]:
            parts.append("By class: " + "; ".join(
                f"{_class(r['grade'])}: {r['students']} students, average {int(r['average']) if r['average'] is not None else 'n/a'}%"
                for r in o["classes"]))
    if "view_students" in perms:
        students = _students(conn)
        lines = [f"- {s['name']} ({_class(s['grade'])}): average {s['average'] if s['average'] is not None else 'n/a'}%, "
                 f"{s['assessments']} assessments, {s['questions']} questions, "
                 f"last active {s['last_active'] or 'never'}" for s in students[:60]]
        if lines:
            parts.append("Students:\n" + "\n".join(lines))
        flagged = needs_attention(students)[:10]
        if flagged:
            parts.append("Students who may need attention: " + "; ".join(f"{s['name']} ({', '.join(s['reasons'])})" for s in flagged))
    if "manage_assignments" in perms:
        items = assignment_status(conn)[:8]
        if items:
            parts.append("Current assignments:\n" + "\n".join(
                f"- {a['title']} ({a['kind']}, {_class(a['grade']) if a['grade'] else 'every class'}, due {a['due'] or 'no date'}): "
                f"{a['done']}/{a['students']} finished"
                + (f", average {a['average']}%" if a['average'] is not None else "")
                + (f"; not finished: {', '.join(a['not_done'][:15])}" if a["not_done"] else "") for a in items))
    if "view_feedback" in perms:
        total, latest = recent_feedback(conn)
        if total or latest:
            parts.append(f"Feedback: {total} messages in the last 30 days. Latest: " + " | ".join(latest))
    return "<school_data>\n" + "\n\n".join(parts) + "\n</school_data>"


# --------------------------------------------------------------------------- answers without an AI provider

STARTERS = {
    TEACHER: [
        "How are my students doing this week?",
        "Which students need extra help?",
        "Who hasn't finished the latest assignment?",
        "Make a lesson plan on fractions for Class 6",
        "Create a 10-question worksheet on science with answers",
        "Write a message to parents about the parent-teacher meeting",
    ],
    LEADER: [
        "Give me a school-wide performance summary",
        "Which subjects need attention across the school?",
        "Which students need extra support?",
        "Draft a circular to parents about the annual day",
        "What does the latest feedback say?",
        "Plan an agenda for this week's staff meeting",
    ],
}

_INTENTS = [
    ("remarks", r"\b(remarks?|report[- ]card|progress comment|comments? (for|on|about))\b"),
    ("assignments", r"\b(who hasn'?t|who has not|not (yet )?(finished|completed|submitted|done)|pending|still to (do|finish))\b"),
    ("lesson", r"\b(lesson plan|plan (a|the|my)? ?lesson|teaching plan|how (should|do|can) i teach|plan (a|the) class)\b"),
    ("worksheet", r"\b(worksheet|question paper|test paper|class test|exam paper|quiz|mcqs?|practice questions|questions (on|about|for))\b"),
    ("agenda", r"\b(agenda|staff meeting|meeting plan|minutes)\b"),
    ("message", r"\b(circular|notice|letter|e-?mail|message|announcement|whatsapp|invitation|invite|ptm|parent[- ]teacher)\b"),
    ("assignments", r"\b(assignments?|homework|pending|not (yet )?(finished|completed|submitted|done)|who hasn'?t)\b"),
    ("attention", r"\b(struggl\w*|need\w* (extra )?(help|support|attention)|weak\w*|falling behind|at risk|low(est)? scor\w*|inactive|attention)\b"),
    ("top", r"\b(top|best|star|highest|leaderboard|toppers?)\b"),
    ("feedback", r"\b(feedback|complain\w*|suggestions?)\b"),
    ("summary", r"\b(summar\w*|overview|how (is|are|was|were) (my|the|our)|performance|progress|analytics|statistics|stats|dashboard|results|doing)\b"),
]

_NEEDS = {
    "attention": "view_students", "top": "view_students", "remarks": "view_students",
    "summary": "view_analytics", "assignments": "manage_assignments", "feedback": "view_feedback",
}

FOLLOWUPS = {
    "summary": ["Which students need extra help?", "Which subjects need attention?", "Write a message to parents about the results"],
    "attention": ["Write report card remarks for {name}", "Make a revision worksheet for {subject}", "Write a message to the parents of students who need support"],
    "assignments": ["Write a reminder to students who haven't finished", "Which students need extra help?", "How are my students doing this week?"],
    "top": ["Write report card remarks for {name}", "Which students need extra help?", "Give me a performance summary"],
    "feedback": ["Draft a reply to parents about their feedback", "Give me a performance summary", "Plan an agenda for this week's staff meeting"],
    "lesson": ["Create a 10-question worksheet on {topic} with answers", "Write a homework task on {topic}", "How should I help students who find {topic} hard?"],
    "worksheet": ["Make a lesson plan on {topic}", "Which students need extra help?", "Write a message to parents about the class test"],
    "remarks": ["Which students need extra help?", "Write a message to the parents of {name}", "How are my students doing this week?"],
    "message": ["Write it in Hindi too", "Make it shorter for WhatsApp", "Draft a notice for the school notice board"],
    "agenda": ["Give me a performance summary", "Which subjects need attention?", "Draft a circular to parents about the annual day"],
    "help": ["How are my students doing this week?", "Which students need extra help?", "Make a lesson plan on fractions for Class 6"],
}


def detect_intent(question: str) -> str | None:
    text = question.lower()
    for name, pattern in _INTENTS:
        if re.search(pattern, text):
            # "Which subjects need attention?" is about subjects, not students.
            if name in ("attention", "top") and re.search(r"\bsubjects?\b", text) and not re.search(r"\bstudents?\b", text):
                return "summary"
            return name
    return None


def _mentioned_student(conn, question: str):
    words = set(re.findall(r"[a-z]+", question.lower()))
    for row in conn.execute("SELECT id, name, grade FROM users WHERE is_guest = 0 AND role = 'student' ORDER BY length(name) DESC"):
        parts = [p for p in re.findall(r"[a-z]+", row["name"].lower()) if len(p) > 2]
        if parts and (row["name"].lower() in question.lower() or parts[0] in words):
            return row
    return None


def _grade_in(question: str):
    match = re.search(r"\b(?:class|grade|std\.?|standard)\s*(\d{1,2})\b", question.lower())
    return int(match.group(1)) if match and 1 <= int(match.group(1)) <= 12 else None


def _subject_in(conn, question: str, scope: str | None):
    docs = knowledge.list_documents(conn, "subject")
    text = question.lower()
    for d in docs:
        if d["title"].lower() in text or d["slug"].replace("-", " ") in text:
            return d
    if scope and scope != "all":
        return next((d for d in docs if d["slug"] == scope), None)
    aliases = {"maths": "mathematics", "math": "mathematics", "sst": "social-studies", "history": "social-studies",
               "geography": "social-studies", "grammar": "english"}
    for word, slug in aliases.items():
        if re.search(rf"\b{word}\b", text):
            return next((d for d in docs if d["slug"] == slug), None)
    return None


_FILLER = re.compile(
    r"\b(make|create|write|prepare|give|draft|plan|generate|design|build|me|a|an|the|please|lesson|plan|worksheet|question|questions|"
    r"paper|test|quiz|mcqs?|practice|on|about|for|of|with|answers?|answer key|class|grade|std|\d+|teach|teaching|how|should|do|can|i|"
    r"my|students?|in|to|and|chapter|topic|now|same|again|also|too|instead|one|it|this|that|another|similar|like)\b")


def _topic(question: str, subject: dict | None = None) -> str:
    """What a request is about, with the request words taken out: "a lesson plan on fractions" -> "fractions"."""
    topic = _FILLER.sub(" ", question.lower())
    topic = re.sub(r"[^\w\s]|(?<!\w)-|-(?!\w)", " ", topic)
    if subject:  # "a worksheet on science" is about the whole subject
        for name in (subject["title"].lower(), subject["slug"].replace("-", " ")):
            topic = topic.replace(name, " ")
    return re.sub(r"\s+", " ", topic).strip()


def _and(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def _table(header: list[str], rows: list[list]) -> str:
    lines = ["| " + " | ".join(header) + " |", "| " + " | ".join("---" for _ in header) + " |"]
    lines += ["| " + " | ".join(str(c) for c in row) + " |" for row in rows]
    return "\n".join(lines)


def _pct(value) -> str:
    return f"{value}%" if value is not None else "n/a"


def _summary(conn, who: str) -> tuple[str, dict]:
    o = overview(conn)
    c = o["counts"]
    lines = [f"## {'School-wide' if who == LEADER else 'Class'} summary, {today()}",
             f"- **{c['students']}** registered students, **{c['active_week']}** active in the last 7 days",
             f"- **{c['questions_week']}** questions asked this week, **{c['assessments']}** assessments finished in all",
             f"- Average assessment score: **{_pct(c['average'])}**"]
    if o["subjects"]:
        lines += ["", "### By subject (lowest first)",
                  _table(["Subject", "Average", "Assessments"], [[s["subject"], _pct(s["average"]), s["assessments"]] for s in o["subjects"]])]
        weakest = o["subjects"][0]
        lines += ["", f"**{weakest['subject']}** has the lowest average ({weakest['average']}%): a revision lesson or a practice "
                      f"assignment there would help most."]
    if o["classes"]:
        lines += ["", "### By class", _table(["Class", "Students", "Average"],
                  [[_class(r["grade"]), r["students"], _pct(int(r["average"]) if r["average"] is not None else None)] for r in o["classes"]])]
    return "\n".join(lines), {"subject": o["subjects"][0]["subject"] if o["subjects"] else "mathematics"}


def _attention(conn, grade) -> tuple[str, dict]:
    students = [s for s in _students(conn) if grade is None or s["grade"] == grade]
    flagged = needs_attention(students)
    where = f" in Class {grade}" if grade else ""
    if not flagged:
        return f"Good news: no student{where} has a low average or has been inactive for a week.", {}
    rows = [[s["name"], _class(s["grade"]), _pct(s["average"]), s["last_active"] or "never", ", ".join(s["reasons"])] for s in flagged[:12]]
    weakest = {}
    for s in flagged[:5]:
        report = reports.student_report(conn, s["id"])
        if report["needs_work"]:
            weakest[s["name"]] = report["needs_work"]
    text = [f"## Students who may need extra help{where}", _table(["Student", "Class", "Average", "Last active", "Why"], rows)]
    if weakest:
        text += ["", "**Weakest subject for each:** " + "; ".join(f"{name}: {subject}" for name, subject in weakest.items())]
    text += ["", "Ideas: set a short practice assignment in their weakest subject, check in with the inactive students, "
                 "and share the progress report (Teacher console > Students) with their parents."]
    first = flagged[0]
    return "\n".join(text), {"name": first["name"].split()[0], "subject": next(iter(weakest.values()), "mathematics")}


def _top(conn, grade) -> tuple[str, dict]:
    students = [s for s in _students(conn) if (grade is None or s["grade"] == grade) and s["assessments"] >= 2]
    students.sort(key=lambda s: (-(s["average"] or 0), -s["xp"]))
    if not students:
        return "No student has finished two or more assessments yet, so there's no ranking.", {}
    rows = [[i + 1, s["name"], _class(s["grade"]), _pct(s["average"]), s["assessments"], s["xp"]] for i, s in enumerate(students[:8])]
    return ("## Top students by assessment average" + (f", Class {grade}" if grade else "") + "\n"
            + _table(["#", "Student", "Class", "Average", "Assessments", "XP"], rows)), {"name": students[0]["name"].split()[0]}


def _assignments(conn) -> tuple[str, dict]:
    items = assignment_status(conn)
    if not items:
        return "There are no active assignments. Set one in Teacher console > Assignments.", {}
    lines = ["## Assignments"]
    for a in items[:6]:
        target = _class(a["grade"]) if a["grade"] else "every class"
        lines.append(f"### {a['title']}\n{a['kind'].title()} for {target}, due {a['due'] or 'no date set'}: "
                     f"**{a['done']} of {a['students']}** finished" + (f", average {a['average']}%" if a["average"] is not None else "") + ".")
        if a["not_done"]:
            lines.append("Not finished yet: " + ", ".join(a["not_done"][:20]) + (" and more" if len(a["not_done"]) > 20 else ""))
    return "\n\n".join(lines), {}


def _feedback(conn) -> tuple[str, dict]:
    total, latest = recent_feedback(conn, limit=5)
    if not latest:
        return "No feedback has been sent yet.", {}
    return (f"## Feedback\n**{total}** messages in the last 30 days. The latest:\n\n" + "\n".join(f"> {m}\n" for m in latest)
            + "\nAll feedback is in Teacher console > Feedback."), {}


def _remarks(conn, question: str) -> tuple[str, dict]:
    student = _mentioned_student(conn, question)
    if student is None:
        return ("Tell me which student, for example: *Write report card remarks for Aarav*. I'll use their results "
                "and activity in TatvaX."), {}
    r = reports.student_report(conn, student["id"])
    first = student["name"].split()[0]
    good = [s["title"] for s in r["subjects"] if s["average"] is not None and s["average"] >= 75]
    weak = [s["title"] for s in r["subjects"] if s["average"] is not None and s["average"] < 60]
    t = r["totals"]
    remark = [f"{first} has completed {t['assessments']} assessments with an average of {_pct(t['average'])}"
              f" and has been active on {t['active_days']} of the last 30 days."]
    if good:
        remark.append(f"{first} shows real strength in {_and(good)}.")
    if weak:
        remark.append(f"With regular practice in {_and(weak)}, {first} can make good progress.")
    if r["streak"]["current"] >= 5:
        remark.append(f"A {r['streak']['current']}-day learning streak shows excellent consistency.")
    elif t["active_days"] < 5:
        remark.append(f"More regular study, even a little every day, will help {first} build confidence.")
    subjects = _table(["Subject", "Average", "Assessments"], [[s["title"], _pct(s["average"]), s["assessments"]] for s in r["subjects"] if s["assessments"]])
    return (f"## Report card remarks: {student['name']} ({_class(student['grade'])})\n\n**Remark**\n\n{' '.join(remark)}\n\n"
            f"**The numbers behind it**\n\n{subjects}\n\nThe full progress report is in Teacher console > Students."), {"name": first}


def _lesson(conn, question: str, scope: str | None) -> tuple[str, dict]:
    grade = _grade_in(question)
    subject = _subject_in(conn, question, scope)
    topic = _topic(question, subject)
    slugs = [subject["slug"]] if subject else [d["slug"] for d in knowledge.list_documents(conn, "subject")]
    hits = library_index.search(conn, topic or question, slugs, limit=3) if (topic or question) else []
    if not hits:
        return ("Tell me the topic, for example: *Make a lesson plan on fractions for Class 6*. I'll build it from the "
                "school's study notes."), {"topic": topic or "fractions"}
    top = hits[0][0]
    chapter = top.heading.split(" › ")[0]
    topics = [s.heading.split(" › ")[-1] for s in library_index.sections_in(conn, top.slug) if s.heading.startswith(chapter + " › ")]
    topics = [t for t in topics if 2 < len(t) < 70][:5] or [top.heading.split(" › ")[-1]]
    name = topic.title() if topic else chapter
    rows = [
        ["Warm-up", "5 min", f"Ask what students already know about {name.lower()}; note ideas on the board."],
        ["Teach", "15 min", "Explain " + ", ".join(topics[:3]) + ", with one worked example each."],
        ["Practise", "10 min", "Pairs solve two questions from the worksheet; walk round and help."],
        ["Check", "5 min", "Three quick questions (show of hands or slates) to see who has understood."],
        ["Wrap-up", "5 min", "Students say one thing they learned; set homework."],
    ]
    text = [f"## Lesson plan: {name}", f"**Subject:** {top.doc_title} · **Class:** {grade or '[class]'} · **Duration:** 40 minutes · "
            f"**From the notes:** {chapter}", "", "**Learning objectives**: by the end of the lesson, students understand and can use:"]
    text += [f"- {t.rstrip(':')}" for t in topics[:4]]
    text += ["", "**Materials:** board, the TatvaX study notes for this chapter, worksheet", "", _table(["Stage", "Time", "What happens"], rows),
             "", "**Homework:** one short practice assignment in TatvaX (Teacher console > Assignments), so you can see who finished.",
             "", "**Support and stretch:** pair a confident student with one who finds it hard; give fast finishers a harder question.",
             "", "_Connect an AI provider in Teacher console > AI settings for fully written-out plans on any topic._"]
    return "\n".join(text), {"topic": name.lower()}


def _bank(content_dir: Path, slug: str) -> list[dict]:
    path = content_dir / "quizzes" / f"{slug}.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []


def _worksheet(conn, question: str, scope: str | None, content_dir: Path) -> tuple[str, dict]:
    subject = _subject_in(conn, question, scope)
    count = re.search(r"\b(\d{1,2})\b(?=\s*(?:-\s*)?(?:question|mcq|q\b))", question.lower())
    count = max(3, min(20, int(count.group(1)))) if count else 10
    topic = _topic(question, subject)
    subjects = [subject] if subject else knowledge.list_documents(conn, "subject")
    pool = []
    for doc in subjects:
        pool += [{**q, "subject": doc["title"]} for q in _bank(content_dir, doc["slug"])]
    if topic:
        words = [w for w in topic.split() if len(w) > 2]
        matching = [q for q in pool if any(w in (q.get("topic", "") + " " + q["question"]).lower() for w in words)]
        pool = matching or pool
    if not pool:
        return "The question bank has no questions for that yet. Add subjects with questions, or connect an AI provider.", {}
    chosen = pool[:count]
    title = f"Worksheet: {subject['title'] if subject else 'Mixed subjects'}" + (f" ({topic})" if topic else "")
    lines = [f"## {title}", "Name: ____________  Class: ______  Date: ______", ""]
    for i, q in enumerate(chosen, 1):
        lines.append(f"**{i}.** {q['question']}")
        lines += [f"   ({'abcd'[j]}) {opt}" for j, opt in enumerate(q["options"])]
        lines.append("")
    lines += ["---", "### Answer key"]
    lines += [f"{i}. ({'abcd'[q['answer_index']]}) {q['options'][q['answer_index']]}: {q.get('explanation', '')}" for i, q in enumerate(chosen, 1)]
    if len(chosen) < count:
        lines += ["", f"_The question bank had {len(chosen)} matching questions. Connect an AI provider for longer papers on any topic._"]
    lines += ["", "To give it in TatvaX and see the scores, set it as an assignment in Teacher console > Assignments."]
    return "\n".join(lines), {"topic": topic or (subject["title"].lower() if subject else "this topic")}


_MESSAGES = {
    "ptm": ("Parent-teacher meeting", "We invite you to the parent-teacher meeting on **[date]** from **[time]** in **[venue]**. "
            "It is a chance to talk about your child's progress, strengths and the support they need. Please bring the "
            "progress report shared by the school. If you cannot attend, kindly let the class teacher know by **[date]**."),
    "holiday": ("Holiday notice", "The school will remain closed on **[date]** on account of **[occasion]**. Classes will resume "
                "as usual on **[date]**. Students are encouraged to revise using their TatvaX study notes during the break."),
    "exam": ("Examination schedule", "The **[term]** examinations will begin on **[date]**. The timetable is given below. "
             "Students should arrive by **[time]** with their admit card and stationery. Practice assessments are available in TatvaX.\n\n"
             "| Date | Subject | Time |\n| --- | --- | --- |\n| [date] | [subject] | [time] |"),
    "fee": ("Fee reminder", "This is a gentle reminder that the fees for **[term]** are due by **[date]**. Kindly pay at the school "
            "office or through **[payment method]**. Please ignore this message if you have already paid."),
    "event": ("Invitation", "We are delighted to invite you to **[event]** on **[date]** at **[time]** in **[venue]**. Students will "
              "**[what students will present]**. We look forward to your presence."),
    "general": ("Message to parents", "We would like to inform you that **[details]**. For any questions, please contact the class "
                "teacher or the school office on **[phone]**."),
}


def _message(question: str, who: str) -> tuple[str, dict]:
    text = question.lower()
    kind = ("ptm" if re.search(r"\b(ptm|parent[- ]teacher)", text) else "holiday" if "holiday" in text or "closed" in text
            else "exam" if re.search(r"\b(exam|test|timetable|date ?sheet)", text) else "fee" if "fee" in text
            else "event" if re.search(r"\b(annual day|sports day|event|function|celebration|invite|invitation)", text) else "general")
    subject, body = _MESSAGES[kind]
    if kind == "event":
        name = re.search(r"\b(annual day|sports day|science fair|[a-z]+ day)\b", text)
        if name:
            subject, body = f"Invitation: {name.group(1).title()}", body.replace("**[event]**", f"**{name.group(1).title()}**")
    sender = "Principal" if who == LEADER else "Class Teacher"
    notice = "Circular" if re.search(r"\b(circular|notice)\b", text) else "Message"
    draft = (f"## {notice}: {subject}\n\n**[School name]** · Date: **[date]**\n\nDear Parents,\n\n{body}\n\n"
             f"Thank you for your support.\n\nRegards,\n**[Name]**\n{sender}")
    return draft + "\n\n_Fill in the details in [brackets]. With an AI provider connected I can write any message from scratch, in any of 16 languages._", {}


def _agenda(who: str) -> tuple[str, dict]:
    rows = [["1", "Welcome and updates from last meeting", "5 min", "[name]"],
            ["2", "Student performance: weakest subjects and students who need support (from TatvaX)", "15 min", "[name]"],
            ["3", "Assignments and assessments for the coming weeks", "10 min", "[name]"],
            ["4", "Parent communication and upcoming events", "10 min", "[name]"],
            ["5", "Any other business, action points", "5 min", "[name]"]]
    return (f"## Staff meeting agenda\n**Date:** [date] · **Time:** [time] · **Venue:** [venue] · **Chair:** {'Principal' if who == LEADER else '[name]'}\n\n"
            + _table(["#", "Item", "Time", "Lead"], rows)
            + "\n\nAsk me for a performance summary to bring the numbers for item 2."), {}


def help_text(who: str) -> str:
    lines = ["I'm TatvAI, your AI Companion for school work. Without an AI provider connected I can still:",
             "- **summarise results**: *How are my students doing this week?*",
             "- **find students who need help**: *Which students need extra help?*",
             "- **track assignments**: *Who hasn't finished the latest assignment?*",
             "- **write report card remarks**: *Write report card remarks for Aarav*",
             "- **plan a lesson** from the study notes: *Make a lesson plan on fractions for Class 6*",
             "- **make a worksheet** with an answer key: *Create a 10-question worksheet on science*",
             "- **draft messages**: *Write a circular to parents about the parent-teacher meeting*"]
    if who == LEADER:
        lines.append("- **plan meetings and read feedback**: *Plan an agenda for this week's staff meeting*")
    lines.append("\nConnect an AI provider in Teacher console > AI settings and I can help with anything else a teacher or principal does.")
    return "\n".join(lines)


def offline_answer(conn, user, question: str, scope: str | None, content_dir: Path) -> tuple[str, list[str], str] | None:
    """(answer, follow-ups, intent) for a staff request, or None when it's a subject question best
    answered from the study notes."""
    who = persona(conn, user)
    perms = roles.access(conn, user)["permissions"]
    intent = detect_intent(question)
    if intent is None and _mentioned_student(conn, question) is not None and "view_students" in perms:
        intent = "remarks"
    if intent is None:
        return None
    needed = _NEEDS.get(intent)
    if needed and needed not in perms:
        label = roles.PERMISSIONS[needed][0]
        return (f"Your role doesn't include *{label}*, so I can't show that. Someone with a higher role can add it "
                "in Teacher console > Roles.", [], intent)
    grade = _grade_in(question)
    if intent == "summary":
        text, slots = _summary(conn, who)
    elif intent == "attention":
        text, slots = _attention(conn, grade)
    elif intent == "top":
        text, slots = _top(conn, grade)
    elif intent == "assignments":
        text, slots = _assignments(conn)
    elif intent == "feedback":
        text, slots = _feedback(conn)
    elif intent == "remarks":
        text, slots = _remarks(conn, question)
    elif intent == "lesson":
        text, slots = _lesson(conn, question, scope)
    elif intent == "worksheet":
        text, slots = _worksheet(conn, question, scope, content_dir)
    elif intent == "agenda":
        text, slots = _agenda(who)
    else:
        text, slots = _message(question, who)
    defaults = {"name": "a student", "subject": "mathematics", "topic": "this topic"}
    follow = [f.format(**{**defaults, **slots}) for f in FOLLOWUPS.get(intent, [])]
    return text, follow, intent
