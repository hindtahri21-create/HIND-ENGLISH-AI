# HIND ENGLISH AI

A personal English teacher that takes a Moroccan Darija speaker from absolute beginner (A0) to a **genuine** upper-intermediate level (B2). It's built in Python (Flask) and runs on your own computer. It works **without any paid API**.

- **Structured CEFR path:** 5 levels, 15 modules, 50 lessons. Each lesson has an explanation, examples, vocabulary, listening, speaking, reading or writing, and a quiz.
- **Darija first, then English:** 42 grammar topics are explained in Moroccan Darija (Arabic script). Darija support fades automatically as your level rises (or set it yourself).
- **Voice:** English audio at normal and slow speed, microphone practice, voice conversations with the teacher, hands-free mode, and pronunciation training.
- **AI teacher with 7 modes:** Learn, Practice, Conversation, Grammar, Vocabulary, Exam, Revision. It corrects every sentence, explains each mistake in Darija and remembers recurring mistakes.
- **Vocabulary trainer:** 296 words in 25 topics (including CATIA/NX, BIW and interviews), with Darija, definitions, examples, synonyms and antonyms. Uses spaced repetition (SM-2), and words you forget come back more often.
- **Real-life scenarios:** 15 role-plays, from shopping to salary negotiation, plus an engineering track (CAD design reviews, BIW, technical problems, international clients, technical interviews).
- **Honest assessment:** placement test, daily, weekly and monthly quizzes, mock CEFR tests and end-of-level exams. A level is certified **only** with 70% overall **and** at least 60% in each of grammar, vocabulary, reading, listening, writing and speaking. Finishing lessons never unlocks a level.
- **Progress analytics:** 8 skills tracked separately, history charts, weekly report, weak points, strengths, repeated mistakes, forgotten words, and an automatic 7-day plan.
- **Dashboard:** welcome banner, overall progress ring, level, streak, vocabulary, grammar and speaking cards, a weekly chart (this week or last week), your learning path (completed, current, up next, locked), weaknesses, next lesson, a B2 time estimate at your real pace, and quick actions. Every number comes from your database. When something isn't measured yet, the card says so instead of showing a made-up value.
- **Search and reminders:** the top bar searches lessons, grammar, words (English or Darija) and scenarios. The bell lists real reminders: words due, daily goal, exam ready, repeated mistakes.
- **Professional product basics:** accounts with hashed passwords, CSRF protection, dark and light themes, responsive layout (desktop and mobile), backup and restore, logging, and an automated test suite.

---

## Phone app (no PC needed)

The `docs/` folder is a phone version of the app, published with GitHub Pages:

**https://hindtahri21-create.github.io/HIND-ENGLISH-AI/**

- **Add it to your home screen.** On iPhone: open the link in **Safari**, then **Share › Add to Home Screen**. On Android: open it in **Chrome**, then **⋮ › Add to Home screen**.
- **What it includes:** the same 50 lessons, grammar, vocabulary with spaced repetition, quizzes, end-of-level exams with the same pass rules, listening, speaking, the offline teacher and progress tracking.
- **Your data:** progress is stored **on the phone only** and is separate from the PC version. Use **Settings › Download backup** regularly.
- **Offline:** after the first visit it also works without internet.
- **Microphone:** speech recognition depends on the phone's browser. If it's unavailable, every speaking task lets you type instead. On iPhone, the microphone may only work when the app is opened in Safari rather than from the home-screen icon.
- **Updating the content:** after you change lessons or words in Python, run `python scripts/build_mobile.py`, then commit and push.

---

## 1. Install and run on Windows

