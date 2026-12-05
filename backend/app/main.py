import os, asyncio
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
import httpx
from .extract import extract, ExtractionError, MAX_BYTES

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
app = FastAPI(title="Knovara API", version="1.1.0")
from .security import RequestLimit, UserLimiter

app.add_middleware(RequestLimit)
limiter = UserLimiter()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        x.strip()
        for x in os.getenv(
            "ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173"
        ).split(",")
        if x.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
bearer = HTTPBearer(auto_error=False)
slots = asyncio.Semaphore(2)


async def require_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    if not credentials:
        raise HTTPException(401, "Sign in first.")
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if not url or not key or "YOUR_PROJECT_REF" in url or "YOUR_PUBLISHABLE" in key:
        raise HTTPException(503, "Backend Supabase configuration is missing.")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                url + "/auth/v1/user",
                headers={
                    "apikey": key,
                    "Authorization": f"Bearer {credentials.credentials}",
                },
            )
    except httpx.HTTPError:
        raise HTTPException(503, "Authentication service unavailable.")
    if r.status_code in (400, 401, 403):
        raise HTTPException(401, "Session invalid or expired. Sign in again.")
    if r.status_code != 200:
        raise HTTPException(503, "Authentication service unavailable.")
    user = r.json()
    if not user.get("id"):
        raise HTTPException(401, "Invalid user session.")
    await limiter.check(user["id"])
    return user["id"]


@app.get("/health")
def health():
    return {"status": "ok", "version": "1.1.0"}


@app.post("/api/documents/extract")
async def extract_document(
    file: UploadFile = File(...), user_id: str = Depends(require_user)
):
    filename = Path((file.filename or "").replace("\\", "/")).name
    try:
        data = await file.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise HTTPException(413, "Maximum file size is 10 MB.")
        async with slots:
            result = await run_in_threadpool(
                extract, data, Path(filename).suffix.lower()
            )
        return {"filename": filename, "file_size": len(data), **result}
    except ExtractionError as e:
        raise HTTPException(422, str(e))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            422,
            "Unable to read this document. Check that it is valid and not corrupted.",
        )
    finally:
        await file.close()


from fastapi import Form
from pydantic import ValidationError
from .quiz import Settings, generate, select_sections


def database_config():
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise HTTPException(503, "Configure the backend service-role key.")
    return url + "/rest/v1", {"apikey": key, "Authorization": f"Bearer {key}"}


@app.post("/api/quizzes/generate")
async def generate_quiz(
    file: UploadFile = File(...),
    settings: str = Form(...),
    user_id: str = Depends(require_user),
):
    try:
        config = Settings.model_validate_json(settings)
        if len(set(config.types)) != len(config.types):
            raise ValueError()
    except (ValidationError, ValueError):
        await file.close()
        raise HTTPException(422, "Invalid quiz settings.")
    filename = Path((file.filename or "").replace("\\", "/")).name[:255]
    try:
        data = await file.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise HTTPException(413, "Maximum file size is 10 MB.")
        async with slots:
            result = await run_in_threadpool(
                extract, data, Path(filename).suffix.lower()
            )
    except ExtractionError as e:
        raise HTTPException(422, str(e))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "Unable to read this document.")
    finally:
        await file.close()
    sections = select_sections(result["sections"])
    if sum(len(s["text"]) for s in sections) < 100:
        raise HTTPException(422, "Not enough readable text to generate questions.")
    if not os.getenv("GEMINI_API_KEY"):
        raise HTTPException(503, "Configure GEMINI_API_KEY first.")
    url, headers = database_config()
    async with httpx.AsyncClient(timeout=90) as client:
        log_id = None
        status = "failed"
        try:
            r = await client.post(
                url + "/rpc/reserve_generation_v2",
                headers=headers,
                json={
                    "p_user": user_id,
                    "p_global": max(
                        1, min(100, int(os.getenv("GLOBAL_DAILY_GENERATIONS", "15")))
                    ),
                },
            )
            if not r.is_success:
                raise HTTPException(
                    503, "Quota database unavailable. Apply migration 009."
                )
            reservation = r.json()
            reason = reservation.get("reason")
            messages = {
                "personal_limit": "You have generated 5 quizzes today. Your allowance resets at midnight UTC.",
                "attempt_limit": "You have used 10 generation attempts today. Try again after midnight UTC.",
                "global_limit": "Knovara has reached its shared daily generation limit. Try again after midnight UTC.",
                "running": "Another generation is running. Wait for it to finish before trying again.",
            }
            if reason in messages:
                raise HTTPException(429, messages[reason])
            log_id = reservation.get("id")
            if not log_id:
                raise HTTPException(503, "Invalid quota reservation response.")
            quiz = await generate(client, config, sections)
            row = {
                "user_id": user_id,
                "title": (config.title.strip() or quiz.title)[:120],
                "subject": (config.subject.strip() or quiz.subject)[:80],
                "difficulty": config.difficulty,
                "language": config.language,
                "filename": filename,
                "questions": [q.model_dump() for q in quiz.questions],
            }
            saved = await client.post(
                url + "/quizzes",
                headers={**headers, "Prefer": "return=representation"},
                json=row,
            )
            if not saved.is_success:
                raise HTTPException(
                    503, "Quiz could not be saved. Check migration 002."
                )
            status = "success"
            return saved.json()[0]
        except httpx.HTTPError:
            raise HTTPException(503, "Database or AI service unavailable.")
        finally:
            if log_id:
                try:
                    updated = await client.patch(
                        url + "/generation_logs",
                        headers=headers,
                        params={"id": f"eq.{log_id}"},
                        json={"status": status},
                    )
                    if not updated.is_success:
                        __import__("logging").getLogger(__name__).error(
                            "Generation log update failed: HTTP %s", updated.status_code
                        )
                except httpx.HTTPError:
                    __import__("logging").getLogger(__name__).exception(
                        "Generation log update failed"
                    )


