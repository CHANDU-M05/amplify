# AMPLIFY — Personal Client Relationship & Productivity Assistant

AMPLIFY is a single-user, AI-assisted personal CRM and daily productivity web application. It consolidates prospect records, interaction history, follow-up scheduling, personal tasks, and optional Gemini AI assistance in a responsive workspace.

> **Disclaimer:** AMPLIFY is an independent personal productivity project. While Amplify Today is the workplace context that inspired it, AMPLIFY maintains an independent identity and does not connect to external company systems.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Backend:** Python 3.14+, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2
- **Database:** SQLite (default local persistence, PostgreSQL-compatible via SQLAlchemy/Alembic)
- **AI (Optional):** Google Gemini REST API (`gemini-2.5-flash`). All manual CRM workflows work 100% without AI.

---

## Installation & Local Setup

### 1. Clone and configure environment

```bash
cp .env.example .env
```

Edit `.env` before running outside local development:

- `APP_SECRET_KEY`: Set to a long random secret string (e.g., `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`).
- `APP_PASSWORD_HASH`: Generate a PBKDF2-SHA256 hash and clear `APP_PASSWORD`:
  ```bash
  cd backend
  .venv/bin/python -m app.core.security "your-strong-password"
  ```
- `APP_ENV`: Keep `development` for local HTTP; set `production` behind HTTPS (enables `Secure` cookie flag).
- `GEMINI_API_KEY` *(optional)*: Set only if you want AI requirement extraction, summaries, recommendations, and drafts.

### 2. Backend setup & database migrations

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head
```

Start the backend server:

```bash
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### 3. Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` to `http://127.0.0.1:8000`.

---

## Testing & Verification

Run the backend test suite:

```bash
cd backend
.venv/bin/pytest -v
```

Run the frontend TypeScript check and production build:

```bash
cd frontend
npm run build
```

---

## Data Export & Backup / Restore

- **JSON / CSV Export:** Open **Settings → Data Export & SQLite Backup** (or `GET /api/export`, `GET /api/export/csv/{contacts|interactions|follow_ups|tasks}`). Exports include archived contacts and AI records while excluding all secrets and authentication material.
- **SQLite Online Backup:** Click **Create SQLite Backup** in **Settings** (or `POST /api/backup`) to create a consistent snapshot using `sqlite3.Connection.backup` in `backups/`.
- **Restore Procedure:** See [docs/BACKUP_AND_RESTORE.md](docs/BACKUP_AND_RESTORE.md) for safe verification in a separate database before replacing `amplify.db`.

---

## Known Limitations

- **Single-user only:** Designed for one user with a single workspace password; no multi-user accounts, registration, or role permissions.
- **Stateless session expiry:** Signed HTTP-only cookies expire after 7 days and clear on logout; rotating `APP_SECRET_KEY` invalidates all active sessions.
- **No built-in login rate limiter:** If deployed publicly, place behind HTTPS and a reverse proxy with rate limiting.
- **No external integrations in v1.0:** No automatic Gmail, WhatsApp, or Google Calendar sync.

