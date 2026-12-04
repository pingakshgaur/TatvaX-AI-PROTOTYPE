# TatvaX v2.8

**A multilingual, offline-resilient AI learning platform and school companion for Indian schools — powered by TatvAI for students, teachers, and principals.**

Students ask questions by typing, speaking, or attaching photos in any of **16 Indian languages**, receive step-by-step explanations grounded in their school's own study notes, practise with adaptive assessments and spaced repetition, and track progress with gamification. Teachers and school leaders get **TatvAI as a role-aware staff assistant** (lesson plans, worksheets with answer keys, circulars, report-card remarks, and live school analytics), alongside a Markdown curriculum CMS, assignment tracker, hierarchical Discord-style RBAC, and printable PDF reports.

[Try the Live Portfolio Demo (tatvax.vercel.app)](https://tatvax.vercel.app) · [Watch the v1 prototype in action](https://youtu.be/hqo_TAZh0ls)

| Capability | Summary |
|---|---|
| **Languages** | 16 Indian languages (LTR + Urdu RTL), script detection, 14-language Roman transliteration |
| **AI Providers** | 12 built-in providers (NVIDIA default, Gemini, Groq, OpenRouter, OpenAI, Claude, Mistral, DeepSeek, Together, xAI, Ollama, Custom) + full offline Notes Mode |
| **Access Control** | Hierarchical Discord-style RBAC (`Owner > Admin > Teacher > ... > Student`) with 12 granular permissions |
| **Mobile & LAN** | Phone-first PWA with bottom tab bar, swipe gestures, haptics, wake lock, QR code onboarding, and single-port HTTP + HTTPS LAN server |
| **Backend & Storage** | Python 3.10+ / Flask 3.1, SQLite (WAL mode, 18 core tables), BM25 Indic-safe search, NDJSON streaming |
| **Frontend** | React 18, React Router 7, Vite 6, custom zero-framework design system (5 themes), KaTeX math, self-hosted fonts |
| **Quality Assurance** | 210 automated `pytest` tests across 14 suites, GitHub Actions CI (Python 3.11 & 3.13 + Node 20 build) |

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Core Features in Depth](#core-features-in-depth)
  - [TatvAI: Role-Aware AI Companion](#tatvai-role-aware-ai-companion)
  - [Multilingual Engine (16 Indian Languages)](#multilingual-engine-16-indian-languages)
  - [Voice Input & Read-Aloud](#voice-input--read-aloud)
  - [Assessments & Evaluation](#assessments--evaluation)
  - [Spaced Repetition Review Deck](#spaced-repetition-review-deck)
  - [Study Notes & Content Library](#study-notes--content-library)
  - [Gamification & Motivation](#gamification--motivation)
  - [Assignments, To-Do Planner & PDF Exports](#assignments-to-do-planner--pdf-exports)
  - [Hierarchical Roles & Permissions (RBAC)](#hierarchical-roles--permissions-rbac)
  - [Phone-First Mobile UX, LAN Mode & PWA](#phone-first-mobile-ux-lan-mode--pwa)
- [AI Providers & Configuration](#ai-providers--configuration)
- [Quick Start](#quick-start)
  - [Demo School (For Presentations)](#demo-school-for-presentations)
  - [Use TatvaX on Your Phone (LAN Mode)](#use-tatvax-on-your-phone-lan-mode)
  - [Development Mode](#development-mode)
- [Environment Variables Reference](#environment-variables-reference)
- [Database Schema & Storage](#database-schema--storage)
- [Project Structure & Backend Modules](#project-structure--backend-modules)
- [Complete API Reference](#complete-api-reference)
- [Frontend Architecture & Design System](#frontend-architecture--design-system)
- [Security & Privacy Model](#security--privacy-model)
- [Testing & CI/CD](#testing--cicd)
- [Production Deployment](#production-deployment)
- [Version History (v1 to v2.8)](#version-history-v1-to-v28)
- [Known Limitations](#known-limitations)
- [License](#license)

---

## System Architecture

TatvaX is a self-contained web application where a **Flask 3.1** backend serves both a JSON/NDJSON API under `/api/*` and the pre-built **React 18 + Vite 6** single-page application from `frontend/dist/`. All persistent state lives in a single **SQLite** database running in Write-Ahead Logging (WAL) mode, enabling concurrent readers while AI answers stream.

```mermaid
flowchart TB
    subgraph Clients["Clients (Desktop / Phone / Installed PWA)"]
        Browser["React 18 SPA + Service Worker (sw.js)"]
        Voice["Web Speech API / 16 kHz PCM Recorder"]
        Photo["Canvas Photo Downscaler (JPEG <= 1.1 MB)"]
    end

    subgraph Server["TatvaX Server (run.py / Gunicorn gthread)"]
        Dual["Dual HTTP/HTTPS Listener (--lan) or WSGI"]
        Flask["Flask App Factory (tatvax/__init__.py)"]
        Guards["Security Hooks: JSON CSRF, Rate Limiter, AI Settings Sync, CSP"]
        BP["11 Blueprints (/api/*, /api/admin/*, /api/demo/*, /api/network/*)"]
        SPA["Static & SPA Fallback (frontend/dist)"]
    end

    subgraph Core["Core Engines (tatvax/)"]
        Tutor["Tutor & Staff Companion (tutor.py, staff.py, memory.py, followups.py)"]
        AI["AIService (12 Providers + Vision + ThinkFilter)"]
        BM25["LibraryIndex (Unicode/Indic BM25 Search)"]
        Quiz["QuizMaster (AI Parallel Batch / Offline Bank)"]
        Trans["Translator (AI -> Google gtx -> MyMemory)"]
        Speech["Speech (gTTS + Google Chromium STT)"]
        RBAC["Discord-Style RBAC (roles.py)"]
        Gamify["Gamification & Leitner Review (gamification.py, review.py)"]
    end

    subgraph Storage["Persistence & Content"]
        DB[("SQLite WAL (instance/tatvax.db)")]
        Content["Bundled Markdown Notes & JSON Quiz Banks (content/)"]
        Certs["Self-Signed LAN TLS Certs (instance/certs/)"]
    end

    Browser -->|HTTP/HTTPS JSON & NDJSON| Dual
    Voice -->|Base64 PCM -> /api/stt| Dual
    Photo -->|Base64 JPEG -> /api/chat| Dual
    Dual --> Flask --> Guards --> BP
    Flask --> SPA
    BP --> Tutor & Quiz & Trans & Speech & RBAC & Gamify
    Tutor --> AI & BM25 & Trans
    Quiz --> AI & Trans
    Core --> DB
    Content -->|Seeded on boot| DB
    Dual -.-> Certs
```

### Key Architectural Decisions

- **Zero-downtime offline fallback**: Every AI call raises `AIUnavailable` on missing keys, rate limits, or network outages. Chat automatically falls back to BM25 notes search (for students) or database-backed staff templates (for teachers/principals), assessments fall back to the bundled 57-question bank, and translation falls back to Google Translate (`gtx`) and MyMemory.
- **NDJSON streaming (`application/x-ndjson`)**: `POST /api/chat` opens a dedicated SQLite connection for the streaming generator and yields line-delimited JSON events (`start`, `delta`, `replace`, `done`, `error`) with `X-Accel-Buffering: no`. If the user clicks Stop or disconnects mid-stream, `GeneratorExit` still persists the question and partial reply.
- **Multi-process consistency**: When deployed with multiple Gunicorn workers, `sync_ai_settings()` checks a lightweight signature of AI rows in `settings` before `/api/*` requests so changes made in the Teacher Console propagate to every worker automatically. `TATVAX_SHARED_RATE_LIMIT=1` moves sliding-window rate limits into SQLite (`BEGIN IMMEDIATE`), and the generated secret key is atomically linked into `instance/secret_key`.
- **OS certificate trust**: On startup, `truststore.inject_into_ssl()` delegates outgoing HTTPS verification to the host OS trust store so school or enterprise TLS proxies do not break AI or translation requests, while `tatvax/network.py` preserves the original `ssl.SSLContext` for serving inbound LAN HTTPS.

---

## Core Features in Depth

### TatvAI: Role-Aware AI Companion

TatvAI adapts its system prompt, context injection, starter prompts, follow-up suggestions, and analytics behaviour based on the caller's persona (`staff.persona(conn, user)`):

| Persona | Who Gets It | Behaviour | Analytics & XP |
|---|---|---|---|
| **`student`** | Guests, students, and students holding extra roles (e.g., Class Monitor with a `grade` set) | Warm, patient step-by-step tutor using everyday Indian examples (cricket, rupees, rotis, monsoon), LaTeX math, and a short practice check. Grounded in school notes (or `school-faq.md` in TatvAI mode). Includes Tele-MANAS (`14416`) safety guidance. | Earns XP, streaks, daily goal progress, badges, and feeds class analytics. |
| **`teacher`** | Staff without a `grade` who hold at least one staff permission (without `manage_roles`) | Professional colleague for lesson plans (CBSE/ICSE/state boards), worksheets, question papers with answer keys/rubrics, report-card remarks, parent circulars, PTM agendas, and student support. | Earns no XP/badges; excluded from student analytics and leaderboard. |
| **`leader`** | Owner, Admin, and any staff member with `manage_roles` | Everything in `teacher`, plus school-wide performance reviews, staff appraisals, annual/term planning, admissions, budgets, inspections, and board compliance. | Earns no XP/badges; excluded from student analytics and leaderboard. |

**Permission-scoped `<school_data>`**: When a teacher or leader chats with TatvAI, `staff.school_data()` injects live summaries strictly gated by their RBAC permissions:
- `view_analytics`: student counts, 7-day active learners & questions, all-time assessment average, subject averages (lowest first), and per-class averages.
- `view_students`: up to 60 student summaries and flagged learners needing attention (`average < 55%` or inactive `>= 7` days).
- `manage_assignments`: up to 8 active assignments with completion ratios, averages, and unfinished student lists.
- `view_feedback`: 30-day feedback count and latest 3 messages.

**Offline staff assistant**: Without an AI key, `staff.offline_answer()` handles common requests directly from SQLite, the study notes, and the question bank — including *"How are my students doing this week?"*, *"Which students need extra help?"*, *"Who hasn't finished the latest assignment?"*, *"Write report card remarks for [Student]"*, *"Make a lesson plan on [topic] for Class [N]"*, *"Create a 10-question worksheet on [subject] with answers"*, and *"Draft a circular to parents about [event]"*.

**Conversation memory (`tatvax/memory.py`)**:
- Replays up to 24 messages (`HISTORY_MESSAGES = 24`), stripping `<relevant_notes>` from older turns (keeping only the latest 2 user turns) and compacting earlier questions into a `<memory>` summary block.
- In a new conversation, injects up to 6 recent questions asked by the same user in other sessions within the last 12 hours.
- Recognizes user-stated names (`"My name is Riya"`) and classes, resolves follow-up back-references (`"what are its products?"`, `"tell me more"` without repeating already-shown sections), and answers meta-questions (`"what was my first question?"`, `"summarize our chat"`) even offline.

**Streaming follow-up suggestions (`tatvax/followups.py`)**:
- The model appends `@@FOLLOWUPS@@` followed by 3 novel follow-up questions in the same completion (zero extra API calls). `FollowupSplitter` strips the marker and tail cleanly across arbitrary stream chunk boundaries.
- In Notes Mode (or if the model omits follow-ups), `followups.from_notes()` suggests neighbouring topics from the same chapter.

**Photo questions**:
- Students with the `photo_questions` permission can attach or paste a photo of a textbook problem.
- `frontend/src/lib/photo.js` downscales images client-side on an HTML5 `<canvas>` (JPEG, white background for transparent PNGs, stepping down from `1600px @ 0.85` to `800px @ 0.60` until `<= 1.45M` chars / ~1.1 MB).
- On NVIDIA, photo questions automatically route to `nvidia/nemotron-3.5-super-vl-120b-a12b` while text questions stay on the chosen text model. Gemini, OpenAI, and Claude handle photos natively. Photos are never stored on disk or in the database; only a `[Photo] ` prefix is recorded in message history.

---

### Multilingual Engine (16 Indian Languages)

TatvaX supports **16 languages** (`tatvax/languages.py`) across chat, assessments, translation, speech, and UI localization:

| Code | English Name | Native Name | Speech Locale (BCP-47) | Direction | Roman Transliteration |
|---|---|---|---|---|---|
| `en` | English | English | `en-IN` | `ltr` | N/A |
| `hi` | Hindi | हिन्दी | `hi-IN` | `ltr` | Yes |
| `bn` | Bengali | বাংলা | `bn-IN` | `ltr` | Yes |
| `mr` | Marathi | मराठी | `mr-IN` | `ltr` | Yes |
| `te` | Telugu | తెలుగు | `te-IN` | `ltr` | Yes |
| `ta` | Tamil | தமிழ் | `ta-IN` | `ltr` | Yes |
| `gu` | Gujarati | ગુજરાતી | `gu-IN` | `ltr` | Yes |
| `kn` | Kannada | ಕನ್ನಡ | `kn-IN` | `ltr` | Yes |
| `ml` | Malayalam | മലയാളം | `ml-IN` | `ltr` | Yes |
| `pa` | Punjabi | ਪੰਜਾਬੀ | `pa-IN` | `ltr` | Yes |
| `or` | Odia | ଓଡ଼ିଆ | `or-IN` | `ltr` | Yes |
| `as` | Assamese | অসমীয়া | `as-IN` | `ltr` | Yes |
| `ur` | Urdu | اردو | `ur-IN` | `rtl` | No |
| `ne` | Nepali | नेपाली | `ne-NP` | `ltr` | Yes |
| `sa` | Sanskrit | संस्कृतम् | `sa-IN` | `ltr` | Yes |
| `gom` | Konkani | कोंकणी | `kok-IN` | `ltr` | Yes |

- **Script-based language detection (`detect_language`)**: Inspects Unicode script ranges and disambiguates Devanagari languages using whole-word tokens (e.g., Marathi `ळ` / whole-word lexicon so Hindi words like `"हमला"` are not misclassified as Marathi; Nepali lexicon) and Bengali-Assamese (`ৰ`, `ৱ`).
- **Roman transliteration (`frontend/src/lib/transliterate.js`)**: Rule-based ISCII/Unicode transliterator for 14 Brahmic scripts (handling schwa deletion, Tamil consonant softening, Malayalam chillu & `ന്റ`, Punjabi tippi/addak, and nukta). Users can toggle between Native Script and Romanized UI in Settings.
- **3-tier translation pipeline (`tatvax/translation.py`)**:
  1. Active AI provider (preserves Markdown, LaTeX, and exact line counts).
  2. Google Translate `gtx` endpoint (chunked at 3,500 chars, `@lru_cache(maxsize=512)`).
  3. MyMemory public API (for strings `<= 480` chars, `@lru_cache(maxsize=512)`).
  - Set `TATVAX_WEB_TRANSLATION=off` to disable tiers 2 and 3 for strict data privacy.
  - Batch helper `translate_lines()` translates entire offline quizzes or follow-up lists in a single request.

---

### Voice Input & Read-Aloud

- **Speech-to-Text (STT)**:
  - **Primary**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with live interim results in Chrome and Edge, paired with a 5-bar Web Audio API `AnalyserNode` microphone level meter.
  - **Automatic Server Fallback (`POST /api/stt`)**: On Brave, Firefox, or whenever the browser speech service returns `network` / `service-not-allowed` / `language-not-supported`, `frontend/src/lib/voice.js` switches to recording mono audio via `AudioContext` + `ScriptProcessorNode`, calibrates room noise, detects 1.3 s of silence (up to 15 s max), downsamples to **16 kHz 16-bit PCM**, and sends base64 PCM to `tatvax/speech.py` (which forwards to Google's Chromium speech endpoint; disable via `TATVAX_WEB_SPEECH=off`).
  - On phones over plain HTTP, tapping the microphone displays a guided prompt with a one-tap link to the `https://` LAN address.
- **Text-to-Speech (TTS)**:
  - Prefers browser `window.speechSynthesis` (matching `{lang}-in` first, then `{lang}`, at rate `0.95`).
  - Falls back to `POST /api/tts` using in-memory `gTTS` (`@lru_cache(maxsize=64)`, no temp files written to disk).
  - `speech.clean_for_speech()` strips Markdown, code fences, emoji, and converts LaTeX (`\frac`, `\sqrt`, `\pi`, `^2`, etc.) into readable symbols while preserving every Indic vowel sign (matra).

---

### Assessments & Evaluation

- **Builder (`frontend/src/pages/Assessments.jsx`, `tatvax/quiz.py`)**:
  - Combine **multiple subjects** in a single assessment, optionally specify a topic, choose **3 to 30 questions** (presets: 5, 10, 15, 20, 30), difficulty (`easy`, `medium`, `hard`, `mixed`), and mode:
    - **Practice**: Immediate feedback and explanation after each question, with answer-streak combos.
    - **Exam**: Answer in any order with a question navigator grid, flag-for-review, local draft auto-save (`tatvax.quiz-draft.<id>`), swipe navigation on touch devices, and bulk grading on submit (answers cannot be peeked before submission).
    - **Timed**: Exam mode with a server-anchored countdown (`easy`: 45 s/Q, `medium`/`mixed`: 60 s/Q, `hard`: 90 s/Q, plus 30 s network grace). Haptic warning at 30 seconds remaining and auto-submit at 0. Late submissions are graded but earn no timed bonus or Speedster badge.
- **Generation**:
  - With AI enabled, longer assessments are generated in parallel batches of 5 (`ThreadPoolExecutor`) with strict JSON schema validation and option shuffling.
  - Without AI, questions are drawn from `content/quizzes/*.json` (57 questions across 4 subjects) and batch-translated in a single request when needed.
- **Resuming, Fairness & Review**:
  - Unfinished assessments and assignments can be resumed from Assessment History or Assignments with remaining server time intact.
  - Per-subject scoring splits mixed assessments accurately so every subject is graded only on its own questions.
  - One-click **Retry my mistakes** (`POST /api/quiz/:id/retry`), **Explain my mistakes** (pre-fills Chat with missed questions), **Retake** (reshuffled), **Add to to-do**, and **PDF Export** (`/print/assessment/:id`).
  - Assignment attempts cannot be deleted; concurrent double-submission is prevented.

---

### Spaced Repetition Review Deck

Implemented in `tatvax/review.py` and `frontend/src/pages/Review.jsx`:

- Every incorrect or skipped question in a finished assessment is automatically fingerprinted and added (or reset) to **Box 0** of the student's review deck. Existing databases automatically backfill past mistakes on upgrade.
- **6-Box Leitner Schedule**:

| Box | Status | Next Review Interval |
|---|---|---|
| Box 0 | New / Just missed | Today (`0` days) |
| Box 1 | Learning | Tomorrow (`1` day) |
| Box 2 | Reinforcing | `3` days |
| Box 3 | Familiar | `7` days |
| Box 4 | Strong | `16` days |
| Box 5 | **Mastered** | Retired (`35` days) |

- Correct answers advance the card one box and award **+2 XP** (capped at **40 XP/day**). Incorrect answers reset the card to Box 0 (due tomorrow) and increment `lapses`. Sessions serve up to 20 due cards at a time, filterable by subject.

---

### Study Notes & Content Library

- **Database-backed CMS (`tatvax/knowledge.py`, `tatvax/admin.py`)**:
  - Bundled Markdown files in `content/subjects/` and `content/helpdesk/` seed the `documents` table on first run (tracked via `content_seeded` in `settings` so future upgrades import newly bundled notes without overwriting teacher edits or deletions).
  - Teachers with `manage_content` can create, edit (with live Markdown preview), and delete subjects or school information pages; changes take effect immediately for TatvAI, search, and assessments.
- **Unicode & Indic-Safe BM25 Search (`LibraryIndex`)**:
  - Splits documents on `#`/`##`/`###` headings and bold topic lines (`**Topic**`).
  - Tokenizes across all Unicode Letter/Mark/Number (`LMN`) categories so Indic words with matras and viramas stay intact, filters English + Hindi stopwords, applies light English plural stemming, and computes BM25 (`k1 = 1.4, b = 0.75`) with lazy invalidation whenever `documents.updated_at` changes.
  - Slugs preserve non-Latin scripts (`slugify("विज्ञान") -> "विज्ञान"`).
- **Reader Experience (`frontend/src/pages/Library.jsx`)**:
  - Sticky reading-progress bar, `IntersectionObserver` chapter table of contents, server-synced chapter read checkmarks (`PUT /api/library/:slug/read`), coloured `example` / `note` / `formula` callouts, per-chapter "Quiz me" and "To-do" buttons, per-topic "Ask AI Companion", Web Share API sharing, PDF export, and `.md` download.
- **Bundled Curriculum (`content/`)**:

| Document | Kind | Chapters (H2) | Topics | Bundled Quiz Bank |
|---|---|---:|---:|---:|
| `content/subjects/mathematics.md` | `subject` | 13 | 60 | 15 questions (5 easy, 7 med, 3 hard) |
| `content/subjects/science.md` | `subject` | 13 | 116 | 14 questions (5 easy, 7 med, 2 hard) |
| `content/subjects/english.md` | `subject` | 12 | 105 | 14 questions (5 easy, 8 med, 1 hard) |
| `content/subjects/social-studies.md` | `subject` | 10 | 119 | 14 questions (4 easy, 8 med, 2 hard) |
| `content/helpdesk/school-faq.md` | `helpdesk` | 10 | 96 | — |
| **Total** | **5 docs** | **58** | **496** | **57 questions** |

---

### Gamification & Motivation

Implemented in `tatvax/gamification.py` and `frontend/src/components/Celebration.jsx`:

- **Level Curve**: Cumulative XP required for level $L$ is $\text{XP}(L) = 50 \cdot L \cdot (L - 1)$ (Level 1 = 0, Level 2 = 100, Level 3 = 300, Level 4 = 600, Level 5 = 1,000, ...).
- **XP Awards & Anti-Farming Caps**:
  - Asking a question: **+5 XP** (capped at **100 XP/day**).
  - First activity of the day: **+10 XP** daily bonus.
  - Meeting the adjustable daily goal (default 5 actions/day, configurable 1–50): **+15 XP** (once per day).
  - Completing an assessment: **+10 XP** + **+5 XP per correct answer**, plus **+20 XP** Perfect Bonus (`100%` on `>= 5` questions) and **+10 XP** Timed Bonus (`>= 80%` on time) — total assessment XP capped at **250 XP/day**.
  - Spaced repetition review: **+2 XP** per correct card (capped at **40 XP/day**).
- **Streaks & School Clock**: Consecutive active days follow `TATVAX_UTC_OFFSET_MINUTES` (default `330` = IST) rather than UTC or client clocks; streaks remain alive through the next day.
- **13 Achievements Across 4 Rarities** (with full-screen canvas confetti, Web Audio arpeggio chimes, and Android haptics):

| Rarity | Badge ID | Title | Unlock Requirement |
|---|---|---|---|
| **Common** | `first_question` | First Step | Ask your first question |
| **Common** | `first_quiz` | Quiz Starter | Finish your first assessment |
| **Rare** | `curious_25` | Curious Mind | Ask 25 questions |
| **Rare** | `streak_3` | On Fire | Learn 3 days in a row |
| **Rare** | `polyglot` | Polyglot | Learn in 3 different languages |
| **Rare** | `all_rounder` | All-Rounder | Ask questions in 4 different subjects |
| **Rare** | `explorer` | Explorer | Take assessments in 3 different subjects |
| **Epic** | `perfect_quiz` | Perfectionist | Score 100% on an assessment of 5+ questions |
| **Epic** | `marathon` | Marathon Mind | Finish an assessment of 20+ questions |
| **Epic** | `speedster` | Speedster | Score 80%+ on time in a timed assessment |
| **Epic** | `quiz_master` | Quiz Master | Finish 10 assessments |
| **Legendary** | `streak_7` | Unstoppable | Learn 7 days in a row |
| **Legendary** | `scholar_100` | Scholar | Ask 100 questions |

- **Weekly Class Leaderboard**: Ranks registered students (excluding staff and opt-outs) by XP earned over the last 7 days.

---

### Assignments, To-Do Planner & PDF Exports

- **Assignments (`tatvax/assignments.py`)**:
  - Teachers (`manage_assignments`) create **assessment** assignments (questions generated once and reshuffled per student) or **reading** assignments targeting a specific class (1–12) or every class, with optional due dates and instructions.
  - The Teacher Console tracks who is `todo`, `started`, or `done`, recording the **first-try score** alongside the **best score** and attempt count.
- **Study To-Do Planner (`tatvax/todos.py`, `frontend/src/pages/Todos.jsx`)**:
  - Up to **500 tasks** per learner with notes (up to 4,000 chars), priority (`low`, `medium`, `high`, `urgent`), due date, subject link, internal page link (e.g., from assessment results or study note chapters), up to 8 tags, and up to 30 subtasks.
  - Views for All, Active, Today, Upcoming, Overdue, and Done; drag-and-drop manual reordering, duplication, undoable delete (6-second undo toast), bulk actions, a Profile Menu quick panel, and a once-a-day due reminder toast.
- **Same-Page Multi-Format Exports (`frontend/src/components/ExportMenu.jsx`, `frontend/src/lib/exportDoc.js`)**:
  - Every **Export** button (Study Notes, Subjects, Assessment Results, Assessment History, Progress, Settings, and Admin Console student tables) opens a compact same-page dropdown menu offering **PDF Document (`.pdf`, via lazy-loaded `jspdf`)**, **Word Document (`.doc`)**, **Markdown (`.md`)**, and **PNG Image Card (`.png`)** downloads directly on the page (no print tab or `Ctrl+P` needed).
  - All exported files embed **TatvaX AI** and deployment URL watermarks (configured centrally via `WATERMARK_URL` in `frontend/src/lib/exportDoc.js`).

---

### Hierarchical Roles & Permissions (RBAC)

Implemented in `tatvax/roles.py` and `frontend/src/pages/Roles.jsx`, modeled after Discord's ranked role ladder:

- **Built-in Ladder**: `Owner` (position `1,000,000`, immutable, all permissions) → `Admin` (position `3`, `administrator`) → `Teacher` (position `2`, teaching + learning permissions) → custom roles in between (up to 50 total) → `Student` (position `0`, base role held by everyone including guests).
- **12 Granular Permissions**:

| Group | Permission ID | Description |
|---|---|---|
| **Management** | `administrator` | Grants every permission (including future ones). |
| **Management** | `manage_roles` | Create, edit, reorder, delete, and assign roles below your own rank. |
| **Management** | `manage_ai` | Configure AI providers, models, base URLs, and save/reveal API keys. |
| **Teaching** | `manage_content` | Create, edit, and delete subjects and school information documents. |
| **Teaching** | `manage_assignments` | Create/manage class assignments and view student completion & scores. |
| **Teaching** | `view_students` | View the students roster and download any student's progress report. |
| **Teaching** | `view_analytics` | View class analytics (questions, languages, subject averages). |
| **Teaching** | `view_feedback` | Read learner/parent feedback messages. |
| **Learning** | `ask_tutor` | Ask TatvAI about subjects, studies, and school information. |
| **Learning** | `photo_questions` | Attach photos to TatvAI questions. |
| **Learning** | `take_assessments` | Start assessments, retakes, retries, and assignment quizzes. |
| **Learning** | `use_translator` | Use the 16-language translator and inline answer translation. |

- **Strict Hierarchy Rules**:
  - You can only create, edit, move, delete, or assign roles strictly **below** your own highest role.
  - You cannot grant or revoke a permission you do not hold yourself.
  - You cannot modify the roles of any user ranked **at or above** you.
  - Only the **Owner** can transfer ownership (`POST /api/admin/owner/transfer`, confirmed with password); the former Owner retains the `Admin` role.
  - A student with a `grade` set who also holds a staff role (e.g., *Class Monitor* with `view_analytics`) stays classified as a student in class lists, leaderboard, and TatvAI persona.

---

### Phone-First Mobile UX, LAN Mode & PWA

- **Dual-Protocol Single-Port Server (`tatvax/network.py`)**:
  - Starting with `python run.py --lan` binds to `0.0.0.0` and uses `make_dual_server()`, a threaded Werkzeug server that peeks at the first byte of each TCP connection (`socket.MSG_PEEK`): `0x16` (TLS ClientHello) is wrapped with an auto-generated **EC SECP256R1** self-signed X.509 certificate (825-day validity, SANs for `localhost` + all LAN IPv4s, cached in `instance/certs/`), while all other connections are served over plain HTTP on the **same port**.
  - Prints both the network URL and a half-block Unicode **QR code** directly in the terminal, and exposes `/api/network` + `/api/network/qr.svg` in the app under **Profile menu > On your phone**.
- **Phone-First Interface (`frontend/src/styles/mobile.css`, `frontend/src/lib/mobile.js`, `MobileNav.jsx`)**:
  - Fixed 5-tab bottom navigation bar (`Overview`, `Subjects`, `TatvAI`, `Assessments`, `More`) at `<= 760px` with live badge counts.
  - Touch gestures: left-edge swipe (`startX < 28px`) opens the navigation drawer; horizontal swipe moves between exam questions.
  - Virtual keyboard awareness (`visualViewport` toggles `html.keyboard-open` and `--keyboard-inset` so the chat composer stays above the keyboard and the bottom bar hides).
  - Android haptic vibration (`tap`, `correct`, `incorrect`, `success`, `warning`), Screen Wake Lock during assessments, iOS 16px anti-zoom inputs, safe-area inset padding, and native Web Share API.
- **Installable PWA (`manifest.webmanifest`, `sw.js`)**:
  - Standalone display mode, 4 home-screen shortcuts (`Ask TatvAI`, `Subjects`, `Assessments`, `Review deck`), and `share_target` (`GET /tatvai?q=...`) so text shared from other apps opens directly in TatvAI.
  - Service Worker (`tatvax-2.8.0`): precaches app shell, cache-first for hashed `/assets/*` (trimmed to 150 entries), network-first with cache fallback for `/api/bootstrap`, `/api/library`, `/api/me`, and `/api/progress`.

---

## AI Providers & Configuration

`tatvax/ai.py` supports **12 AI providers** out of the box. Every provider retains its own saved API key, model, and optional base URL in the `settings` table, and teachers (`manage_ai`) can switch providers, load available models, and test connections with latency readouts in **Teacher console > AI settings** without restarting the server.

| Provider ID | Name | SDK / Protocol | Environment Variable(s) | Default Model | Notes |
|---|---|---|---|---|---|
| `nvidia` | **NVIDIA** *(default)* | OpenAI-compatible | `NVIDIA_API_KEY` | `nvidia/nemotron-3-super-120b-a12b` | Free key (`nvapi-`), ~40 req/min; `enable_thinking: False` for fast TTFT; auto-routes photos to `nvidia/nemotron-3.5-super-vl-120b-a12b`. |
| `gemini` | Google Gemini | OpenAI-compatible | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | `gemini-flash-latest` | Free tier with daily limits; native vision. |
| `groq` | Groq | OpenAI-compatible | `GROQ_API_KEY` | `openai/gpt-oss-120b` | Free tier; very low latency; `reasoning_effort: low`. |
| `openrouter` | OpenRouter | OpenAI-compatible | `OPENROUTER_API_KEY` | `openrouter/auto` | Single key for hundreds of models (free & paid). |
| `openai` | OpenAI | OpenAI-compatible | `OPENAI_API_KEY` | `gpt-5.5` | Paid; native vision; `reasoning_effort: low`. |
| `anthropic` | Anthropic Claude | Anthropic SDK | `ANTHROPIC_API_KEY` | `claude-opus-5-5` | Paid; native vision via `anthropic` package. |
| `mistral` | Mistral AI | OpenAI-compatible | `MISTRAL_API_KEY` | `mistral-large-latest` | Free experiment tier available. |
| `deepseek` | DeepSeek | OpenAI-compatible | `DEEPSEEK_API_KEY` | `deepseek-chat` | Low-cost API; also supports `deepseek-reasoner`. |
| `together` | Together AI | OpenAI-compatible | `TOGETHER_API_KEY` | *(auto-selected)* | Open models; free credits for new accounts. |
| `xai` | xAI Grok | OpenAI-compatible | `XAI_API_KEY` | *(auto-selected)* | Paid API. |
| `ollama` | Ollama (Local) | OpenAI-compatible | *(no key needed)* | *(auto-selected)* | Runs locally at `http://localhost:11434/v1`; fully private. |
| `custom` | Custom Server | OpenAI-compatible | `TATVAX_CUSTOM_API_KEY` | *(user-defined)* | Any OpenAI-compatible server URL (SSRF-checked). |

**Built-in AI resilience features**:
- **Recommended NVIDIA models**: `nvidia/nemotron-3-super-120b-a12b` (default), `deepseek-ai/deepseek-v4.1-flash`, `moonshotai/kimi-k2.6`, `mistralai/mistral-large-2-instruct`, `google/gemma-4-31b-it`.
- **`_ThinkFilter`**: Strips `<think>...</think>` reasoning blocks emitted by reasoning models even when tags split across streamed chunks.
- **Adaptive request options**: If a model rejects an optional parameter (e.g., `temperature`, `max_tokens`, `extra_body`, `reasoning_effort`), `ProviderState.dropped` remembers and omits it on subsequent calls automatically.

---

## Quick Start

**Prerequisites**: **Python 3.10+** and **Node.js 20+**.

```bash
git clone https://github.com/pingakshgaur/TatvaX-AI-PROTOTYPE.git
cd TatvaX-AI-PROTOTYPE

# 1. Backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS / Linux
pip install -r requirements.txt

# 2. Frontend (builds once into frontend/dist, which Flask serves)
cd frontend
npm install
npm run build
cd ..

# 3. Run
python run.py
```

Open **http://localhost:5000**. The **first account** you register becomes the **Owner** with full permissions. To connect an AI provider, obtain a free key from [build.nvidia.com](https://build.nvidia.com/settings/api-keys) and paste it into **Teacher console > AI settings** (or set `NVIDIA_API_KEY` in `.env`).

### Demo School (For Presentations)

```bash
python run.py --demo            # builds instance-demo/ on first run and starts TatvaX
python run.py --demo-reset      # rebuilds fresh so streaks and due dates match today
python -m tatvax.demo --reset   # build only, without starting the server
```

Starts **Sunrise Public School** in an isolated `instance-demo/` folder (leaving `instance/` untouched) with 30 days of realistic history: 7 staff members, 16 students across Classes 6–10 learning in 12 languages, 3 custom roles (*Head of Department*, *Content Editor*, *Class Monitor*), ~750 questions (including native Hindi, Tamil, and Bengali chats), 120+ assessments, review cards, 6 assignments, to-dos, and parent feedback.

A **demo bar** at the top of every page enables one-click passwordless switching between 6 personas (and a guided "What to show" checklist):

| Persona | Role | Highlights to Demonstrate |
|---|---|---|
| **Principal** | Owner | TatvAI as principal's assistant, class analytics, Discord-style Roles & Permissions, AI settings, notes CMS, PDF reports, feedback |
| **Teacher** | Teacher | TatvAI as teaching assistant (lesson plans, worksheets, struggling students), assignments & scores, students table, notes editor (no AI/Roles tabs) |
| **Class Monitor** | Student + Class Monitor | Custom role granting *only* class analytics while remaining a student in Class 8 |
| **Star student** | Student | Daily goal, 12-day streak, badges & leaderboard, review deck, assignments, assessment history, to-dos |
| **Hindi learner** | Student | Full Hindi interface, Hindi chat history, review deck, progress report PDF |
| **New visitor** | Guest | Zero-signup learning experience |

All demo accounts also accept password `tatvax-demo` (full roster in `instance-demo/DEMO_ACCOUNTS.txt`). The `/api/demo/*` endpoints return `404` unless `--demo` / `TATVAX_DEMO=1` is active.

### Use TatvaX on Your Phone (LAN Mode)

```bash
python run.py --lan             # phones on the same Wi-Fi can open it, voice input included
python run.py --demo --lan      # demo school on phones
```

1. Scan the terminal QR code (or open **Profile menu > On your phone** in the app).
2. On first visit to the `https://` URL, accept the self-signed certificate warning (**Advanced > Proceed** in Chrome/Brave/Edge, or **Show Details > visit this website** in Safari). HTTPS is required by mobile browsers for microphone access, PWA installation, and offline Service Worker caching.
3. Plain `http://` works on the same port with no warning (without voice input). Set `TATVAX_HTTPS=off` to disable HTTPS.
4. **Windows Firewall**: Allow Python on **Private** networks when prompted, and ensure Wi-Fi is set to a Private profile (not Guest Wi-Fi with client isolation).

### Development Mode

Run Flask and the Vite hot-reload server side by side (Vite proxies `/api` to `http://127.0.0.1:5000`):

```bash
# Terminal 1: Flask API on :5000
python run.py

# Terminal 2: React + Vite HMR on :5173 (or `npm run dev:lan` for phones)
cd frontend
npm run dev
```

---

## Environment Variables Reference

All variables are optional and can be placed in a `.env` file (see [`.env.example`](.env.example)):

| Variable | Default | Description |
|---|---|---|
| `NVIDIA_API_KEY` | `""` | Default NVIDIA API key (`nvapi-...`). Keys saved in the Teacher Console take priority. |
| `TATVAX_MODEL` | `nvidia/nemotron-3-super-120b-a12b` | Default NVIDIA model ID. |
| `TATVAX_AI` | `on` | Set to `off` (`0`/`false`/`no`) to disable all AI providers (Notes Mode only). |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | `""` | Optional environment key for Google Gemini. |
| `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`, `DEEPSEEK_API_KEY`, `TOGETHER_API_KEY`, `XAI_API_KEY`, `TATVAX_CUSTOM_API_KEY` | `""` | Optional environment keys for each respective AI provider. |
| `TATVAX_SECRET_KEY` | *(auto-generated)* | Flask session signing secret. Auto-generated into `instance/secret_key` if unset. |
| `TATVAX_TEACHER_CODE` | `""` | Optional invite code allowing new registrants to receive the `Teacher` role. |
| `TATVAX_SECURE_COOKIES` | `0` | Set to `1` in production over HTTPS (`SESSION_COOKIE_SECURE`). |
| `TATVAX_BEHIND_PROXY` | `0` | Set to `1` behind Nginx / load balancer to enable Werkzeug `ProxyFix`. |
| `TATVAX_INSTANCE_DIR` | `instance/` | Directory for SQLite DB, secret key, and LAN TLS certs. |
| `TATVAX_DATABASE` | `instance/tatvax.db` | Path to the SQLite database file. |
| `TATVAX_CONTENT_DIR` | `content/` | Directory containing bundled Markdown notes and JSON quiz banks. |
| `TATVAX_FRONTEND_DIST` | `frontend/dist/` | Path to the built React bundle served by Flask. |
| `TATVAX_HOST` | `127.0.0.1` (`0.0.0.0` with `--lan`) | Bind address for `run.py`. |
| `PORT` / `TATVAX_PORT` | `5000` | Listening port (`PORT` takes precedence over `TATVAX_PORT`). |
| `TATVAX_DEBUG` | `0` | Enables Flask debug reloader (plain HTTP only). |
| `TATVAX_LAN` | `0` | Equivalent to `python run.py --lan`. |
| `TATVAX_HTTPS` | `on` (with `--lan`) | Set to `off` to disable self-signed HTTPS in LAN mode. |
| `TATVAX_DEMO` | `0` | Enables `--demo` mode and `/api/demo/*` endpoints (`1` by default on Vercel). |
| `TATVAX_DEMO_LOCK_AI` | `0` (`1` on Vercel demo) | Locks AI provider mutations (`403`) and renders a greyed-out blurred decoy box in **Admin Console > AI settings** while real keys stay strictly server-side. |
| `TATVAX_DEMO_ISOLATE_IP` | `0` (`1` on Vercel demo) | Gives each visitor IP its own isolated copy of the demo SQLite database. |
| `TATVAX_DEMO_IP_TTL` | `300` | Seconds of inactivity (default 5 minutes) after which an IP's demo sandbox is silently reset and deleted to save cloud `/tmp` space. |
| `TATVAX_AI_PROVIDER` | *(auto-detected)* | Optional explicit provider ID (`groq`, `nvidia`, `gemini`, etc.). When unset, TatvaX auto-selects the first provider with an environment API key. |
| `TATVAX_CHAT_RATE_LIMIT` | `20` | Max chat requests per minute per learner. |
| `TATVAX_IP_CHAT_RATE_LIMIT` | `0` (`10` on Vercel) | Max AI requests per minute per IP address across `/api/chat`, AI `/api/quiz`, and AI `/api/translate`. |
| `TATVAX_SHARED_RATE_LIMIT` | `0` | Set to `1` to store sliding-window rate limits in SQLite for multi-worker deployments. |
| `TATVAX_UTC_OFFSET_MINUTES` | `330` | School timezone offset in minutes from UTC (`330` = India IST). Controls streaks, daily goals, and due dates. |
| `TATVAX_WEB_TRANSLATION` | `on` | Set to `off` to prevent sending text to Google Translate / MyMemory when no AI provider is active. |
| `TATVAX_WEB_SPEECH` | `on` | Set to `off` to disable `/api/stt` forwarding recordings to Google's speech endpoint. |
| `TATVAX_GOOGLE_SPEECH_KEY` | `""` | Optional Google speech API key enabling server-side `/api/stt` fallback for Brave/Firefox. |

---

## Database Schema & Storage

Defined in `tatvax/db.py`. Connections enable `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, and `PRAGMA busy_timeout = 15000`. In-place schema upgrades run automatically on boot via `MIGRATIONS`.

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Guests, students, and staff accounts | `id`, `name`, `email` (UNIQUE), `password_hash`, `role` (cached `student`/`teacher`), `is_guest`, `language`, `grade` (1–12), `theme`, `leaderboard`, `xp`, `daily_goal`, `avatar_color`, `answer_style` |
| `conversations` | Chat threads per user | `id`, `user_id`, `mode` (`subject`/`helpdesk`), `subject`, `title`, `created_at`, `updated_at` |
| `messages` | Individual user/assistant turns | `id`, `conversation_id`, `role`, `content`, `api_content`, `language`, `engine` (`ai`/`library`), `suggestions` (JSON) |
| `quizzes` | Assessment instances & results | `id`, `user_id`, `subject`, `subjects_json`, `topic`, `language`, `difficulty`, `mode`, `time_limit`, `duration_s`, `assignment_id`, `questions_json`, `answers_json`, `score`, `total`, `engine`, `completed_at` |
| `activity` | Daily learning counts per user | `(user_id, day)` PK, `questions`, `quizzes` |
| `question_log` | Analytics log of student questions | `id`, `user_id`, `mode`, `subject`, `language`, `created_at` |
| `xp_events` | Immutable XP ledger | `id`, `user_id`, `reason`, `points`, `created_at` |
| `badges` | Unlocked achievements | `(user_id, badge)` PK, `earned_at` |
| `feedback` | Private user/parent feedback | `id`, `user_id`, `rating` (1–5), `name`, `email`, `message`, `page`, `created_at` |
| `todos` | Personal study tasks | `id`, `user_id`, `title`, `notes`, `done`, `priority`, `due_date`, `subject`, `tags` (JSON), `subtasks` (JSON), `link`, `position`, `completed_at` |
| `review_cards` | Spaced repetition Leitner cards | `id`, `user_id`, `fingerprint`, `subject`, `card_json`, `box` (0–5), `due`, `reviews`, `lapses`, `reviewed_at` |
| `assignments` | Teacher-assigned quizzes & readings | `id`, `teacher_id`, `title`, `instructions`, `kind` (`quiz`/`reading`), `subjects_json`, `topic`, `grade`, `mode`, `difficulty`, `language`, `questions_json`, `engine`, `due_date`, `archived` |
| `assignment_done` | Student reading assignment completions | `(assignment_id, user_id)` PK, `completed_at` |
| `notes_read` | Cross-device read chapter marks | `(user_id, slug, chapter)` PK, `read_at` |
| `roles` | Ranked RBAC role definitions | `id`, `key` (UNIQUE for built-ins), `name`, `color`, `position`, `permissions` (JSON) |
| `user_roles` | Role assignments beyond base role | `(user_id, role_id)` PK, `assigned_at`, `assigned_by` |
| `settings` | Server key-value store (AI keys, flags) | `key` PK, `value`, `updated_at` |
| `documents` | Study notes & school info CMS | `id`, `slug` (UNIQUE), `kind`, `title`, `description`, `icon`, `color`, `position`, `body`, `updated_at`, `updated_by` |
| `rate_hits` *(optional)* | Multi-worker rate limiter table | `key`, `at` (created when `TATVAX_SHARED_RATE_LIMIT=1`) |

---

## Project Structure & Backend Modules

```text
TatvaX-AI-PROTOTYPE/
├── run.py                      # Local/LAN/Demo CLI entry point & Gunicorn WSGI target (run:app)
├── Procfile                    # Production Gunicorn gthread command
├── runtime.txt                 # Python 3.12.7 runtime pin
├── requirements.txt            # Production Python dependencies
├── requirements-dev.txt        # Test dependencies (pytest)
├── pytest.ini                  # Pytest configuration
├── .env.example                # Environment variable template
├── .github/workflows/ci.yml    # GitHub Actions CI (Python 3.11/3.13 + Node 20 build)
├── tatvax/                     # Flask backend package (25 modules)
│   ├── __init__.py             # App factory, CSP & security headers, AI settings sync, SPA serving
│   ├── config.py               # Environment parsing, atomic secret key persistence
│   ├── db.py                   # SQLite WAL connection, 18-table schema, school clock, migrations
│   ├── ai.py                   # 12 AI providers, streaming, JSON parsing, vision routing, ThinkFilter
│   ├── tutor.py                # TatvAI chat orchestrator (AI grounded in notes vs offline fallback)
│   ├── staff.py                # Teacher/Principal persona, RBAC-scoped school_data, offline staff intents
│   ├── memory.py               # Follow-up resolution, cross-session recall, meta-questions
│   ├── followups.py            # @@FOLLOWUPS@@ stream splitter & notes-based follow-up generator
│   ├── knowledge.py            # Markdown seeding, Indic-safe tokenizer, BM25 LibraryIndex
│   ├── quiz.py                 # Multi-subject assessments (parallel AI batches / offline bank)
│   ├── review.py               # 6-box Leitner spaced repetition & mistake backfill
│   ├── assignments.py          # Student & Teacher assignment blueprints
│   ├── todos.py                # Study to-do list blueprint (CRUD, reorder, duplicate, bulk)
│   ├── gamification.py         # XP, level curve, streaks, daily goals, 13 badges, weekly leaderboard
│   ├── reports.py              # 30-day student progress report aggregation
│   ├── languages.py            # 16 Indian languages & script-based language detection
│   ├── translation.py          # AI -> Google gtx -> MyMemory translation with batching
│   ├── speech.py               # In-memory gTTS synthesis, Indic-safe text cleaner, Google STT
│   ├── users.py                # Guest profiles, auth, guest-to-account merge, profile settings
│   ├── roles.py                # Discord-style hierarchical RBAC & permission decorators
│   ├── security.py             # JSON-only CSRF hook, in-memory & SQLite sliding-window RateLimiter
│   ├── api.py                  # Core student API blueprint (/api/*)
│   ├── admin.py                # Teacher Console blueprint (/api/admin/*: analytics, CMS, AI settings)
│   ├── network.py              # LAN IPv4 discovery, QR SVG/terminal, self-signed TLS, dual HTTP/HTTPS server
│   └── demo.py                 # Sunrise Public School generator & --demo persona switcher
├── frontend/                   # React 18 + Vite 6 SPA
│   ├── index.html              # Entry HTML with external CSP-safe theme-boot.js
│   ├── vite.config.js          # Vite config & /api proxy to :5000
│   ├── public/                 # manifest.webmanifest, sw.js (PWA), theme-boot.js, icons/
│   └── src/
│       ├── main.jsx            # Font & CSS imports, applyPrefs(), SW registration
│       ├── App.jsx             # Route table, React.lazy code splitting, idle pre-warming
│       ├── context/            # AppContext.jsx (bootstrap, i18n, theme transitions, celebrations, toasts)
│       ├── pages/              # 17 page modules (Overview, Subjects, Chat, Assessments, Print, Teacher, ...)
│       ├── components/         # 13 UI & layout components (Shell, MobileNav, DemoBar, Charts, Settings, ...)
│       ├── lib/                # 17 utilities (api, i18n, markdown, voice, mobile, transliterate, photo, ...)
│       └── styles/             # 8 CSS files (tokens, app, experience, v251, v26, settings, mobile, print)
├── content/
│   ├── subjects/*.md           # Bundled Mathematics, Science, English, Social Studies notes
│   ├── helpdesk/school-faq.md  # Bundled School Information document
│   └── quizzes/*.json          # 57-question offline MCQ bank
└── tests/                      # 13 pytest suites (184 tests) + offline conftest.py
```

---

## Complete API Reference

All endpoints are rooted at `/api`. All `POST` requests **must** send `Content-Type: application/json` (otherwise `415 Unsupported Media Type`), and all `/api/*` responses include `Cache-Control: no-store`.

### System & Bootstrap
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check (`{"status": "ok", "ai": bool}`). |
| `GET` | `/api/bootstrap` | Initial app config (version, AI status/model, 16 languages, subjects, helpdesk, TTS languages, school clock, base permissions, demo/LAN flags) and current user. |

### Chat & Conversations
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Stream TatvAI reply as `application/x-ndjson`. Body: `{message, mode, subject, language, conversation_id?, image?}`. Events: `start`, `delta`, `replace`, `done`, `error`. Rate limit: `CHAT_RATE_LIMIT`/min. |
| `GET` | `/api/conversations` | List up to 50 recent conversations (optional `?mode=` & `?subject=` filters). |
| `GET` | `/api/conversations/<id>` | Fetch conversation metadata and ordered messages with follow-up suggestions. |
| `POST` | `/api/conversations/<id>/rewind` | Delete a question (`message_id`) and all subsequent turns to support editing/re-asking. |
| `DELETE` | `/api/conversations` | Clear all chat history for the current user (keeps XP, progress, and review deck). |
| `DELETE` | `/api/conversations/<id>` | Delete a single conversation. |

### Assessments
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/quiz` | Generate an assessment (`subjects`, `topic`, `count` 3–30, `difficulty`, `language`, `mode`). Rate limit: 6/min. |
| `GET` | `/api/quizzes` | List user's assessment history. |
| `GET` | `/api/quiz/<id>` | Get assessment details (omits answer keys for unfinished exams/timed tests). |
| `POST` | `/api/quiz/<id>/answer` | Submit a single answer in practice mode (`index`, `choice`, `duration_s?`). |
| `POST` | `/api/quiz/<id>/submit` | Bulk-submit and grade an exam/timed assessment (`answers`, `duration_s?`). |
| `POST` | `/api/quiz/<id>/retry` | Create a new practice quiz from the mistakes of a finished assessment. |
| `POST` | `/api/quiz/<id>/retake` | Create a reshuffled retake of a past assessment. |
| `DELETE` | `/api/quiz/<id>` | Delete a non-assignment assessment (`409` for assignment attempts). |

### Subjects, Library & Search
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/subjects/overview` | Per-subject chapters, topic counts, user questions, assessment averages, and chapters read. |
| `GET` | `/api/library` | List all subject and helpdesk documents (metadata). |
| `GET` | `/api/library/<slug>` | Fetch full Markdown body and metadata for a document. |
| `GET` | `/api/library/<slug>/read` | Get list of chapter IDs (`["ch-0", ...]`) marked as read by the user. |
| `PUT` | `/api/library/<slug>/read` | Replace read chapter IDs for a document. |
| `GET` | `/api/search?q=&subject=` | BM25 full-text search across study notes (up to 8 results). |

### Spaced Repetition Review Deck
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/review` | Get up to 20 due cards (optional `?subject=`) and Leitner box summary. |
| `GET` | `/api/review/all` | List all cards in the user's review deck. |
| `POST` | `/api/review/<id>` | Answer a review card (`choice` 0–3); updates Leitner box, due date, and awards XP. |
| `DELETE` | `/api/review/<id>` | Remove a card from the review deck. |

### Assignments (Student & Teacher)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/assignments` | Signed-in | List active assignments for the student's class (or all classes) with status & overdue flag. |
| `POST` | `/api/assignments/<id>/start` | `take_assessments` | Start or resume an assessment assignment. |
| `POST` | `/api/assignments/<id>/done` | Signed-in | Mark a reading assignment done/undone (`{done: bool}`). |
| `GET` | `/api/admin/assignments` | `manage_assignments` | List all assignments with class completion counts and averages. |
| `POST` | `/api/admin/assignments` | `manage_assignments` | Create a quiz or reading assignment. |
| `GET` | `/api/admin/assignments/<id>` | `manage_assignments` | View per-student progress, first-try scores, and question preview. |
| `PATCH` | `/api/admin/assignments/<id>` | `manage_assignments` | Update `due_date` or `archived` state. |
| `DELETE` | `/api/admin/assignments/<id>` | `manage_assignments` | Delete an assignment (detaches existing student quiz attempts). |

### To-Do Planner
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/todos` | List all tasks ordered by completion, manual position, and recency. |
| `GET` | `/api/todos/summary` | Counts of open, due-today, and overdue tasks plus next 5 items (for reminders). |
| `POST` | `/api/todos` | Create a task (max 500 per user). |
| `PATCH` | `/api/todos/<id>` | Update task fields (`title`, `notes`, `priority`, `due_date`, `subject`, `tags`, `subtasks`, `link`, `done`, `position`). |
| `DELETE` | `/api/todos/<id>` | Delete a task. |
| `POST` | `/api/todos/<id>/duplicate` | Duplicate a task (respects 500-task limit). |
| `POST` | `/api/todos/reorder` | Persist drag-and-drop order (`{ids: [...]}`). |
| `POST` | `/api/todos/bulk` | Bulk action (`complete`, `reopen`, `delete`, `clear_completed`). |

### Progress, Reports & Feedback
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/progress` | Level, XP, streaks, daily goal, 14-day activity, subject counts, recent quizzes, badges, and rank. |
| `GET` | `/api/leaderboard` | Weekly top 10 student leaderboard (requires active session). |
| `GET` | `/api/report` | 30-day progress report for the current learner. |
| `GET` | `/api/admin/students/<id>/report` | 30-day progress report for any registered student (`view_students`). |
| `POST` | `/api/feedback` | Submit private feedback (`message`, optional `rating` 1–5, `name`, `email`, `page`). Rate limit: 5/min. |

### Language & Speech Tools
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/translate` | Translate up to 3,000 chars (`text`, `source`, `target`). Requires `use_translator`. Rate limit: 20/min. |
| `POST` | `/api/stt` | Transcribe base64 16 kHz 16-bit mono PCM (up to 20 s) in `language`. Rate limit: 20/min. |
| `POST` | `/api/tts` | Synthesize MP3 audio (`audio/mpeg`) via gTTS for `text` in `language`. Rate limit: 30/min. |

### Authentication & Profile
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Upgrade guest profile in place (`name`, `email`, `password` >= 8 chars, optional `teacher_code`). Rate limit: 10/min per IP. |
| `POST` | `/api/auth/login` | Sign in and merge guest progress into the account. Rate limit: 10/min per IP. |
| `POST` | `/api/auth/logout` | Clear server session cookie. |
| `GET` | `/api/me` | Return current user profile, RBAC permissions, roles, persona, and level info. |
| `PATCH` | `/api/me` | Update `name`, `language`, `grade`, `theme`, `leaderboard`, `avatar_color`, `answer_style`, `daily_goal`. |
| `POST` | `/api/me/password` | Change password for signed-in non-guest accounts (`current`, `new`). |

### Teacher Console, AI Settings & RBAC (`/api/admin/*`)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/admin/overview` | `view_analytics` | School KPIs, 14-day question trend, subject/language breakdown, subject quiz averages. |
| `GET` | `/api/admin/students` | `view_students` | Registered student table (up to 500) with level, XP, questions, quizzes, average, last active. |
| `GET` | `/api/admin/feedback` | `view_feedback` | Latest 200 feedback entries. |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/admin/documents[/<slug>]` | `manage_content` | Full CRUD for subject notes and school information Markdown documents. |
| `GET` / `PUT` | `/api/admin/ai` | `manage_ai` | Get status of all 12 providers; save API key, model, base URL, and active provider. |
| `GET` | `/api/admin/ai/key` | `manage_ai` | Reveal a console-saved API key (environment-set keys are never disclosed). |
| `GET` | `/api/admin/ai/models` | `manage_ai` | Query a provider's live model catalog (filtered to chat-capable models). |
| `POST` | `/api/admin/ai/test` | `manage_ai` | Test a provider's connection and measure latency without switching the active provider. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/admin/roles[/<id>]` | `manage_roles` | List, create (max 50), edit, and delete roles below actor's rank. |
| `POST` | `/api/admin/roles/<id>/move` | `manage_roles` | Move a role `up` or `down` in the hierarchy. |
| `GET` | `/api/admin/members` | `manage_roles` | List registered members (searchable via `?q=`) with roles and `manageable` flags. |
| `PUT` | `/api/admin/members/<uid>/roles` | `manage_roles` | Update a lower-ranked member's assigned `role_ids`. |
| `POST` | `/api/admin/owner/transfer` | Owner only | Transfer ownership to another registered user (password-confirmed). |

### LAN Network & Demo Mode
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/network` | LAN URLs (`urls`, `plain_urls`), HTTPS status, and QR availability (active with `--lan`). |
| `GET` | `/api/network/qr.svg?url=` | Render crisp SVG QR code (strictly restricted to this server's own LAN URLs). |
| `GET` | `/api/demo` | List demo personas and guided tour links (`404` outside `--demo`). |
| `POST` | `/api/demo/switch` | Passwordless switch to a demo persona (`404` outside `--demo`). |

---

## Frontend Architecture & Design System

### Client-Side Routing & Code Splitting (`frontend/src/App.jsx`)

- **Eager chunks**: `Shell`, `Overview`, `NotFound` (~268 KB initial load).
- **Lazy chunks (`React.lazy`)**: All other 14 pages plus `MarkdownView.jsx` (KaTeX + Marked + DOMPurify). On `window.load`, `requestIdleCallback` pre-warms key chunks in the background so navigation is instant and cached by the Service Worker.
- **Routes**:
  - **Main Shell**: `/`, `/subjects`, `/learn/:slug[/:conversationId]`, `/tatvai[/:conversationId]` (with `/helpdesk` redirect), `/assessments[/:slug]`, `/assessments/history`, `/assessments/review/:id`, `/notes[/:slug]`, `/progress`, `/translate` (`Ctrl+K` / `Cmd+K`), `/todos`, `/review`, `/assignments`, `/teacher[/:tab[/:slug]]`.
  - **Standalone Print Shell**: `/print/notes/:slug`, `/print/assessment/:id`, `/print/report`, `/print/student/:id`.

### Bespoke Design System (`frontend/src/styles/`)

Built without external CSS frameworks or component libraries:

- **Typography** (100% self-hosted via `@fontsource` for offline reliability):
  - Display: **Source Serif 4**
  - Interface: **IBM Plex Sans** + **IBM Plex Sans Devanagari** (with `Nirmala UI` / `Noto Sans` fallback)
  - Data & Labels: **IBM Plex Mono**
- **5 Accessible Themes (`tokens.css`)**:
  - `system` (follows OS `prefers-color-scheme`)
  - `light` (warm paper `#f5f3ee`, ink `#15191e`, peacock teal `#0f5a57`, turmeric accent `#b7791f`)
  - `dark` (slate `#0f1214`, `#5fb3a8` primary)
  - `warm` (low-glare `#f3ecdf` paper, `#7a3e12` primary)
  - `contrast` (pure `#ffffff` / `#000000` with 3 px focus outlines)
  - Theme switches animate smoothly via the View Transitions API (`document.startViewTransition`) and load before first paint via CSP-safe `/theme-boot.js`.
- **Flat Visual Language**: Hairline rules, tight 4–6 px radii, no gradients, custom flat SVG `SubjectArt` illustrations, and custom accessible SVG `Charts` (`ColumnChart`, `BarList`, `Ring`) with screen-reader `.sr-only` data tables.
- **Accessibility**: Skip link, keyboard-focusable charts, 4 text-size presets (`small` 0.92× to `larger` 1.22×), `prefers-reduced-motion` + manual toggle, `forced-colors` support, and `dir="auto"` for Urdu RTL.

---

## Security & Privacy Model

- **Content Security Policy & Security Headers (`tatvax/__init__.py`)**:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; worker-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`.
- **CSRF Defence (`tatvax/security.py`)**:
  - Session cookies use `HttpOnly`, `SameSite=Lax` (and `Secure` when `TATVAX_SECURE_COOKIES=1`).
  - `require_json_for_writes()` rejects any non-JSON `POST` to `/api/*` with `415`. Combined with no permissive CORS preflights, cross-origin writes are blocked without token synchronization issues.
- **Rate Limiting**: Sliding-window per-user / per-IP limits on chat (`20/min`), assessments (`6/min`), auth (`10/min`), translation (`20/min`), STT (`20/min`), TTS (`30/min`), and feedback (`5/min`). Supports SQLite-backed cross-worker enforcement via `TATVAX_SHARED_RATE_LIMIT=1`.
- **SSRF Protection**: Custom AI server URLs in `admin.py` block link-local, multicast, unspecified, and cloud metadata hostnames (`metadata.google.internal`, `169.254.169.254`, etc.) while still permitting local Ollama and private LAN servers.
- **API Key Hygiene**: Keys configured via server environment variables can never be revealed via `/api/admin/ai/key`. Console-saved keys live strictly in SQLite and return only masked hints (`nvapi-…xxxx`) unless explicitly revealed by a `manage_ai` user.
- **Shared-Computer Privacy (`frontend/src/lib/session.js`)**: Signing out or switching registered accounts clears personal `localStorage` data (translation history, quiz drafts, reminders) and purges personal `/api/*` responses from Service Worker Cache Storage while retaining shared `/api/library` notes.
- **Markdown & Math Sanitization**: All AI and CMS Markdown passes through `DOMPurify.sanitize()` with KaTeX rendered using `trust: false`.

---

## Testing & CI/CD

### Running Tests Locally

```bash
pip install -r requirements-dev.txt
pytest
```

All **210 automated tests** run completely offline in isolated temporary SQLite databases (`tests/conftest.py` resets rate limits and stubs network translation):

| Test Suite | Tests | Focus Area |
|---|---:|---|
| `tests/test_accounts.py` | 12 | Registration, owner promotion, teacher code, guest merge, settings, console authz |
| `tests/test_api.py` | 16 | Bootstrap, NDJSON streaming, CSRF enforcement, rate limits, library, feedback, CSP |
| `tests/test_companion.py` | 16 | Student vs. teacher/leader personas, RBAC-scoped school data, offline staff intents |
| `tests/test_demo.py` | 6 | Sunrise Public School build, role ladder, data consistency, `--demo` switcher guard |
| `tests/test_features.py` | 12 | Follow-up stream splitter, multi-subject/exam/timed quizzes, daily goals, badges |
| `tests/test_memory.py` | 12 | Follow-up topic retention, "tell me more", meta-questions, cross-session recall |
| `tests/test_roles.py` | 11 | Discord-style RBAC hierarchy, permission delegation rules, ownership transfer |
| `tests/test_settings.py` | 7 | Profile colors, answer length styles, warm theme, password change, chat clearing |
| `tests/test_units.py` | 13 | Language detection, Indic tokenizer, BM25, matra-safe TTS cleaning, `<think>` filter |
| `tests/test_v251.py` | 13 | To-dos, assessment history/retake, 12-provider AI switching, conversation rewind |
| `tests/test_v26.py` | 14 | Leitner review deck, assignments, progress reports, photo questions, 16 languages, shared rate limit |
| `tests/test_v261.py` | 34 | Regression suite: photo prep, stream abort, exam fairness, SSRF blocking, multi-worker sync |
| `tests/test_v28.py` | 18 | LAN discovery, QR SVG/terminal, self-signed TLS, dual HTTP/HTTPS server, `/api/stt` |
| `tests/test_vercel.py` | 7 | Vercel Services defaults, cold-start Owner protection, decoy AI lock, 10 rpm per-IP cap, 5-min IP sandboxes, stale chat recovery |
| **Total** | **210** | *(includes parameterized cases)* |

### Continuous Integration (`.github/workflows/ci.yml`)

Every push and pull request runs two parallel GitHub Actions jobs:
1. **Backend tests**: Matrix on **Python 3.11** and **Python 3.13** (`pip install -r requirements-dev.txt && pytest -q` with `PYTHONUTF8=1`).
2. **Frontend build**: **Node.js 20** (`npm ci && npm run build` in `frontend/`).

---

## Production Deployment

TatvaX ships with a [`Procfile`](Procfile) configured for threaded Gunicorn workers (required for streaming NDJSON responses):

```bash
# Build
pip install -r requirements.txt && cd frontend && npm ci && npm run build

# Start
gunicorn "run:app" --worker-class gthread --threads 8 --timeout 180 --bind 0.0.0.0:${PORT:-8000}
```

**Production checklist**:
1. Set `TATVAX_SECRET_KEY` to a strong random value.
2. Set `TATVAX_SECURE_COOKIES=1` when serving behind HTTPS and `TATVAX_BEHIND_PROXY=1` behind a reverse proxy (Nginx, Caddy, Render, Railway, etc.).
3. Mount a **private persistent disk** at `instance/` (stores `tatvax.db`, including console-saved AI keys).
4. If running multiple worker processes (`-w 2` or higher), set `TATVAX_SHARED_RATE_LIMIT=1`.
5. Set `TATVAX_UTC_OFFSET_MINUTES` if deploying outside India (default `330`).
6. Ensure `TATVAX_DEMO` is **not** set.

### Deploying the Portfolio Demo on Vercel (`Production` Branch)

The `Production` branch is configured for **Vercel Multi-Service** deployment via [`vercel.json`](vercel.json), [`frontend/vercel.json`](frontend/vercel.json), and [`api/index.py`](api/index.py):

- **Multi-Service Architecture**:
  - `frontend` (`root: "frontend"`, Vite): Builds and serves the React SPA from Vercel's CDN with full CSP/security headers and SPA `index.html` fallback (`frontend/vercel.json`).
  - `app` (`root: "."`, Flask, `entrypoint: "api/index.py"`): Serves `/api/*`, bundles `content/**`, and pre-seeds **Sunrise Public School** on cold start into `/tmp/tatvax-demo/template/tatvax.db` (preventing first-visitor Owner takeover).
- **Portfolio Demo Experience & Hardening**:
  - **Zero-reload Persona Switching**: The Demo Bar switches instantly between 6 accounts (Principal, Teacher, Class Monitor, Star student, Hindi learner, New visitor) in-place with no Sign-in/Sign-up UI clutter and no **On your phone** LAN dialog.
  - **Admin Console & Decoy AI Panel**: The Teacher Console is titled **Admin Console**, and **AI settings** renders a greyed-out blurred decoy card (`DEMO_LOCK_AI=1`) while real API keys (`GROQ_API_KEY`, `NVIDIA_API_KEY`, `GEMINI_API_KEY`, etc.) are auto-detected strictly from Vercel Environment Variables.
  - **Abuse & Privacy Protections**: Enforces **10 AI requests/minute per IP address** (`TATVAX_IP_CHAT_RATE_LIMIT=10`), disables image uploads in TatvAI (`403`), and gives every visitor IP an **isolated SQLite sandbox** (`TATVAX_DEMO_ISOLATE_IP=1`) that silently resets and deletes after **5 minutes** of inactivity (`TATVAX_DEMO_IP_TTL=300`).
  - **Serverless Continuity**: Consistent session key derivation across serverless instances, `sessionStorage` chat history + client `history` fallback across cold starts, stale `conversation_id` recovery, and session-scoped achievement deduplication.
  - **Same-Page Watermarked Exports**: Compact Export dropdowns download real `.pdf`, `.doc`, `.md`, and `.png` files embedded with TatvaX AI + deployment URL watermarks.

**Vercel Environment Variables**:
- `TATVAX_SECRET_KEY`: Random 64-character hex string for persistent session signing.
- Any provider API key (e.g. `GROQ_API_KEY`, `NVIDIA_API_KEY`, or `GEMINI_API_KEY`): Automatically powers TatvAI on the backend without ever being exposed to the frontend (omit or set `TATVAX_AI=off` for zero-cost offline Notes Mode).

---

## Version History (v1 to v2.8)

| Version | Major Highlights |
|---|---|
| **v2.8** | Role-aware **TatvAI AI Companion** (Student Tutor vs. Teacher & Principal Staff Assistant with RBAC-scoped school data and offline staff intents); **Phone-first mobile UX** (bottom tab bar, swipe gestures, keyboard-aware chat, Android haptics, Wake Lock, Web Share); **LAN mode (`--lan`)** with dual HTTP/HTTPS on one port, auto-generated TLS cert, and QR codes; **server-side STT (`/api/stt`)** for Brave/Firefox. |
| **v2.7** | **Discord-style hierarchical RBAC** (`Owner > Admin > Teacher > ... > Student`, 12 granular permissions, ownership transfer); **Demo school (`--demo`)** with Sunrise Public School and 6 one-click personas. |
| **v2.6.1** | Security & fairness hardening (34 regression tests): photo prep CSP fix, `anthropic` dependency, stream-abort persistence, resumable assessments, anti-peek/anti-XP-farming guards, shared-computer sign-out scrub, SSRF protection, Indic search & Marathi disambiguation, multi-worker AI/secret sync, React Router 7 & Vite 6 upgrades. |
| **v2.6** | **Leitner Review Deck**, **Class Assignments**, **Printable PDF Progress Reports**, **Photo Questions** (with NVIDIA vision routing), **16 languages** (+Nepali, Sanskrit, Konkani), lazy code splitting (703 KB → 268 KB), undoable deletes, school timezone, shared rate limiting, GitHub Actions CI. |
| **v2.5.1** | **12 AI Providers** with adaptive options and live model loading, faster streaming (`enable_thinking: False` + parallel quiz batches), TatvAI rebrand, bespoke SubjectArt illustrations, full To-Do planner, prompt edit/rewind, assessment history & PDF exports. |
| **v2.0** | Complete rewrite from v1 prototype: Flask + SQLite + React 18 + Vite, NVIDIA AI integration + BM25 offline search, browser voice + in-memory gTTS, accounts & gamification, interactive assessments, Teacher Console & Markdown CMS, strict CSP & CSRF protection. |
| **v1.0** | Initial keyword-matching prototype in 8 languages ([demo video](https://youtu.be/hqo_TAZh0ls)). |

---

## Known Limitations

- **Single-school SQLite architecture**: SQLite in WAL mode comfortably serves a single school on one server; multi-school horizontal scaling would require migrating to PostgreSQL.
- **Vision model support**: Attached photos are never stored and require an AI provider/model that accepts images (automatic on NVIDIA, Gemini, OpenAI, and Claude; other providers require selecting a vision-capable model).
- **Voice & browser support**: Browser Web Speech works natively in Chrome/Edge; Brave/Firefox rely on server-side `/api/stt` (requires internet access and can be rate-limited). On phones, microphone access requires the `https://` LAN URL. Server-side `gTTS` read-aloud supports most of the 16 languages, while Odia and Assamese rely on device-provided voices.
- **UI localization depth**: English is 100% translated; the other 15 languages cover all core screens and fall back to English for secondary copy (native speaker contributions are welcome). AI answers are always generated fully in the selected language.
- **Public translation fallbacks**: In Notes Mode without an AI key, Google `gtx` and MyMemory public endpoints may be rate-limited under heavy traffic.

---

## License

MIT. See [LICENSE](LICENSE).
