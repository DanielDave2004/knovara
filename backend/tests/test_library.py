import io, unittest
from uuid import uuid4
from docx import Document
from fastapi.testclient import TestClient
from app.main import app
from app.library import prepare_document
from app.extract import ExtractionError


class LibraryTests(unittest.TestCase):
    def test_document_path_and_validation(self):
        stream = io.BytesIO()
        doc = Document()
        doc.add_paragraph("Study notes")
        doc.save(stream)
        user = str(uuid4())
        row = prepare_document(user, "../notes.DOCX", stream.getvalue())
        self.assertEqual(row["filename"], "notes.DOCX")
        self.assertEqual(row["extension"], "docx")
        self.assertEqual(row["object_path"], f"{user}/{row['id']}.docx")
        self.assertEqual(row["status"], "pending")

    def test_reject_ppt(self):
        with self.assertRaises(ExtractionError):
            prepare_document(str(uuid4()), "test.ppt", b"not supported")

    def test_invalid_pdf(self):
        with self.assertRaises(ExtractionError):
            prepare_document(str(uuid4()), "test.pdf", b"not a pdf")

    def test_upload_auth(self):
        r = TestClient(app).post(
            "/api/library/upload", files={"file": ("test.pdf", b"test")}
        )
        self.assertEqual(r.status_code, 401)

    def test_delete_auth(self):
        r = TestClient(app).post(f"/api/library/{uuid4()}/delete")
        self.assertEqual(r.status_code, 401)

    def test_upload_size_cap(self):
        r = TestClient(app).post(
            "/api/library/upload", content=b"x" * (11 * 1024 * 1024 + 1)
        )
        self.assertEqual(r.status_code, 413)