You need **Python 3.10 or newer** ([python.org/downloads](https://www.python.org/downloads/)). During installation, tick **"Add python.exe to PATH"**.

### Option A: double-click

1. Download the project (GitHub: **Code > Download ZIP**) and extract it.
2. Double-click **`start_windows.bat`**.
   The first run creates a virtual environment and installs the requirements (about 1 minute). Then the app opens in its own window.

### Option B: terminal (VS Code)

Open the folder in Visual Studio Code, then open **Terminal > New Terminal** and run:

```bat
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

The app opens in **its own window** (Edge or Chrome in app mode: no address bar, no tabs; microphone and audio work). **Closing the window stops the app.** Create your account, then take the placement test.

To run it as a normal website instead: `python run.py --server`, then open http://127.0.0.1:5000.

> If PowerShell refuses `venv\Scripts\activate`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use the "Command Prompt" terminal instead.

On the first run, `run.py` creates a `.env` file with a random `SECRET_KEY`. You can edit it later (see section 3).

**Next time:** `venv\Scripts\activate` then `python run.py`, or double-click `start_windows.bat`.

### macOS / Linux

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python run.py
```

---

## 2. What needs what

| Feature | Works offline / free | Notes |
|---|---|---|
| Lessons, grammar, vocabulary, quizzes, exams, progress | Yes | Everything is stored in `database/hind_english.db` |
| AI teacher (all 7 modes) | Yes, offline teacher | Rule-based corrections, Darija explanations, exercises and scripted conversations |
| Free-form conversation, detailed writing feedback | Needs an AI provider | Free options exist (section 3) |
| Audio playback (listening) | Yes | Uses your browser's built-in voices. Edge has the most natural free voices |
| Speech recognition (speaking) | Chrome / Edge | **Chrome and Edge send microphone audio to their own cloud service** for recognition, so it needs internet. Firefox does not support it; you can type your answers instead |
| Fonts (IBM Plex) | Internet on first load | Falls back to system fonts offline |

**About pronunciation scores.** The browser converts your speech into *words*. The score is the share of target words it recognised. That's a good measure of whether people will understand you, but it is **not** a phoneme-by-phoneme analysis. The app says this wherever it shows those scores.

**About offline writing scores.** Without an AI provider, writing and free-speaking answers are scored by an offline estimator: length, grammar errors found by the corrector, vocabulary range and linking words. The score is capped at 92% and labelled "Offline estimate". With an AI provider, an examiner-style rubric is used instead.

---

## 3. Optional: connect an AI provider

Edit `.env` (it is never committed to Git). Any **OpenAI-compatible** API works:

```ini
AI_PROVIDER=openai_compatible
AI_BASE_URL=...
AI_API_KEY=...
AI_MODEL=...
```

| Provider | Cost | AI_BASE_URL |
|---|---|---|
| **Ollama** (runs on your PC, needs a reasonably powerful computer) | Free, no key | `http://localhost:11434/v1` |
| **Groq** | Free tier with rate limits | `https://api.groq.com/openai/v1` |
| **Google Gemini** | Free tier with limits | `https://generativelanguage.googleapis.com/v1beta/openai` |
| **OpenRouter** | Some free models | `https://openrouter.ai/api/v1` |
| OpenAI | Paid | `https://api.openai.com/v1` |

Free tiers, limits and model names change often, so check the provider's website for a current model name. Examples are in `.env.example`.

Restart the app, then go to **Settings > AI teacher > Test the connection**. If the provider fails or reaches its limit, the app automatically falls back to the offline teacher and shows a short notice.

The provider layer is in `ai/providers.py`. To add another provider, subclass `BaseProvider` and return it from `get_provider()`.

---

## 4. How levels work (and why you can trust them)

1. The **placement test** (30 questions, A0 to B2) sets the level you *study*. It never certifies a level.
2. Each lesson is completed with **70%** on its quiz. Completing lessons does **not** unlock the next level.
3. The **end-of-level exam** tests six skills: grammar, vocabulary, reading, listening, writing and speaking. To pass you need **70% overall and 60% in every skill**. Only then is the level certified and the next one opened.
4. **B2 is never shown as reached** until the B2 exam is passed in all six skills. The "progress toward B2" figure is labelled as an estimate and capped at 99% until then.
5. Mock CEFR tests use the same format but never certify.

The pass marks are in `config/settings.py` (`PASS_OVERALL`, `PASS_PER_SKILL`, `LESSON_PASS`).

---

## 5. Project structure

```
HIND-ENGLISH-AI/
├── run.py                  # entry point (creates .env on first run)
├── start_windows.bat       # one-click start on Windows
├── requirements.txt, .env.example, .gitignore, LICENSE, pytest.ini
├── config/settings.py      # configuration from environment variables
├── app/                    # Flask application
│   ├── __init__.py         # app factory, logging, CSRF, error pages
│   ├── models.py           # SQLAlchemy models (users, progress, words, mistakes, results...)
│   ├── routes/             # auth.py, pages.py, api.py (JSON API)
│   ├── backup.py           # export / import user data
│   └── cli.py              # flask backup-db / reset-password
├── ai/
│   ├── providers.py        # provider architecture (offline + OpenAI-compatible)
│   ├── corrector.py        # offline grammar corrector with Darija explanations
│   └── teacher.py          # 7 teaching modes, scenario conversations, prompts
├── learning/
│   ├── curriculum.py       # A0-B2 levels, modules, 50 lessons
│   ├── srs.py              # spaced repetition (SM-2 variant)
│   └── content/            # grammar.py, vocabulary.py, skills.py, scenarios.py
├── assessments/            # question generation, grading, level rules, writing evaluation
├── progress/               # tracker (XP, streaks, mastery, mistakes), analytics (reports, plan), dashboard (dashboard data, reminders)
├── speech/                 # word-level speech scoring + pronunciation sets
├── templates/              # Jinja2 pages
├── static/css/             # app.css (tokens + components), shell.css (sidebar, top bar, mobile menu), dashboard.css
├── static/js/              # ui.js (menus, animations), dashboard.js, speech.js, charts.js, quiz.js, tutor.js, vocab.js, practice.js
├── database/  logs/  backups/
├── scripts/backup_db.py
└── tests/                  # pytest suite
```

---

## 6. Backup and restore

- **In the app:** Settings > Backup and restore. *Download backup* exports all your progress as JSON. *Restore backup* replaces your current progress with a file.
- **Database file:** `python scripts/backup_db.py` copies `database/hind_english.db` into `backups/`.
- **Forgot your password?** `flask --app run reset-password you@example.com NewPassword123`

---

## 7. Run the tests

```bat
venv\Scripts\activate
python -m pytest
```

The tests cover registration and login, CSRF, every page and every lesson, lesson quizzes, the placement test, the level-exam rules (including failing when one skill is weak), daily, weekly and monthly quizzes, mock tests, spaced repetition, all tutor modes, scenario conversations, speech scoring, dictation, writing evaluation, settings, backup round-trip and content integrity.

---

## 8. Upload to GitHub

The folder is already a Git repository with a first commit. To publish it:

**With the website (easiest):**

1. Go to https://github.com/new, name the repository `HIND-ENGLISH-AI`, choose Private or Public, and **do not** add a README or .gitignore. Click **Create repository**.
2. In the project folder, run (replace `YOUR-USERNAME`):

```bat
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/HIND-ENGLISH-AI.git
git push -u origin main
```

Git will ask you to sign in to GitHub in your browser the first time.

**With GitHub CLI** (`winget install GitHub.cli`, then `gh auth login`):

```bat
gh repo create HIND-ENGLISH-AI --private --source=. --push
```

If Git isn't installed: `winget install Git.Git` (or download it from git-scm.com), then restart the terminal.

`.env`, the database, logs and backups are excluded by `.gitignore`, so your passwords, API keys and progress are never uploaded.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `python` is not recognised | Reinstall Python with "Add python.exe to PATH", or use `py` instead of `python` |
| Microphone does nothing | Use Chrome or Edge, allow the microphone (lock icon in the address bar), and check the internet connection |
| No sound | Check the system volume, then Settings > Voice > *Play a test sentence* and try another voice |
| "Your session expired" | Reload the page |
| Port 5000 is busy | Set `PORT=5050` in `.env` |
| Something broke | See `logs/app.log` |

License: MIT.
