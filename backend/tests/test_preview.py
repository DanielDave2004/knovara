import io, json, os, subprocess, unittest
from unittest.mock import patch
import httpx
from docx import Document
from pptx import Presentation
from pypdf import PdfReader
from fastapi.testclient import TestClient
from app import preview
from app.library import build_preview, claim_preview
from app.main import app

ID = "11111111-1111-1111-1111-111111111111"
USER = "22222222-2222-2222-2222-222222222222"
ROW = {
    "id": ID,
    "user_id": USER,
    "extension": "docx",
    "object_path": f"{USER}/{ID}.docx",
    "status": "ready",
}
REST, STORAGE = "https://x.supabase.co/rest/v1", "https://x.supabase.co/storage/v1"
HEADERS = {"apikey": "k", "Authorization": "Bearer k"}


def docx_bytes(text):
    stream = io.BytesIO()
    doc = Document()
    doc.add_paragraph(text)
    doc.save(stream)
    return stream.getvalue()


def pptx_bytes(text):
    stream = io.BytesIO()
    deck = Presentation()
    slide = deck.slides.add_slide(deck.slide_layouts[5])
    slide.shapes.title.text = text
    deck.save(stream)
    return stream.getvalue()


@unittest.skipUnless(preview.available(), "LibreOffice is not installed")
class ConversionTests(unittest.TestCase):
    def test_docx_to_pdf(self):
        pdf = preview.convert_to_pdf(docx_bytes("Photosynthesis marker QWERTY"), "docx")
        self.assertTrue(pdf.startswith(b"%PDF"))
        self.assertIn("QWERTY", PdfReader(io.BytesIO(pdf)).pages[0].extract_text())

    def test_pptx_to_pdf_one_page_per_slide(self):
        pdf = preview.convert_to_pdf(pptx_bytes("Slide marker ASDFGH"), "pptx")
        reader = PdfReader(io.BytesIO(pdf))
        self.assertEqual(len(reader.pages), 1)
        self.assertIn("ASDFGH", reader.pages[0].extract_text())

    def test_corrupt_file_is_rejected(self):
        with self.assertRaises(preview.PreviewError):
            preview.convert_to_pdf(b"PK\x03\x04 not really a document", "docx")

    def test_timeout_kills_libreoffice(self):
        with patch(
            "app.preview.timeout_seconds", return_value=0.05
        ):  # LibreOffice starts faster than a whole second here
            with self.assertRaises(preview.PreviewError) as caught:
                preview.convert_to_pdf(docx_bytes("slow"), "docx")
        self.assertIn("too long", str(caught.exception))
        if os.name == "posix":
            left = subprocess.run(
                ["pgrep", "-f", "knovara-preview-"], capture_output=True, text=True
            ).stdout.strip()
            self.assertEqual(left, "")


class SafetyTests(unittest.TestCase):
    def test_secrets_are_not_passed_to_libreoffice(self):
        with patch.dict(
            os.environ,
            {
                "SUPABASE_SERVICE_ROLE_KEY": "secret",
                "GEMINI_API_KEY": "secret",
                "PATH": "/usr/bin",
            },
        ):
            env = preview.safe_env("/tmp/home")
        self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY", env)
        self.assertNotIn("GEMINI_API_KEY", env)
        self.assertEqual(env["HOME"], "/tmp/home")
        self.assertEqual(env["PATH"], "/usr/bin")

    def test_only_office_files(self):
        with self.assertRaises(preview.PreviewError):
            preview.convert_to_pdf(b"%PDF", "pdf")

    def test_kill_switch(self):
        with patch.dict(os.environ, {"PREVIEW_ENABLED": "0"}):
            self.assertFalse(preview.available())

    def test_preview_route_needs_sign_in(self):
        self.assertEqual(
            TestClient(app).post(f"/api/library/{ID}/preview").status_code, 401
        )


