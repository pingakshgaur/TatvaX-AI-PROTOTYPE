"""TatvAI's memory of a conversation: follow-up questions ("what are its products?"), questions
about the conversation itself ("what was my first question?"), and recent questions from the same
person's other sessions. With an AI provider this goes into the model's context; without one, the
notes search and these answers use it directly."""

import re
from datetime import datetime, timedelta

from .db import SCHOOL_TZ

PHOTO_MARK = "[Photo] "

# Words that point back at something said before.
_BACKREF = re.compile(
    r"\b(it|its|it's|this|that|these|those|they|them|their|theirs|he|she|him|his|her|same|again|more|another|other|"
    r"else|also|above|previous|earlier|before|last|first|then|instead|too|why|how come|example|examples)\b", re.I)
_MORE = re.compile(r"\b(more|another|other|else|further|deeper|in detail|continue|go on)\b", re.I)


def looks_like_followup(question: str) -> bool:
    """A question that only makes sense with the one before it."""
    words = re.findall(r"\w+", question)
    return len(words) <= 4 or bool(_BACKREF.search(question))


def wants_more(question: str) -> bool:
    return bool(_MORE.search(question))


def exchanges(conn, conversation_id: int | None) -> list[tuple[str, str]]:
    """The conversation so far as (question, answer) pairs, oldest first."""
    if not conversation_id:
        return []
    pairs: list[tuple[str, str]] = []
    for row in conn.execute("SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id", (conversation_id,)):
        text = row["content"]
        if row["role"] == "user":
            pairs.append((text[len(PHOTO_MARK):] if text.startswith(PHOTO_MARK) else text, ""))
        elif pairs and not pairs[-1][1]:
            pairs[-1] = (pairs[-1][0], text)
    return pairs


def recent_questions(conn, user_id: int, exclude_conversation: int | None, hours: int = 12, limit: int = 6) -> list[str]:
    """The person's latest questions from their other sessions, newest last."""
    since = (datetime.now(SCHOOL_TZ) - timedelta(hours=hours)).isoformat(timespec="seconds")
    rows = conn.execute(
        """SELECT m.content FROM messages m JOIN conversations c ON c.id = m.conversation_id
           WHERE c.user_id = ? AND m.role = 'user' AND m.created_at >= ? AND c.id != ?
           ORDER BY m.id DESC LIMIT ?""",
        (user_id, since, exclude_conversation or -1, limit),
    ).fetchall()
    return [r["content"][len(PHOTO_MARK):] if r["content"].startswith(PHOTO_MARK) else r["content"] for r in rows][::-1]


def context_block(pairs: list[tuple[str, str]], in_history: int, recent: list[str]) -> str:
    """Reminders for the model: questions older than the replayed history, and (in a new session)
    the person's recent questions from other sessions."""
    parts = []
    older = pairs[: max(0, len(pairs) - in_history)]
    if older:
        parts.append("Earlier questions in this conversation, oldest first (the full exchanges are no longer shown):\n"
                     + "\n".join(f"{i}. {q[:200]}" for i, (q, _a) in enumerate(older, 1)))
    if recent and not pairs:
        parts.append("Questions this person asked recently in their other sessions, oldest first. Use them only if "
                     "they refer back to something they asked before:\n" + "\n".join(f"- {q[:200]}" for q in recent))
    return "<memory>\n" + "\n\n".join(parts) + "\n</memory>\n\n" if parts else ""


# --------------------------------------------------------------------------- questions about the conversation

# "My name is Riya", "call me Riya Sharma": one or two capitalised words, stopping at punctuation.
_NAME_SAID = re.compile(r"\b(?i:my name is|my name's|i am called|call me)\s+([A-Z][a-z'-]+(?: [A-Z][a-z'-]+)?)")
_NOT_A_NAME = {"What", "Who", "How", "Why", "When", "Where", "And", "But", "Please", "Can", "Is", "Do", "I"}
_CLASS_SAID = re.compile(r"\b(?:i am|i'm|im) (?:in|from) (?:class|grade|std\.?|standard)\s*(\d{1,2})\b", re.I)


