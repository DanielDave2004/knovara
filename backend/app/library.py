import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4
import httpx
from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool
from .extract import MAX_BYTES, extract, ExtractionError
from .preview import convert_to_pdf, PreviewError

logger = logging.getLogger("knovara.preview")
PENDING_RETRY_SECONDS = 180  # a preview stuck in "pending" (for example after a restart) can be started again
FAILED_RETRY_SECONDS = 600  # do not retry a failing file on every page view

BUCKET = "knovara-documents"
MIME = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}


def prepare_document(user_id, filename, data):
    filename = Path((filename or "").replace("\\", "/")).name[:255]
    ext = Path(filename).suffix.lower().lstrip(".")
    if ext not in MIME or not data or len(data) > MAX_BYTES:
        raise ExtractionError("Choose a PDF, DOCX or PPTX file up to 10 MB.")
    extract(data, "." + ext)
    ident = str(uuid4())
    return {
        "id": ident,
        "user_id": user_id,
        "filename": filename,
        "extension": ext,
        "size_bytes": len(data),
        "object_path": f"{user_id}/{ident}.{ext}",
        "status": "pending",
    }


async def remove_object(client, storage, headers, path, *more):
    r = await client.request(
        "DELETE",
        f"{storage}/object/{BUCKET}",
        headers=headers,
        json={"prefixes": [path, *more]},
    )
    if not r.is_success:
        raise HTTPException(503, "Unable to remove the stored file. Retry deletion.")


async def save_document(client, rest, storage, headers, row, data):
    filters = {"id": f"eq.{row['id']}", "user_id": f"eq.{row['user_id']}"}
    reserved = await client.post(rest + "/documents", headers=headers, json=row)
    if not reserved.is_success:
        if reserved.status_code == 400 and "P0001" in reserved.text:
            raise HTTPException(
                409, "Library limit reached. Delete a document and try again."
            )
        raise HTTPException(503, "Document library unavailable. Apply migration 005.")
    uploaded = await client.post(
        f"{storage}/object/{BUCKET}/{row['object_path']}",
        headers={
            **headers,
            "Content-Type": MIME[row["extension"]],
            "x-upsert": "false",
        },
        content=data,
    )
    if not uploaded.is_success:
        # Leave reservation visible for explicit cleanup, including ambiguous network failures.
        raise HTTPException(
            503,
            "Storage upload failed. Remove the incomplete item in Documents and retry.",
        )
    ready = await client.patch(
        rest + "/documents",
        headers={**headers, "Prefer": "return=representation"},
        params=filters,
        json={"status": "ready"},
    )
    if not ready.is_success or not ready.json():
        raise HTTPException(
            503, "Upload could not be finalized. Remove the incomplete item and retry."
        )
    return ready.json()[0]


def preview_path_for(row):
    return f"{row['user_id']}/{row['id']}.preview.pdf"


def _stamp(seconds_ago=0):
    return (datetime.now(timezone.utc) - timedelta(seconds=seconds_ago)).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )


async def claim_preview(client, rest, headers, row):
    """Mark a preview as pending in one step. True means this request should build it, False means someone else is or it was tried recently."""
    retry = f"preview_status.is.null,and(preview_status.eq.failed,preview_updated_at.lt.{_stamp(FAILED_RETRY_SECONDS)}),and(preview_status.eq.pending,preview_updated_at.lt.{_stamp(PENDING_RETRY_SECONDS)})"
    params = {
        "id": f"eq.{row['id']}",
        "user_id": f"eq.{row['user_id']}",
        "status": "eq.ready",
        "or": f"({retry})",
    }
    r = await client.patch(
        rest + "/documents",
        headers={**headers, "Prefer": "return=representation"},
        params=params,
        json={"preview_status": "pending", "preview_updated_at": _stamp()},
    )
    if not r.is_success:
        raise HTTPException(503, "Previews are unavailable. Apply migration 006.")
    return bool(r.json())


async def build_preview(rest, storage, headers, row, data=None, transport=None):
    """Background job: convert the original to PDF, store it next to the original, and record the result. Never raises."""
    path = preview_path_for(row)
    filters = {"id": f"eq.{row['id']}", "user_id": f"eq.{row['user_id']}"}

    async def mark_failed(client):
        try:
            await client.patch(
                rest + "/documents",
                headers=headers,
                params={**filters, "status": "eq.ready"},
                json={"preview_status": "failed", "preview_updated_at": _stamp()},
            )
        except Exception:
            logger.exception("Could not record the failed preview")

    try:
        async with httpx.AsyncClient(timeout=60, transport=transport) as client:
            try:
                if data is None:
                    r = await client.get(
                        f"{storage}/object/{BUCKET}/{row['object_path']}",
                        headers=headers,
                    )
                    if not r.is_success:
                        return await mark_failed(client)
                    data = r.content
                try:
                    pdf = await run_in_threadpool(
                        convert_to_pdf, data, row["extension"]
                    )
                except PreviewError as e:
                    logger.warning("Preview for %s failed: %s", row["id"], e)
                    return await mark_failed(client)
                alive = await client.get(
                    rest + "/documents",
                    headers=headers,
                    params={**filters, "status": "eq.ready", "select": "id"},
                )
                if not alive.is_success or not alive.json():
                    return  # deleted while converting
                up = await client.post(
                    f"{storage}/object/{BUCKET}/{path}",
                    headers={
                        **headers,
                        "Content-Type": "application/pdf",
                        "x-upsert": "true",
                    },
                    content=pdf,
                )
                if not up.is_success:
                    return await mark_failed(client)
                done = await client.patch(
                    rest + "/documents",
                    headers={**headers, "Prefer": "return=representation"},
                    params={**filters, "status": "eq.ready"},
                    json={
                        "preview_path": path,
                        "preview_status": "ready",
                        "preview_updated_at": _stamp(),
                    },
                )
                if not done.is_success or not done.json():
                    try:
                        await remove_object(
                            client, storage, headers, path
                        )  # deleted meanwhile, do not leave an orphan
                    except HTTPException:
                        pass
            except Exception:
                logger.exception("Preview generation failed for %s", row["id"])
                await mark_failed(client)
    except Exception:
        logger.exception("Preview generation failed for %s", row["id"])