class FakeSupabase:
    def __init__(self, alive=True, upload_ok=True, final_patch_rows=True):
        self.alive, self.upload_ok, self.final_patch_rows, self.calls = (
            alive,
            upload_ok,
            final_patch_rows,
            [],
        )

    def __call__(self, request):
        body = (
            json.loads(request.content)
            if request.headers.get("content-type", "").startswith("application/json")
            and request.content
            else None
        )
        self.calls.append((request.method, request.url.path, body))
        path = request.url.path
        if request.method == "GET" and path.startswith("/storage/v1/object/"):
            return httpx.Response(200, content=docx_bytes("original"))
        if request.method == "GET" and path == "/rest/v1/documents":
            return httpx.Response(200, json=[{"id": ID}] if self.alive else [])
        if request.method == "POST" and path.startswith("/storage/v1/object/"):
            return httpx.Response(200 if self.upload_ok else 500, json={})
        if request.method == "PATCH":
            return httpx.Response(
                200, json=[{"id": ID}] if self.final_patch_rows else []
            )
        if request.method == "DELETE":
            return httpx.Response(200, json=[])
        return httpx.Response(404)

    def patches(self):
        return [b for m, p, b in self.calls if m == "PATCH"]

    def uploads(self):
        return [p for m, p, b in self.calls if m == "POST"]

    def deletes(self):
        return [b for m, p, b in self.calls if m == "DELETE"]


class BackgroundJobTests(unittest.IsolatedAsyncioTestCase):
    async def run_job(self, fake, convert):
        with patch("app.library.convert_to_pdf", side_effect=convert):
            await build_preview(
                REST, STORAGE, HEADERS, ROW, None, transport=httpx.MockTransport(fake)
            )

    async def test_success_stores_pdf_and_marks_ready(self):
        fake = FakeSupabase()
        await self.run_job(fake, lambda d, e: b"%PDF-1.4 test")
        self.assertEqual(
            fake.uploads(),
            [f"/storage/v1/object/knovara-documents/{USER}/{ID}.preview.pdf"],
        )
        self.assertEqual(fake.patches()[-1]["preview_status"], "ready")
        self.assertEqual(fake.patches()[-1]["preview_path"], f"{USER}/{ID}.preview.pdf")

    async def test_conversion_failure_marks_failed(self):
        fake = FakeSupabase()

        def boom(d, e):
            raise preview.PreviewError("nope")

        await self.run_job(fake, boom)
        self.assertEqual(fake.uploads(), [])
        self.assertEqual(fake.patches()[-1]["preview_status"], "failed")

    async def test_unexpected_error_marks_failed_and_does_not_raise(self):
        fake = FakeSupabase()

        def boom(d, e):
            raise RuntimeError("unexpected")

        with self.assertLogs("knovara.preview", level="ERROR"):
            await self.run_job(fake, boom)
        self.assertEqual(fake.patches()[-1]["preview_status"], "failed")

    async def test_upload_failure_marks_failed(self):
        fake = FakeSupabase(upload_ok=False)
        await self.run_job(fake, lambda d, e: b"%PDF-1.4 test")
        self.assertEqual(fake.patches()[-1]["preview_status"], "failed")

    async def test_deleted_while_converting_uploads_nothing(self):
        fake = FakeSupabase(alive=False)
        await self.run_job(fake, lambda d, e: b"%PDF-1.4 test")
        self.assertEqual(fake.uploads(), [])
        self.assertEqual(fake.patches(), [])

    async def test_deleted_after_upload_removes_the_preview_file(self):
        fake = FakeSupabase(final_patch_rows=False)
        await self.run_job(fake, lambda d, e: b"%PDF-1.4 test")
        self.assertEqual(fake.deletes(), [{"prefixes": [f"{USER}/{ID}.preview.pdf"]}])


class ClaimTests(unittest.IsolatedAsyncioTestCase):
    async def claim(self, rows):
        seen = {}

        def handler(request):
            seen["params"] = dict(request.url.params)
            seen["body"] = json.loads(request.content)
            return httpx.Response(200, json=rows)

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await claim_preview(client, REST, HEADERS, ROW), seen

    async def test_claim_wins_when_a_row_is_updated(self):
        won, seen = await self.claim([{"id": ID}])
        self.assertTrue(won)
        self.assertEqual(seen["body"]["preview_status"], "pending")
        self.assertIn("preview_status.is.null", seen["params"]["or"])
        self.assertEqual(seen["params"]["status"], "eq.ready")

    async def test_claim_loses_when_nothing_matches(self):
        won, _ = await self.claim([])
        self.assertFalse(won)


if __name__ == "__main__":
    unittest.main()