def said_name(texts: list[str]) -> str | None:
    """The name the person gave in the chat ("My name is Riya"), the latest one first."""
    for text in reversed(texts):
        said = _NAME_SAID.search(text)
        if said:
            words = [w for w in said.group(1).split() if w not in _NOT_A_NAME]
            if words:
                return " ".join(words)
    return None


def _quote(text: str, limit: int = 300) -> str:
    text = " ".join(text.split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def meta_answer(question: str, pairs: list[tuple[str, str]], account_name: str | None, account_grade,
                recent: list[str]) -> str | None:
    """Answers questions about the conversation itself, or None for any other question."""
    q = question.lower().strip()
    asked = [p[0] for p in pairs]

    def about_questions(word: str) -> bool:
        return bool(re.search(rf"\b(?:{word})\b.{{0,30}}\b(question|query|prompt|thing i asked|message)\b", q)
                    or re.search(rf"\bwhat did i ask\b.{{0,15}}\b(?:{word})\b", q) or re.search(rf"\b(?:{word})\b.{{0,15}}\bi asked\b", q))

    if re.search(r"\bwhat('?s| is| was) my name\b|\bdo you (know|remember) my name\b|\bwho am i\b", q):
        name = said_name([*asked, question])  # "My name is Riya. What's my name?" counts too
        if name:
            return f"You told me your name is **{name}**."
        if account_name and account_name != "Learner":
            return f"Your name is **{account_name}**."
        return "You haven't told me your name yet. You can say, for example, \"My name is Riya\"."
    if re.search(r"\b(which|what) (class|grade|standard) (am i|i am|i'm)\b", q):
        for text in [question, *reversed(asked)]:
            said = _CLASS_SAID.search(text)
            if said:
                return f"You told me you're in **Class {said.group(1)}**."
        if account_grade:
            return f"You're in **Class {account_grade}**."
        return "You haven't told me your class yet."
    if about_questions("first|1st"):
        if asked:
            return f"Your first question in this conversation was:\n\n> {_quote(asked[0])}"
        if recent:
            return f"This is a new session. The earliest question you asked recently was:\n\n> {_quote(recent[0])}"
        return "This is the first question of our conversation."
    if about_questions("last|previous|earlier|before|recent") or re.search(r"\bwhat did i (just )?ask\b|\bwhat was i asking\b", q):
        if asked:
            return f"Your previous question was:\n\n> {_quote(asked[-1])}"
        if recent:
            return "This is a new session. Your recent questions in other sessions were:\n\n" + "\n".join(f"- {_quote(r, 160)}" for r in recent)
        return "This is the first question of our conversation."
    if re.search(r"\b(summari[sz]e|recap|sum up)\b.{0,25}\b(chat|conversation|session|discussion|talk)\b|\bwhat (have|did) we (talk|discuss|cover)", q) \
            or re.search(r"\b(all|list) (of )?(my|the) questions\b|\bwhat (all )?(have|did) i asked\b", q):
        if not asked:
            return "We haven't talked about anything yet in this conversation."
        lines = "\n".join(f"{i}. {_quote(text, 160)}" for i, text in enumerate(asked, 1))
        return f"Here's what you've asked so far in this conversation:\n\n{lines}"
    if re.search(r"\b(repeat|say again|say that again)\b|\b(your|the) (last|previous) (answer|reply|response)\b", q):
        answered = [p for p in pairs if p[1]]
        if answered:
            return f"Here's my previous answer again:\n\n{answered[-1][1]}"
        return "I haven't answered anything yet in this conversation."
    return None


def shown_headings(answer: str) -> set[str]:
    """The notes sections a previous notes-mode answer showed ("#### Chapter 10: Plants › Photosynthesis")."""
    return {line[5:].strip() for line in answer.splitlines() if line.startswith("#### ")}