from uuid import UUID
from .attempts import (
    StartAttempt,
    Progress,
    start_attempt,
    get_attempt,
    update_attempt,
    public_attempt,
)


@app.post("/api/attempts/start")
async def begin_attempt(config: StartAttempt, user_id: str = Depends(require_user)):
    url, headers = database_config()
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            return public_attempt(
                await start_attempt(client, url, headers, user_id, config)
            )
    except httpx.HTTPError:
        raise HTTPException(503, "Attempt database unavailable.")


@app.get("/api/attempts/{id}")
async def read_attempt(id: UUID, user_id: str = Depends(require_user)):
    url, headers = database_config()
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            row = await get_attempt(client, url, headers, user_id, id)
            return public_attempt(await update_attempt(client, url, headers, row))
    except httpx.HTTPError:
        raise HTTPException(503, "Attempt database unavailable.")


@app.post("/api/attempts/{id}/progress")
async def save_attempt(
    id: UUID, progress: Progress, user_id: str = Depends(require_user)
):
    url, headers = database_config()
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            row = await get_attempt(client, url, headers, user_id, id)
            return public_attempt(
                await update_attempt(client, url, headers, row, progress)
            )
    except httpx.HTTPError:
        raise HTTPException(503, "Attempt database unavailable.")


from .manage import Change, validate_edit


@app.post("/api/quizzes/{id}/manage")
async def manage_quiz(id: UUID, change: Change, user_id: str = Depends(require_user)):
    url, headers = database_config()
    filters = {"id": f"eq.{id}", "user_id": f"eq.{user_id}"}
    headers = {**headers, "Prefer": "return=representation"}
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(url + "/quizzes", headers=headers, params=filters)
            if not r.is_success:
                raise HTTPException(503, "Quiz database unavailable.")
            if not r.json():
                raise HTTPException(404, "Quiz not found.")
            row = r.json()[0]
            if change.action == "duplicate":
                copy = {
                    k: row[k]
                    for k in (
                        "subject",
                        "difficulty",
                        "language",
                        "filename",
                        "questions",
                    )
                }
                copy.update(user_id=user_id, title=(row["title"][:113] + " (copy)"))
                r = await client.post(url + "/quizzes", headers=headers, json=copy)
            elif change.action == "delete":
                r = await client.delete(
                    url + "/quizzes", headers=headers, params=filters
                )
            else:
                if change.action == "edit":
                    if (
                        not change.title
                        or not change.title.strip()
                        or not change.subject
                        or not change.subject.strip()
                        or change.questions is None
                    ):
                        raise HTTPException(
                            422, "Title, subject and questions are required."
                        )
                    try:
                        validate_edit(change.questions)
                    except ValueError as e:
                        raise HTTPException(422, str(e))
                    patch = {
                        "title": change.title.strip(),
                        "subject": change.subject.strip(),
                        "questions": [q.model_dump() for q in change.questions],
                    }
                else:
                    if change.value is None:
                        raise HTTPException(422, "Missing value.")
                    patch = {
                        (
                            "favorite" if change.action == "favorite" else "archived"
                        ): change.value
                    }
                r = await client.patch(
                    url + "/quizzes", headers=headers, params=filters, json=patch
                )
            if not r.is_success:
                raise HTTPException(503, "Could not update quiz. Check migration 004.")
            if not r.json():
                raise HTTPException(404, "Quiz no longer exists.")
            return r.json()[0] if change.action != "delete" else {"deleted": True}
    except httpx.HTTPError:
        raise HTTPException(503, "Quiz database unavailable.")


