"""SQLite storage. One connection per request, WAL mode so streaming answers don't block readers."""

import hashlib
import os
import shutil
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from flask import current_app, g, has_request_context, session

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL DEFAULT 'Learner',
    email TEXT UNIQUE,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'student',          -- student | teacher
    is_guest INTEGER NOT NULL DEFAULT 1,
    language TEXT NOT NULL DEFAULT 'en',
    grade INTEGER,                                 -- school class 1-12, optional
    theme TEXT NOT NULL DEFAULT 'system',
    leaderboard INTEGER NOT NULL DEFAULT 1,        -- show on the class leaderboard
    xp INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_seen TEXT
);

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,                            -- subject | helpdesk
    subject TEXT,                                  -- document slug
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL,                            -- user | assistant
    content TEXT NOT NULL,
    api_content TEXT,                              -- exact prompt sent to the AI model, replayed as history
    language TEXT NOT NULL DEFAULT 'en',
    engine TEXT,                                   -- ai | library (assistant messages)
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, id);

CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    topic TEXT,
    language TEXT NOT NULL,
    difficulty TEXT NOT NULL DEFAULT 'medium',
    questions_json TEXT NOT NULL,
    answers_json TEXT,
    score INTEGER,
    total INTEGER NOT NULL,
    engine TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id, created_at);

CREATE TABLE IF NOT EXISTS activity (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    questions INTEGER NOT NULL DEFAULT 0,
    quizzes INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS question_log (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    subject TEXT,
    language TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_question_log_time ON question_log(created_at);
CREATE INDEX IF NOT EXISTS idx_question_log_user ON question_log(user_id);

CREATE TABLE IF NOT EXISTS xp_events (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    points INTEGER NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_xp_user_time ON xp_events(user_id, created_at);

CREATE TABLE IF NOT EXISTS badges (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge TEXT NOT NULL,
    earned_at TEXT NOT NULL,
    PRIMARY KEY (user_id, badge)
);

CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    rating INTEGER,
    name TEXT,
    email TEXT,
    message TEXT NOT NULL,
    page TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    notes TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    priority TEXT NOT NULL DEFAULT 'medium',     -- low | medium | high | urgent
    due_date TEXT,                               -- YYYY-MM-DD
    subject TEXT,                                -- document slug
    tags TEXT,                                   -- JSON list
    subtasks TEXT,                               -- JSON list of {text, done}
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_todos_user ON todos(user_id, done, position);

-- Spaced repetition: questions a learner got wrong come back on a widening schedule (Leitner boxes).
CREATE TABLE IF NOT EXISTS review_cards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fingerprint TEXT NOT NULL,                   -- normalised question text, so a question is kept once
    subject TEXT,
    card_json TEXT NOT NULL,                     -- question, options, answer_index, explanation, subject_title
    box INTEGER NOT NULL DEFAULT 0,              -- 0 = just missed ... 5 = mastered
    due TEXT NOT NULL,                           -- YYYY-MM-DD
    reviews INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    UNIQUE (user_id, fingerprint)
);
CREATE INDEX IF NOT EXISTS idx_review_due ON review_cards(user_id, due);

-- Work a teacher sets for a class: an assessment (questions written once, the same for everyone)
-- or reading from the study notes.
CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY,
    teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    instructions TEXT,
    kind TEXT NOT NULL,                          -- quiz | reading
    subjects_json TEXT NOT NULL,
    topic TEXT,
    grade INTEGER,                               -- class 1-12, or NULL for every class
    mode TEXT NOT NULL DEFAULT 'practice',
    difficulty TEXT NOT NULL DEFAULT 'medium',
    language TEXT NOT NULL DEFAULT 'en',
    questions_json TEXT,
    engine TEXT,
    due_date TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignment_done (
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (assignment_id, user_id)
);

-- Chapters of the study notes a learner has marked as read ("ch-0", "ch-1", ...), synced across devices.
CREATE TABLE IF NOT EXISTS notes_read (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    chapter TEXT NOT NULL,
    read_at TEXT NOT NULL,
    PRIMARY KEY (user_id, slug, chapter)
);

-- Roles, ranked by position (higher outranks lower), each with a JSON list of permissions.
-- key marks the built-in roles: owner (always top), admin, teacher, student (the base role, always bottom).
CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY,
    key TEXT UNIQUE,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#64748b',
    position INTEGER NOT NULL,
    permissions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
);

-- Roles held, besides the base role everyone has.
CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TEXT NOT NULL,
    assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    PRIMARY KEY (user_id, role_id)
);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,                            -- subject | helpdesk
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'book',
    color TEXT NOT NULL DEFAULT '#2563eb',
    position INTEGER NOT NULL DEFAULT 100,
    body TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);
