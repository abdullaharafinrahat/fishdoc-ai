# FishDoc AI (v1)

A fish health screening and investigation assistant for fish farmers in Bangladesh.

## Core Design Principles
- **Chat-first, text-only is valid**: A photo is never required to start or complete an investigation.
- **Urgency first**: Fixed code-based rules immediately flag gasping at the surface, sudden/mass deaths, and rapidly rising mortality before asking more questions.
- **Water & pond causes always considered**: Evaluates dissolved oxygen, ammonia, pH, temperature, recent rain, stocking, and feed alongside disease possibilities.
- **Safety enforced in code**: Never states a confirmed diagnosis, never prescribes antibiotic or chemical doses.
- **Bangla default + English**: Designed for cheap Android phones and slow connections (client-side canvas image compression before upload).

## Architecture
- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS (`frontend/`)
- **Backend**: Python FastAPI (`backend/`), SQLite local storage (swappable to PostgreSQL+pgvector / Supabase)
- **LLM & Vision Provider**: Interface configured for **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`, `thinking_level=minimal`) via `GEMINI_API_KEY`. When `GEMINI_API_KEY` is not set, a deterministic `LocalInvestigationProvider` runs the same 5 tools (`update_case`, `analyze_image`, `search_knowledge`, `check_urgency`, `make_report`) so the app works end-to-end immediately.
- **Custom Rohu Classifier**: Marked `unavailable_experimental` in v1. MatsyaDx-BD v2 (Mendeley Data, DOI `10.17632/sxkynv9t7n.2`, CC BY 4.0) is documented in the Disease Library as the reference dataset for future fish-level cross-validated training.

## Running Locally

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional: add GEMINI_API_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`. API requests to `/api/*` are proxied automatically to `http://127.0.0.1:8000/api/*`.

### 3. Tests
```bash
cd backend
PYTHONPATH=. pytest -v
```

## What You Need to Provide for Live AI Mode
- `GEMINI_API_KEY` (set in `backend/.env` or server environment) to enable live `gemini-3.5-flash-lite` conversation, Bangla voice audio, and Gemini Vision photo screening.
- Optional: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `DATABASE_URL` (PostgreSQL + pgvector) for cross-device auth and cloud storage.
