# TatvaX v2.8

**A multilingual learning platform for Indian schools, with TatvAI: an AI Companion for students, teachers and principals.**

Students ask questions by typing or speaking in any of 16 Indian languages, get step-by-step explanations grounded in their school's own study notes, practise with assessments, and track their progress. Teachers and principals get TatvAI as a staff assistant (lesson plans, worksheets, report remarks, messages to parents and the school's own results), plus class analytics and an editor for the notes TatvAI answers from.

[Watch the v1 prototype in action](https://youtu.be/hqo_TAZh0ls)

---

## What's new in version 2.8

**TatvAI is now your AI Companion, and it knows who it's talking to.** The "AI tutor" is now called the **AI Companion** everywhere (all 16 languages, the terminal, the teacher console and the reports).

- **Students** keep the patient, step-by-step study help they had, in TatvAI and in every subject.
- **Teachers and principals** get a staff assistant instead of study questions. It plans lessons, writes worksheets, class tests and question papers with answer keys, drafts circulars, notices and messages to parents, writes report-card remarks, plans staff meetings and helps with everyday school administration. Principals (Owner and Admin) also get help with school-wide reviews, planning, admissions, budgets and compliance.
- **It reads the school's own numbers**, only as far as the person's roles allow: class and subject averages, students who need attention, who hasn't finished an assignment, and recent feedback.
- **It works without an AI key too.** The common staff requests are answered straight from the school's data, the study notes and the question bank. Try: *How are my students doing this week?*, *Which students need extra help?*, *Who hasn't finished the latest assignment?*, *Write report card remarks for Aarav*, *Make a lesson plan on fractions for Class 6*, *Create a 10-question worksheet on science with answers*, *Draft a circular to parents about the annual day*.
- Staff get their own welcome, starter prompts and follow-up suggestions, and their questions earn no XP or badges and stay out of the class analytics.
- A student asking TatvAI a study question without an AI key now gets the answer from the subject notes.

**TatvaX on your phone.**

Start it on your laptop and use it from any phone or tablet on the same Wi-Fi.

```bash
python run.py --lan            # phones on the same Wi-Fi can open it, voice input included
python run.py --demo --lan     # the demo school, on phones
```

The terminal prints the address (for example `https://192.168.0.141:5000`) and a **QR code** to scan with the phone's camera. The same port answers on http and https, so voice input works on phones without any extra flag. The same QR code is in the app under **profile menu > On your phone**, and in the sidebar. See [Use it on your phone](#use-it-on-your-phone).

**A phone-first interface**
- A **bottom tab bar** within reach of your thumb (Overview, Subjects, TatvAI, Assessments, More), with counts for review cards, assignments and to-dos. **More** opens the full menu.
- **Gestures**: swipe in from the left edge to open the menu and swipe left to close it; in an exam, swipe left or right to move between questions.
- **Keyboard-aware chat**: while you type, the tab bar steps aside and the composer stays above the keyboard (Android and iPhone).
- **Bottom-sheet dialogs**, thumb-sized buttons and chips, no zoom-in on text boxes (iPhone), and room for notches and the home indicator.
- **Vibration feedback** on Android: a tap for each choice, a pattern for right and wrong answers, a warning 30 seconds before a timed assessment ends, and a buzz for achievements. Turn it off in Settings.
- **The screen stays on** during an assessment.
- **Voice input on phones, in every browser.** Chrome uses its own speech recognition; in Brave and Firefox (which have none that works), or when the browser's speech service doesn't answer, the phone records the question and the laptop turns it into text.
- **Install as an app** (over https): full screen from the home screen, with shortcuts to TatvAI, Subjects, Assessments and the review deck. **Share** text from another app to TatvaX to ask TatvAI about it.
- **Share** study notes to WhatsApp and other apps from the phone's share sheet.
- Wide tables (students, assignments, leaderboard) scroll sideways instead of stretching the page.

**Fixed**
- On phones, the Ask box on the overview, the "+XP" pill and the achievement card no longer run off the edge or stretch, and cards, headings and buttons are smaller.
- To-do rows and study-notes chapter buttons fitted the screen on wide phones only.
- The teacher console's Students tab stretched the page to more than twice the width of a phone.
- In the review deck, a card that failed to save left an unhandled error; it now says what went wrong.
- Voice input on a plain http address now explains what to do, with a button that opens the secure address.

## What's new in version 2.7

**Roles and permissions**, ranked like a Discord server. Open **Teacher console > Roles**.

- Every role has a rank. The **Owner** is always at the top with every permission; **Student**, the base role everyone has (guests included), is always at the bottom. The default ladder is Owner > Admin > Teacher > Student, and you can add your own roles in between (for example "Class monitor" or "Head of science").
- Each role has its own permissions: *Administrator* (everything), *Manage roles*, *Manage AI settings*, *Manage study notes*, *Manage assignments*, *View students*, *View class analytics* and *Read feedback*. The base role's permissions decide what every learner can do: *Ask the AI Companion*, *Ask with a photo*, *Take assessments* and *Use the translator*.
- People can hold several roles and get the permissions of all of them. Their highest role is their rank.
- The ranking is enforced: you can only create, edit, move, delete or hand out roles below your own highest role, you can't give out a permission you don't have yourself, and you can't change the roles of anyone ranked level with or above you.
- Only the Owner can pass ownership on (confirmed with their password); the former Owner keeps the Admin role.
- The teacher console shows each person only the tabs their roles allow.
- **Upgrading:** the first teacher account becomes the Owner and any other existing teachers become Admins, so nobody loses access. New accounts made with the teacher code get the Teacher role (notes, assignments, students, analytics and feedback, but not AI settings or roles).

**Demo school**: `python run.py --demo` opens a ready-made school with staff in every role and a month of student activity, for presentations. A demo bar switches between six accounts (Principal, Teacher, Class Monitor, Star student, Hindi learner, New visitor) in one click, with a "What to show" list of features for each (see [Demo school](#demo-school-for-presentations)).

## What's new in version 2.6.1

A bug-fix release. Every fix to the server has a regression test (124 backend tests in total).

**Fixed**
- **Questions with a photo work again.** The security policy blocked the browser from shrinking a photo, so every photo failed with "That picture couldn't be opened".
- **Claude can be used on a fresh install**: the `anthropic` package is now in `requirements.txt`.
- **Stopping an answer keeps the question.** Pressing Stop, or losing the connection, used to leave an empty chat in the history; the question and the answer so far are now saved.
- **Opening another chat while an answer is arriving** stops that answer instead of mixing its text into the chat you opened.
- **Assessments can be resumed.** A reload or "Continue" from the history picks up where you left off: practice answers so far, exam choices made on this device, and the time really left in a timed assessment. A half-done assignment is continued instead of restarted.
- Copy buttons work when TatvaX is opened at a plain `http://` address on the school network.
- "Explain my mistakes" works with any number of mistakes (it used to go over the 2000-character limit).
- Long answers are translated in full, not cut off after 3000 characters.
- A chat in a subject that was later deleted carries on with all the notes.

**Fair assessments and rewards**
- Exam and timed answers can no longer be seen one at a time before submitting.
- Assessment XP is capped at 250 a day, and retakes share the assessment rate limit, so retaking the same test can't climb the leaderboard.
- The server keeps the time: late timed submissions are graded but earn no timed bonus or Speedster badge.
- Attempts at a teacher's assignment can't be deleted, and teachers see the first try's score (with the best score and number of tries alongside).
- An assessment can't be submitted twice at the same moment for double XP.

**Security and privacy**
- Signing up while signed in is refused; it used to overwrite the account (a teacher could turn into a student).
- Signing out clears this device's personal data (translation history, quiz drafts, reminders and offline copies of the profile and progress), which matters on shared school computers.
- API keys set as server environment variables can't be revealed in the teacher console.
- The AI server address can't point at cloud metadata services.
- The leaderboard is only shown to people using the app, and lists students only.
- `TATVAX_WEB_TRANSLATION=off` stops student text being sent to the free public translation services when no AI provider is set up.
- Upgraded DOMPurify, KaTeX, React Router (now version 7) and Vite to fix their published security advisories (`npm audit`: 0 vulnerabilities).

**Correct numbers**
- Progress reports count every question, including "All subjects" and TatvAI.
- In mixed assessments, each subject is scored on its own questions (reports, the Subjects page and the teacher console).
- Students who haven't chosen a class see only the work set for every class.
- Chapters marked as read are saved on the account and follow you to other devices (marks kept only in the browser are moved across).
- Dates such as "today" and "overdue" follow the school's clock on every device.

**Languages**
- Study notes written in Indian scripts can be searched (and used by the AI Companion), and get readable addresses such as `/notes/विज्ञान`.
- Hindi text containing words like "हमला" is no longer detected as Marathi.
- Question-bank assessments are translated in one request instead of about 60.

**Running TatvaX**
- With several server processes, AI settings saved in the teacher console reach every process.
- "Test connection" no longer switches the AI provider students are using while it runs.
- Worker processes starting together share one secret key, so nobody is signed out at random.
- A photo question that fails because of a timeout or outage says so, instead of blaming the picture.
- Notes added in a new version are imported on upgrade (notes a teacher edited or deleted are left alone).
- Smaller fixes: failed photo answers earn no XP, duplicating a task respects the 500-task limit, the offline cache no longer grows with every page visited, and screen readers announce a finished answer once instead of every word.
- The frontend now needs **Node.js 20+** to build.

## What's new in version 2.6

- **Review deck**: every question a student gets wrong in an assessment becomes a review card. Cards come back on a widening schedule (today, tomorrow, in 3 days, a week, two weeks) until they are mastered. Mistakes from earlier assessments are added automatically on upgrade.
- **Assignments**: teachers set an assessment or reading for a class, with a due date. Every student answers the same questions (written once, then reshuffled per student), and the Teacher console shows who has finished and their scores.
- **Progress reports**: a printable PDF of a student's level, activity over 30 days, results per subject, recent assessments, badges and review deck. Students download their own from Progress; teachers download any student's from the Students table, for parents or records.
- **Questions with a photo**: attach or paste a picture of a textbook problem. On NVIDIA, photo questions automatically use NVIDIA's free vision model (Nemotron 3.5 Super VL), while text questions stay on the model you chose. Gemini, OpenAI and Claude read photos with their usual models.
- **Reminders**: a "For today" panel on the overview (to-dos due, review cards, unfinished assignments), counts in the sidebar, and a once-a-day reminder about due tasks. To-dos can link to a page, and "Add to to-do" appears on assessment results and on every chapter of the notes.
- **16 languages**: Nepali, Sanskrit and Konkani join the 13 from before.
- **Faster first visit**: pages and the maths renderer load when needed, so the first download is about a third of what it was (703 KB down to 268 KB).
- **Undo**: deleting a to-do, an assessment or a review card can be undone from the notification.
- **School time zone**: streaks, daily goals and due dates follow the school's clock (India by default; set `TATVAX_UTC_OFFSET_MINUTES` elsewhere).
- **Several server processes**: set `TATVAX_SHARED_RATE_LIMIT=1` to keep rate limits in the database so all workers share them.
- **Continuous integration**: GitHub Actions runs the backend tests on Python 3.11 and 3.13 and builds the frontend on every push.
- The interface of the to-do list, assessment history and exports is translated into every language.

## What's new in version 2.5.1

- **Any AI provider**: NVIDIA (unchanged, still the default), Google Gemini, Groq, OpenRouter, OpenAI, Anthropic Claude, Mistral, DeepSeek, Together AI, xAI, a local Ollama, or any OpenAI-compatible server. Each provider keeps its own key and model, and teachers switch between them in **Teacher console > AI settings**. Requests adapt automatically when a model rejects an option (for example `temperature` or `max_tokens`), so new models work without code changes.
- **Faster answers**: reasoning is turned off for NVIDIA models that think before answering, the prompt sends only the relevant notes, and longer assessments are written in parallel batches. In testing, the first words of an answer arrived in about 1.6 s, and a 20-question assessment took about 12 s instead of 60–90 s.
- **TatvAI**: the help desk is now TatvAI, an AI companion for school questions and study help.
- **Subject artwork**: every subject has its own illustration, used as its logo and as the backdrop of its cards everywhere in the app. Gradients are gone.
- **A new Subjects page** with chapters, topics, your questions, average score, notes read and quick links for every subject.
- **To-do list**: tasks with notes, priority, due dates, subjects, tags and steps; views for today, upcoming and overdue; search, sorting, drag-to-reorder, duplicate and bulk actions. A to-do panel in the profile menu shows what's next.
- **Prompt tools**: copy, edit (the conversation continues from the edited question) or re-ask any question, plus copy and clear in the message box.
- **Assessment history**: review any past assessment, retake it with the questions reshuffled, or delete it.
- **PDF exports**: study notes for any subject, and assessment reports with the score, a per-subject breakdown, and every question with the correct answer and explanation.
- **Translator**: all 16 languages are listed on both sides; no more "More" menu.
- **A simpler profile menu**, with language, daily goal, theme and sound moved into **Settings**.

## What's new in version 2

Version 2 is a complete rewrite of the [v1 prototype](https://github.com/pingakshgaur/TatvaX-AI-PROTOTYPE/tree/main).

| Area | v1 prototype | v2 |
|---|---|---|
| Answers | Keyword overlap returned raw paragraphs | **TatvAI, the AI Companion** (open models on NVIDIA's free API) explains step by step, grounded in the school's notes, in the student's language. Without a key, a BM25 search over the notes answers instead. |
| Languages | 8 | **16**: English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Nepali, Sanskrit, Konkani |
| Voice | Recorded from the *server's* microphone; crashed on use | Speech recognition **in the browser**; read-aloud uses the browser's voice, or server-generated audio as a fallback |
| Content | `content_library/*.txt` was never loaded (path bug) | Notes stored in a database, editable by teachers, used instantly by the AI Companion |
| Frontend | HTML/CSS/JS template | **React 18 + Vite**, custom design system, 5 themes, installable PWA with offline notes |
| Accounts | None | Guest mode, accounts, teacher role, progress synced across devices |
| Practice | None | **Assessments**: AI-generated (or from a built-in question bank) with explanations |
| Motivation | None | XP, levels, daily streaks, 10 achievements, weekly class leaderboard |
| Teachers | None | Teacher console: analytics, student table, content editor, feedback inbox |
| Security | Hard-coded secret key, `debug=True` on `0.0.0.0`, feedback (with emails) saved to a public folder | Generated secret, local-only dev server, strict CSP, JSON-only writes (CSRF defence), rate limits, private feedback |
| Tests | None | 141 backend tests, run on every push by GitHub Actions |

Bugs fixed from v1 include: speech output stripped the vowel signs (matras) from every Indic sentence; good translations were thrown away whenever they contained the word "error"; word replacements turned "hardware" into "needs practiceware"; voice input crashed; the app crashed at start-up on a default Windows console.

### Roadmap items delivered

From the v1 roadmap: AI integration (free NVIDIA-hosted models), user authentication and profiles, learning progress tracking, multiple UI themes, PWA offline support, 15+ language support (16 delivered), gamification (points, badges, leaderboards), interactive quizzes and assessments, an analytics dashboard, AI Companion personalisation (by class, language and role), and a teacher dashboard with a content editor.

---

## Features

**For students**
- **AI Companion for every subject**: mathematics, science, English and social studies, plus any subject a teacher adds. Answers stream in live with rendered maths, and TatvAI adapts its explanations to the student's class.
- **Follow-up suggestions**: after every answer, three new, clickable questions that build on it (never repeating what was already asked).
- **TatvAI**: an AI companion for admissions, fees, exams, rules and general study help. School facts come only from the school's information, so it never invents fees, dates or phone numbers.
- **Assessments**: pick several subjects at once, 3–30 questions, easy/medium/hard/mixed difficulty, and three modes: practice (instant feedback), exam (question navigator and flags, marked at the end) and timed. Results show a per-subject breakdown, and one click retries just the mistakes or sends them to the AI Companion to explain. Every assessment is saved to a history where it can be reviewed, retaken or exported as a PDF report.
- **Study notes**: colour-coded chapter and topic cards with example/remember/formula callouts, reading progress, "mark as read", a quiz per chapter, search and PDF export. Available offline once opened.
- **Translator**: translate as you type between 16 languages (all listed on both sides), with language detection, voice input, read-aloud and history (<kbd>Ctrl</kbd>+<kbd>K</kbd>). Any answer can also be translated in place.
- **Voice**: ask by speaking (with a live microphone level), and listen to any answer. Works in Brave and Firefox too: the server turns the recording into text.
- **Rewards**: XP and levels, daily streaks, an adjustable daily goal, 13 achievements in four rarities with full-screen celebrations, and a weekly leaderboard (opt-out available).
- **To-do list**: plan homework and revision with priorities, due dates, subjects, tags and steps.
- **Profile menu**: level, XP, daily goal and a to-do panel from the avatar in the top bar, with language, theme, goal, sound and vibration in Settings.
- **On your phone**: a phone layout with a bottom tab bar, swipe gestures and vibration feedback; open it from any phone on the same Wi-Fi with `python run.py --lan` and install it as an app.

**For teachers**
- **AI settings**: choose the AI provider (NVIDIA, Gemini, Groq, OpenRouter, OpenAI, Claude, Mistral, DeepSeek, Together, xAI, Ollama or a custom server), paste its key, load the models it offers and test the connection, with no restart needed.
- Class analytics: active learners, questions per day, subjects, languages, and average assessment scores by subject (lowest first, to show what needs revision).
- A student table with level, XP, questions, assessments, average score and last activity.
- A Markdown content editor with live preview. Add a subject and the AI Companion, search and assessments use it immediately.
- A feedback inbox.
- **Roles**: a Discord-style ladder of roles (Owner > Admin > Teacher > ... > Student) with per-role permissions, so each person gets exactly the access they need.

---

## Quick start

You need **Python 3.10+** and **Node.js 20+**.

```bash
git clone https://github.com/pingakshgaur/TatvaX-AI-PROTOTYPE.git
cd TatvaX-AI-PROTOTYPE

# 1. Backend
python -m venv .venv
.venv\Scripts\activate          # Windows
source .venv/bin/activate       # macOS / Linux
pip install -r requirements.txt

# 2. Frontend (builds once into frontend/dist, which Flask serves)
cd frontend
npm install
npm run build
cd ..

# 3. Run
python run.py
```

Open **http://localhost:5000**. The first account you create becomes the **Owner**, with every permission.

### Demo school (for presentations)

```bash
python run.py --demo
```

This opens **Sunrise Public School**, a fictional school with a month of history, kept in its own `instance-demo/` folder (your real `instance/` data is never touched).

A **demo bar** at the top of every page switches between six accounts in one click, with no passwords. **What to show** lists the features to present for the account in use, each one a link:

| Account | Shows |
|---|---|
| **Principal** (Owner) | **TatvAI as a principal's assistant** (school-wide summary, circulars, staff meeting agenda), class analytics, **Roles and permissions**, AI settings, the notes editor, PDF reports, feedback |
| **Teacher** | **TatvAI as a teaching assistant** (lesson plans, worksheets, who needs help), assignments and who has finished, students and reports, the notes editor. No AI settings or Roles tab: the permission system at work |
| **Class Monitor** | A student whose extra role opens the class analytics, and nothing more |
| **Star student** | Daily goal, a 12-day streak, badges and leaderboard, review deck, assignments, assessment history, to-dos, the AI Companion |
| **Hindi learner** | The whole interface in Hindi, a chat in Hindi, a full review deck, the progress report PDF |
| **New visitor** | Everything a first-time visitor can do without an account |

The demo bar and passwordless switching exist only when TatvaX is started with `--demo`. Every account can also sign in normally with the password `tatvax-demo` (the full list, including the Head of Department and the other students, is in `instance-demo/DEMO_ACCOUNTS.txt`).

The school has 16 students in classes 6 to 10 learning in 12 languages, about 750 questions (including chats in Hindi, Tamil and Bengali), 120+ assessments, review cards, six assignments at different stages, to-dos, chapters read and parent feedback. Streaks and due dates are relative to the day the demo is built, so run `python run.py --demo-reset` on the day of a presentation to rebuild it. Answers come from the study notes until you add an AI key in **Teacher console > AI settings**.

### Use it on your phone

Run TatvaX on your laptop and open it on any phone or tablet connected to the **same Wi-Fi** (or to the laptop's hotspot):

```bash
python run.py --lan
```

The terminal shows the address and a QR code:

```
On your phone (connected to the same Wi-Fi), open:
    https://192.168.0.141:5000

...or scan this with the phone's camera:
```

**The first time, the phone warns "Your connection is not private".** That's expected: phones allow the microphone (voice input), installing the app and offline notes only on https addresses, so TatvaX makes its own certificate for your network (kept in `instance/certs/`, made again if the laptop's address changes). Tap **Advanced > Proceed** (Chrome, Brave, Edge) or **Show Details > visit this website** (Safari) once.

The same port also answers on plain http (`http://192.168.0.141:5000`): no warning, but no voice input. Tapping the microphone there offers a button that opens the https address. `TATVAX_HTTPS=off` turns https off.

**Voice input works in every browser.** Chrome and Edge use their own speech recognition. In Brave and Firefox, or when the browser's speech service doesn't answer, the phone records the question and the laptop sends it to Google's free speech service to turn it into text (`TATVAX_WEB_SPEECH=off` turns that off). The laptop needs an internet connection for this. The microphone on the phone's keyboard works everywhere too.

The flags combine with the demo school: `python run.py --demo --lan`. (`--https` is still accepted, but `--lan` already includes it.)

If the phone can't connect:
- Check that both are on the same network. Guest Wi-Fi often keeps devices apart.
- On Windows, allow Python through the firewall for **private** networks when Windows asks (or in *Windows Security > Firewall > Allow an app*), and set the Wi-Fi to a **Private** network.
- If the laptop has several addresses (VPN, virtual adapters), **profile menu > On your phone** lists all of them.

For frontend development on a phone, run `npm run dev:lan` in `frontend/` alongside `python run.py`, and open the network address Vite prints.

### Connecting an AI provider

TatvaX works with many AI providers. NVIDIA, Google Gemini and Groq all offer **free API keys**. The default is NVIDIA:

1. Go to [build.nvidia.com](https://build.nvidia.com) and sign in or create a free NVIDIA account.
2. Open your profile menu and choose **API Keys**, then **Generate API Key**. The key starts with `nvapi-`.
3. In TatvaX, sign in as the teacher and open **Teacher console > AI settings**. Paste the key, pick a model, and select **Save**. TatvaX tests the connection right away.

You can also set `NVIDIA_API_KEY` in a `.env` file (see `.env.example`); a key saved in the console takes priority.

| Model | Notes |
|---|---|
| `deepseek-ai/deepseek-v4.1-flash` | Very good at maths and step-by-step reasoning |
| `moonshotai/kimi-k2.6` | Large general model with detailed answers |
| `nvidia/nemotron-3-super-120b-a12b` (default) | Fast general-purpose model, good in Indian languages |
| `google/gemma-4-31b-it` | Strong in Indian languages, but slow on the free tier |
| `mistralai/mistral-large-2-instruct` | Reliable all-rounder |

Any other chat model ID from build.nvidia.com can be entered too.

**Other providers.** In **AI settings**, pick a provider, paste its key and select **Save and use**. TatvaX picks a model the key can use, or select **Load available models** to choose one. Keys can also come from environment variables: `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`, `DEEPSEEK_API_KEY`, `TOGETHER_API_KEY`, `XAI_API_KEY` and `TATVAX_CUSTOM_API_KEY`. Ollama needs no key.

Free tiers are meant for prototyping and are rate limited (NVIDIA allows about 40 requests a minute). When a limit is hit, or the key is wrong, students automatically get answers from the study notes instead of an error.

Without a key, TatvaX runs in **notes mode**: answers come from the study notes through search and are translated with free public translation services, and assessments come from the built-in question bank. The status indicator in the top bar shows which mode is active.

---

## Development

Run the API and the React dev server side by side:

```bash
python run.py                    # Flask API on :5000
cd frontend && npm run dev       # React with hot reload on :5173 (proxies /api to :5000)
```

Run the tests:

```bash
pip install -r requirements-dev.txt
pytest
```

### Project structure

```
TatvaX/
├── run.py                  # entry point (python run.py, or gunicorn run:app)
├── tatvax/                 # Flask backend
│   ├── __init__.py         # app factory, security headers, serves the React build
│   ├── config.py           # settings from environment variables
│   ├── db.py               # SQLite schema
│   ├── ai.py               # AI providers (NVIDIA, Gemini, OpenAI, Claude, ...): streaming, JSON, fallbacks
│   ├── tutor.py            # TatvAI's answers: AI grounded in notes, or offline search
│   ├── staff.py            # TatvAI for teachers and principals: their brief, school data, offline answers
│   ├── knowledge.py        # content library + BM25 search
│   ├── quiz.py             # assessments (AI-generated or question bank)
│   ├── gamification.py     # XP, levels, streaks, achievements, leaderboard
│   ├── translation.py      # AI, then Google and MyMemory fallbacks
│   ├── speech.py           # in-memory text-to-speech
│   ├── languages.py        # 16 languages + script detection
│   ├── users.py            # accounts and settings
│   ├── api.py              # student API
│   ├── admin.py            # teacher API
│   ├── todos.py            # to-do list API
│   ├── review.py           # review deck (spaced repetition)
│   ├── assignments.py      # work teachers set for a class
│   ├── reports.py          # progress reports
│   ├── network.py          # phones on the same Wi-Fi: addresses, QR codes, certificate, http+https on one port
│   └── security.py         # CSRF guard, rate limiting, roles
├── frontend/               # React 18 + Vite
│   ├── src/pages/          # Overview, Subjects, Chat, Assessments, Notes, To-dos, Teacher, print exports
│   ├── src/components/     # Shell, charts, dialogs, UI primitives
│   ├── src/lib/            # API client, i18n, Markdown + KaTeX, voice, mobile (gestures, vibration, install)
│   ├── src/styles/         # design tokens and components
│   └── public/             # service worker, manifest, icons
├── content/
│   ├── subjects/*.md       # study notes (seed the database on first run)
│   ├── helpdesk/*.md       # school information
│   └── quizzes/*.json      # offline question bank
└── tests/
```

### Design system

The interface uses its own design language rather than a component kit:
- **Type**: Source Serif 4 for display headings, IBM Plex Sans (with Plex Sans Devanagari) for the interface, and IBM Plex Mono for labels and data. All fonts are self-hosted.
- **Colour**: ink and paper neutrals, a deep peacock teal as the primary colour, and a single turmeric accent that marks the current item.
- **Surfaces**: flat, with hairline rules, tight 4–6 px corners and no gradients.
- **Themes**: System, Light, Dark, Warm (low glare) and High contrast. Chart colours are validated for contrast in each theme.

---

## API overview

All endpoints are under `/api`. Writes must be JSON.

| Method | Path | Purpose |
|---|---|---|
| GET | `/bootstrap` | Languages, subjects, AI status, current user |
| POST | `/chat` | Ask a question; streams NDJSON events (`start`, `delta`, `replace`, `done`) |
| GET/DELETE | `/conversations[/<id>]`, POST `/conversations/<id>/rewind` | Session history, editing a question |
| POST | `/quiz`, `/quiz/<id>/answer`, `/quiz/<id>/submit`, `/quiz/<id>/retry`, `/quiz/<id>/retake` | Assessments |
| GET/DELETE | `/quizzes`, `/quiz/<id>` | Assessment history and review |
| GET/POST/PATCH/DELETE | `/todos[/<id>]`, POST `/todos/reorder`, `/todos/bulk`, `/todos/<id>/duplicate` | To-do list |
| GET | `/subjects/overview` | Per-subject facts for the Subjects page |
| GET/POST/DELETE | `/review`, `/review/all`, `/review/<id>` | Review deck: due cards, answer a card, remove a card |
| GET/POST | `/assignments`, `/assignments/<id>/start`, `/assignments/<id>/done` | A student's assignments |
| GET/POST/PATCH/DELETE | `/admin/assignments[/<id>]` | Setting assignments and following progress |
| GET | `/report`, `/admin/students/<id>/report` | Progress reports |
| GET | `/todos/summary` | To-dos due today or overdue, for reminders |
| GET | `/progress`, `/leaderboard` | Progress and gamification |
| GET | `/library[/<slug>]`, `/search?q=` | Study notes |
| POST | `/translate`, `/tts` | Translation and speech |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Accounts |
| GET/PATCH | `/me` | Profile and settings |
| POST | `/feedback` | Feedback |
| GET | `/admin/overview`, `/admin/students`, `/admin/feedback` | Teacher analytics |
| GET/POST/PUT/DELETE | `/admin/documents[/<slug>]` | Content editor |
| GET/PUT | `/admin/ai`, GET `/admin/ai/models`, `/admin/ai/key`, POST `/admin/ai/test` | AI providers, keys, models and connection test |

---

## Deployment

The `Procfile` runs gunicorn with threads, which streaming answers need:

```
build:  pip install -r requirements.txt && cd frontend && npm ci && npm run build
start:  gunicorn "run:app" --worker-class gthread --threads 8 --timeout 180
```

Set `TATVAX_SECRET_KEY`, `TATVAX_SECURE_COOKIES=1` (on HTTPS) and `TATVAX_BEHIND_PROXY=1` (behind a proxy), and give the server a persistent disk for `instance/`. That folder holds the SQLite database, including any AI keys saved from the console, so keep it private. Rate limits are kept in memory by default; if you run several worker processes (for example `gunicorn -w 4`), set `TATVAX_SHARED_RATE_LIMIT=1` so they share limits through the database. Set `TATVAX_UTC_OFFSET_MINUTES` if the school is outside India.

---

## Known limitations

- TatvaX stores data in SQLite, which comfortably serves one school on one server. A multi-school deployment would need a move to a database server such as PostgreSQL, which is not built in yet.
- Photos are sent to the AI provider to be answered and are not stored. With NVIDIA, Gemini, OpenAI or Claude they work out of the box; other providers need a model that accepts images.
- Nepali, Sanskrit and Konkani have the main screens translated; voice input for Sanskrit and Konkani depends on the browser.

- Voice *input* uses the browser's Web Speech API in Chrome and Edge. In other browsers (Brave, Firefox) the recording goes through the server to Google's free speech service, which needs an internet connection and can be rate limited. On a phone, voice input needs the https address (the one-time certificate warning). Read-aloud falls back to server-generated audio when the device has no voice for a language; Odia and Assamese only work on devices that provide their own voice.
- The interface is fully translated into English. The other 12 languages cover the main screens and fall back to English for the rest; review by native speakers is welcome. AI answers are fully in the chosen language.
- Notes mode translates with free public endpoints, which can be rate limited.

---

## License

MIT. See [LICENSE](LICENSE).