"""


# Days (streaks, daily goals, due dates, "today" in reports) follow the school's clock, not UTC.
# India by default; set TATVAX_UTC_OFFSET_MINUTES for schools elsewhere (for example 0 or -300).
SCHOOL_TZ = timezone(timedelta(minutes=int(os.environ.get("TATVAX_UTC_OFFSET_MINUTES", "330"))))


def now_iso() -> str:
    return datetime.now(SCHOOL_TZ).isoformat(timespec="seconds")


def today() -> str:
    return datetime.now(SCHOOL_TZ).date().isoformat()


def connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path, timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 15000")
    return conn


_SANDBOX_LOCK = threading.Lock()
_LAST_SWEEP = 0.0
_MAX_SANDBOXES = 50


def _sweep_sandboxes(root: Path, ttl: int, now: float) -> None:
    """Silently remove inactive IP demo sandboxes older than ttl seconds to save cloud space."""
    global _LAST_SWEEP
    if now - _LAST_SWEEP < 30:
        return
    _LAST_SWEEP = now
    if not root.exists():
        return
    entries: list[tuple[float, Path]] = []
    for child in root.iterdir():
        if not child.is_dir():
            continue
        marker = child / ".last_seen"
        try:
            seen = marker.stat().st_mtime if marker.exists() else child.stat().st_mtime
        except OSError:
            continue
        if now - seen > ttl:
            shutil.rmtree(child, ignore_errors=True)
        else:
            entries.append((seen, child))
    # Cap concurrent sandboxes so serverless /tmp never fills up.
    if len(entries) > _MAX_SANDBOXES:
        entries.sort(key=lambda item: item[0])
        for _seen, child in entries[: len(entries) - _MAX_SANDBOXES]:
            shutil.rmtree(child, ignore_errors=True)


def _resolve_ip_sandbox() -> str:
    """Return a per-IP SQLite copy of the demo template, silently resetting it after TTL inactivity."""
    from .security import client_ip

    template = Path(current_app.config["DATABASE"])
    root = Path(current_app.config["INSTANCE_DIR"]) / "sandboxes"
    ttl = max(1, int(current_app.config.get("DEMO_IP_TTL_SECONDS", 300)))
    key = hashlib.sha256(client_ip().encode("utf-8")).hexdigest()[:16]
    box = root / f"ip_{key}"
    db_path = box / "tatvax.db"
    marker = box / ".last_seen"
    now = time.time()

    with _SANDBOX_LOCK:
        _sweep_sandboxes(root, ttl, now)
        expired = True
        if db_path.exists():
            try:
                seen = marker.stat().st_mtime if marker.exists() else db_path.stat().st_mtime
                expired = (now - seen) > ttl
            except OSError:
                expired = True
        if expired:
            shutil.rmtree(box, ignore_errors=True)
            box.mkdir(parents=True, exist_ok=True)
            shutil.copy2(template, db_path)
            session.clear()
        marker.touch()
    return str(db_path)


def active_database_path() -> str:
    """Path to the SQLite database for the current request (per-IP sandbox in isolated demo mode)."""
    if not has_request_context() or not current_app.config.get("DEMO_ISOLATE_IP"):
        return current_app.config["DATABASE"]
    if "db_path" not in g:
        g.db_path = _resolve_ip_sandbox()
    return g.db_path


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = connect(active_database_path())
    return g.db


def close_db(_exc=None) -> None:
    db = g.pop("db", None)
    if db is not None:
        db.close()


# Columns added after the first release. Each is added once, so existing databases upgrade in place.
MIGRATIONS = [
    ("messages", "suggestions", "TEXT"),                         # JSON list of follow-up questions
    ("users", "daily_goal", "INTEGER NOT NULL DEFAULT 5"),       # learning actions per day
    ("quizzes", "subjects_json", "TEXT"),                        # JSON list of subject slugs
    ("quizzes", "mode", "TEXT NOT NULL DEFAULT 'practice'"),     # practice | exam | timed
    ("quizzes", "time_limit", "INTEGER"),                        # seconds, timed mode
    ("quizzes", "duration_s", "INTEGER"),                        # seconds taken
    ("quizzes", "assignment_id", "INTEGER"),                     # set when taken for a teacher's assignment
    ("todos", "link", "TEXT"),                                   # an in-app page the task points to
    ("users", "avatar_color", "TEXT"),                           # profile colour, a key of users.AVATAR_COLORS
    ("users", "answer_style", "TEXT NOT NULL DEFAULT 'balanced'"),  # how long TatvAI's answers are
]


def migrate(conn) -> None:
    for table, column, declaration in MIGRATIONS:
        columns = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
        if column not in columns:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {declaration}")
    # v2.5.1: the help desk became TatvAI, so its notes are now called "School Information".
    conn.execute("UPDATE documents SET title = 'School Information' WHERE slug = 'school-faq' AND title = 'School Help Desk'")


def init_db(path: str) -> None:
    conn = connect(path)
    try:
        conn.executescript(SCHEMA)
        migrate(conn)
        conn.commit()
        from . import roles

        roles.ensure_defaults(conn)
    finally:
        conn.close()


def row_to_dict(row) -> dict | None:
    return dict(row) if row is not None else None


def get_setting(conn, key: str) -> str | None:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else None


def set_setting(conn, key: str, value: str | None) -> None:
    if value is None:
        conn.execute("DELETE FROM settings WHERE key = ?", (key,))
    else:
        conn.execute(
            """INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
               ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at""",
            (key, value, now_iso()),
        )