from .library import (
    prepare_document,
    save_document,
    remove_object,
    claim_preview,
    build_preview,
    preview_path_for,
)
from . import preview as previews


@app.post("/api/library/upload")
async def upload_library_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    user_id: str = Depends(require_user),
):
    try:
        data = await file.read(MAX_BYTES + 1)
        async with slots:
            row = await run_in_threadpool(
                prepare_document, user_id, file.filename, data
            )
    except ExtractionError as e:
        raise HTTPException(422, str(e))
    except Exception:
        raise HTTPException(422, "Unable to read this document.")
    finally:
        await file.close()
    url, headers = database_config()
    storage = url.removesuffix("/rest/v1") + "/storage/v1"
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            saved = await save_document(client, url, storage, headers, row, data)
            if saved["extension"] != "pdf" and previews.available():
                try:
                    # The upload already succeeded, so a preview problem must never turn it into an error.
                    if await claim_preview(client, url, headers, saved):
                        background.add_task(
                            build_preview, url, storage, headers, saved, data
                        )
                except (HTTPException, httpx.HTTPError):
                    pass
            return saved
    except httpx.HTTPError:
        raise HTTPException(
            503,
            "Upload interrupted. Refresh Documents and remove any incomplete item before retrying.",
        )


@app.post("/api/library/{id}/preview")
async def request_library_preview(
    id: UUID, background: BackgroundTasks, user_id: str = Depends(require_user)
):
    url, headers = database_config()
    storage = url.removesuffix("/rest/v1") + "/storage/v1"
    filters = {"id": f"eq.{id}", "user_id": f"eq.{user_id}"}
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url + "/documents", headers=headers, params=filters)
            if not r.is_success:
                raise HTTPException(503, "Document library unavailable.")
            if not r.json():
                raise HTTPException(404, "Document not found.")
            row = r.json()[0]
            if row["status"] != "ready":
                raise HTTPException(409, "This document is not ready.")
            if row["extension"] == "pdf":
                raise HTTPException(422, "PDF files do not need a preview.")
            if not previews.available():
                return {"preview_status": "unavailable"}
            if await claim_preview(client, url, headers, row):
                background.add_task(build_preview, url, storage, headers, row, None)
                return {"preview_status": "pending"}
            return {"preview_status": row.get("preview_status") or "pending"}
    except httpx.HTTPError:
        raise HTTPException(503, "Document library unavailable.")


@app.post("/api/library/{id}/delete")
async def delete_library_document(id: UUID, user_id: str = Depends(require_user)):
    url, headers = database_config()
    filters = {"id": f"eq.{id}", "user_id": f"eq.{user_id}"}
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url + "/documents", headers=headers, params=filters)
            if not r.is_success:
                raise HTTPException(503, "Document library unavailable.")
            if not r.json():
                raise HTTPException(404, "Document not found.")
            row = r.json()[0]
            # Avoid deleting an in-flight upload. Incomplete items can be removed after two minutes.
            from datetime import datetime, timezone

            if (
                row["status"] == "pending"
                and (
                    datetime.now(timezone.utc)
                    - datetime.fromisoformat(row["created_at"].replace("Z", "+00:00"))
                ).total_seconds()
                < 120
            ):
                raise HTTPException(
                    409, "Upload may still be running. Try deletion after two minutes."
                )
            r = await client.patch(
                url + "/documents",
                headers=headers,
                params=filters,
                json={"status": "deleting"},
            )
            if not r.is_success:
                raise HTTPException(503, "Unable to mark document for deletion.")
            await remove_object(
                client,
                url.removesuffix("/rest/v1") + "/storage/v1",
                headers,
                row["object_path"],
                *([preview_path_for(row)] if row["extension"] != "pdf" else []),
            )
            r = await client.delete(url + "/documents", headers=headers, params=filters)
            if not r.is_success:
                raise HTTPException(
                    503, "File removed, but metadata cleanup failed. Retry deletion."
                )
            return {"deleted": True}
    except httpx.HTTPError:
        raise HTTPException(503, "Document deletion interrupted. Retry deletion.")
