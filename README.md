# Knovara — Phase 3

React + Vite + TypeScript. Includes all Phase 1–2 UI plus Supabase authentication and profiles.

## Setup

1. Create a free Supabase project at https://supabase.com/dashboard.
2. Open SQL Editor, paste and run `supabase/migrations/001_profiles.sql` in a new query. This creates private per-user profiles, an automatic signup trigger, and row-level security.
3. In the project Connect dialog copy the project URL and publishable key (legacy anon key also works). Never use the service-role or secret key in Vite.
4. In PowerShell from the project root:
   ```powershell
   cd frontend
   Copy-Item .env.example .env.local
   notepad .env.local
   npm install
   npm run dev
   ```
   Replace both placeholders in `.env.local`, save, and restart Vite after changes.
5. Authentication > URL Configuration: set Site URL to `http://localhost:5173` for development. Add `http://localhost:5173/login` and `http://localhost:5173/reset-password` to Redirect URLs. Add equivalent HTTPS production URLs when deploying.
6. Enable Email provider and confirmation in Authentication. For public signup/password recovery, configure custom SMTP; the default Supabase mail service has restrictions and may not deliver to arbitrary addresses. For local testing use an eligible test recipient. Do not disable verification for public deployment.
7. Optional Google OAuth: create a Web application OAuth client in Google Cloud, use the Supabase provider callback URL shown in the dashboard as an authorized redirect URI, then enter client ID and secret in Supabase Authentication > Providers > Google and enable it. Configure Google consent screen/test users as necessary. Keep Google secret out of frontend.
8. Open http://localhost:5173. Sign up, confirm email, log in, edit profile, log out, and test reset. Try `/dashboard` after logout; it should redirect to login. Test two different accounts to confirm profile isolation.
9. `npm run build` checks TypeScript and builds production assets. For Vercel use frontend as root, Vite preset, output dist, and the two VITE variables.

## Scope and limitations

No live Supabase project is configured in this archive. Quiz pages remain placeholders, stats are initial zero values, and no original documents are stored. Profile edits are persisted in PostgreSQL; dashboard greeting currently uses signup metadata. Google and email flows require provider configuration. No Python or Google Gemini setup until later phases. Browser and live authentication testing must be performed with your own project. Never commit `.env.local`.

## Phase 4: Document processing

Keep your existing frontend/.env.local and Supabase project. No new migration is needed. Add VITE_API_URL=http://localhost:8000 to frontend/.env.local.

In PowerShell, from the project root:

```powershell
cd backend
py -3 -m venv .venv
Copy-Item .env.example .env
notepad .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in backend/.env to the same values as the frontend. Keep the backend terminal running. In another terminal, from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Sign in, visit /create, upload a document and select Extract document. The backend health endpoint is http://localhost:8000/health and API docs are at http://localhost:8000/docs. Supported formats are PDF, DOCX and PPTX.

Tests: from backend, run `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`. Five automated tests passed in the preparation environment (mocked authenticated upload, missing auth, DOCX/PPTX extraction, empty PDF and invalid PDF). Live Supabase, browser build, text PDF extraction are not verified. OCR, image/diagram extraction, persistent document storage, AI, and production-grade upload isolation/rate limiting are not included. Do not expose this development backend publicly before hardening it. The Dockerfile is provided for later deployment, not tested.

## Phase 5 update: AI quiz generation

This archive includes phases 1–5. Preserve frontend/.env.local and backend/.env from your existing project. Apply supabase/migrations/002_quizzes.sql in Supabase SQL Editor after 001_profiles.sql. The new schema stores quiz questions as JSONB inside quizzes, and tracks generation attempts in generation_logs. Students can only read their own quizzes; server-only writes use the service-role key. Do not publish that key or put it in frontend variables.

Add to backend/.env:

```env
SUPABASE_SERVICE_ROLE_KEY=your_legacy_service_role_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GLOBAL_DAILY_GENERATIONS=15
```

Obtain the legacy service_role key in Supabase project API Keys; keep it server-side. Get a Gemini key at https://aistudio.google.com/apikey. Keep existing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and ALLOWED_ORIGINS. Reinstall backend requirements using your virtual environment and restart uvicorn. Run npm install and npm run dev inside frontend. The health response version is now 0.5.0.

Login, upload a text-based document, extract it, select quiz settings, consent to sending excerpts to Google Gemini, and generate. The saved quiz opens in a read-only viewer with expandable answers and evidence. My Quizzes lists the latest 50; dashboard displays live quiz count and recent quizzes. Interactive scoring/timers and attempt records are Phase 6. Subjects are text labels for now; editing/export and advanced library features are later phases.

Limits: 5 attempts per student per UTC day, 15 global by default, one recent in-flight attempt per student, 10 MB per file. Failed AI attempts count toward quota; provider token/rate limits may be reached first. Source excerpts are sampled up to 12,000 characters across up to 20 sections for long documents; not comprehensive coverage. Split long documents for more coverage. No automatic retries; users may retry manually within quota. Evidence is matched against source text but does not prove factual correctness; students should review AI answers. Explanations and source references are always included. No original files retained permanently; quiz evidence excerpts and file metadata are saved. No scanned PDF OCR. The service-role key is privileged, and public deployment requires additional abuse protection and privacy/security review.

Provider update: Gemini 3.5 Flash-Lite is the default model. The backend uses the Gemini REST API via existing httpx, so no new SDK is required. Remove GROQ_API_KEY from your local backend .env if present. Keep your AI Studio project on the free tier and check project-specific quotas. Free-tier submitted content may be used to improve Google products; avoid confidential or personal documents. This app uses extracted text, not native PDF or image input. No new database migration is needed if 002_quizzes.sql was already applied.

Testing: run backend unit tests as described above. Live Gemini, Supabase and frontend build require local testing with your credentials.

### Format update

Legacy .ppt uploads are rejected. PDF, DOCX and PPTX are supported. LibreOffice is no longer required; remove LIBREOFFICE_PATH from your existing backend .env if present. No database migration is required for this update.

## Phase 6 — interactive quizzes (0.6.0)

This release builds on Phase 5 Gemini without legacy PPT support. Keep `frontend/.env.local` and `backend/.env` from your working installation; no new keys or packages are needed. Back up your project before replacing source files. Run `supabase/migrations/003_attempts.sql` in the existing Supabase SQL Editor before testing. Do not rerun earlier migrations if already applied.

Start FastAPI from `backend` with `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000`; start Vite from `frontend` with `npm install` and `npm run dev`. Health version is 0.6.0. Select a saved quiz, choose Practice or Exam, optionally set a timer and shuffle, and start. Save progress or navigate to another question to persist answers. History resumes unfinished sessions; results show scores and answer explanations. Retaking creates a new attempt after completion. Timed sessions continue when away; on expiration only previously saved answers count. Expired attempts finalize when the browser contacts the API, not via a background worker.

Scoring is performed on the server using the stored quiz snapshot; text answers are case-insensitive and whitespace-normalized, and multiple select requires the exact set of correct options. No partial credit. Exam mode is for self-study, not proctoring: students can still view their own answer keys via their saved quizzes and database read access. Practice feedback is a local preview; the server calculates final scores. The dashboard average covers the latest 100 completed attempts; full analytics and study streaks are Phase 8. History lists up to 100 attempts. Unsaved edits can be lost on navigation/refresh. Only one unfinished attempt per quiz and user is allowed; simultaneous updates are checked with a revision counter. Each student can only read their own attempts via RLS; write access is reserved for the authenticated backend with service-role credentials.

Tests: `python -m unittest discover -s tests -v` from backend. 19 unit tests passed in the build environment. Frontend npm dependencies were not cached, so TypeScript/Vite build and browser behavior could not be tested. Live Supabase migration and persistence also require local testing.

## Phase 7–9 update (0.9.0)

Preserve frontend/.env.local and backend/.env from your working Phase 6. Run ONLY `supabase/migrations/004_management.sql` in Supabase SQL Editor after migrations 001–003. This adds favorite/archive flags, indexes, and attempt subject snapshots. Deleting quizzes preserves prior attempts (including unfinished attempts); deleted quizzes cannot be retaken. Existing attempt questions are unchanged. Restart both servers, install dependencies from existing manifests, and check `/health` for 0.9.0.

Phase 7: searchable paginated library, subject and difficulty filters, sort, favorite/archive/restore, duplicate/delete, edit title/subject/questions/options/accepted answers/explanations, reorder and remove, add identification questions, browser Print / Save PDF (optional answer key). Edited questions are marked as student-edited rather than retaining misleading source evidence. History retains the Phase 6 latest 100 attempt list.

Phase 8: Analytics route, 7/30/90-day statistics, daily score chart, subject scores, streak, elapsed attempt time, recent results, CSV export. Up to 5,000 completed attempts; elapsed time includes breaks. Dashboard retains latest-100 average and links to analytics.

Phase 9: owner-filtered management endpoints, question validation, bounded request body, per-process authenticated rate limiting (120 requests/minute), bounded document sections, database indexes, existing database-backed daily AI quota. Rate limiting is not distributed; file parsing is not sandboxed; production security audit, account deletion, privacy/legal pages, frontend E2E and live database tests remain outstanding. No additional dependencies or secrets required. Automated backend tests: `python -m unittest discover -s tests -v` (25 passed locally). TypeScript transpilation syntax check only, full npm build and live Supabase/Gemini not tested here.

Local smoke test: apply migration, log in, generate a quiz, edit and duplicate it, archive and restore, print with/without answer key, take a quiz, check score and analytics, delete the quiz and verify prior results remain. Test another account cannot access its quiz ID. Run npm run build.

## Version 1.1 — Private document library (supersedes older no-storage notes)

Based on the existing Knovara 0.9.0 source and its theme-aware K branding. The library is an original implementation, not copied from Bookwyrm. Existing quizzes, attempts, Gemini configuration and profiles remain unchanged.

1. Back up the project and preserve `frontend/.env.local` and `backend/.env`. Run migration `005_documents.sql` in your existing Supabase SQL Editor, after migrations 001–004. It creates `public.documents`, a private `knovara-documents` Storage bucket, owner-only read policies and a quota trigger. Check that no unrelated broad Storage policies grant access to this bucket.
2. In frontend: `npm install` (adds `pdfjs-dist` 4.10.38), then `npm run dev` or `npm run build`. Node 22 is recommended. In backend: install existing requirements and start Uvicorn; `/health` now returns version 1.1.0. No new secrets.
3. Log in, open Documents, upload a readable PDF, DOCX or PPTX. The library validates the file using existing extraction, stores the original privately until deleted, and lists the filename, size, date and usage. Open a PDF in the canvas-based PDF.js reader with page controls and zoom. DOCX/PPTX have extracted-text previews, not native layout rendering. Download originals or create quizzes from saved documents; click Extract document in the existing quiz form, configure and generate. Library upload, reading and downloading do not call Gemini.
4. Limits: 10 files per user, 10 MiB per file, 50 MiB per user and 500 MiB global reserved capacity for this library. Quotas count incomplete uploads; actual provider storage/bandwidth limits also apply. Pending uploads can be cleaned up via Delete after two minutes. If an upload/delete fails, refresh the list and retry cleanup. Do not manually delete metadata rows or user accounts before removing the storage objects. Account deletion workflow is not implemented; the foreign key restricts deletion while document rows remain to avoid orphan files.
5. Confirm a second account cannot list, download, or delete another student's document; test PDF page navigation/zoom, Word and PowerPoint text preview, saved-file quiz creation, deletion, and retained quiz history. Confirm the private bucket remains private. The canvas reader does not implement text selection, searching, annotations, OCR, or clickable source citations. Existing document extraction still requires readable text and is not sandboxed. Documents and quiz evidence may contain sensitive information; restrict beta access until privacy and security safeguards are verified.
6. For a deployed site: apply migration before pushing; keep current Vercel and Render environment variables and allow automatic redeploy. Use the same production origins; verify API health and login after deploy. Storage persists across backend restarts but is subject to Supabase account/project retention, quotas and service terms. Do not treat it as a permanent backup.

Validation in preparation environment: 31 Python tests passed (including 6 library tests); frontend dependency installation failed because the npm cache did not contain dependencies. Full TypeScript/Vite build, browser PDF rendering, SQL migration, Storage API calls, and live two-account RLS testing are unverified. No production deployment performed.

## Library refresh (v1.1.1)

Book-inspired shelf and list layouts, format filters, sorting, drag-and-drop upload, and a reading guide. PDF text search lists matching pages and jumps to a selected page. Last page is saved locally per account and document on the current browser. Search is text-only and does not highlight exact passages or OCR scanned pages. Existing 005_documents.sql migration is sufficient; no new database changes or credentials. Backend version remains 1.1.0. Frontend TypeScript syntax checked; full build and live browser tests pending.
