import io, unittest
from docx import Document
from pptx import Presentation
from pypdf import PdfWriter
from app.extract import extract, ExtractionError
from fastapi.testclient import TestClient
from app.main import app, require_user


class Tests(unittest.TestCase):
    def test_docx(self):
        d = Document()
        d.add_paragraph("Database fundamentals")
        b = io.BytesIO()
        d.save(b)
        self.assertEqual(extract(b.getvalue(), ".docx")["word_count"], 2)
        app.dependency_overrides[require_user] = lambda: "test-user"
        try:
            r = TestClient(app).post(
                "/api/documents/extract", files={"file": ("notes.docx", b.getvalue())}
            )
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.json()["word_count"], 2)
        finally:
            app.dependency_overrides.clear()

    def test_pptx(self):
        p = Presentation()
        slide = p.slides.add_slide(p.slide_layouts[0])
        slide.shapes.title.text = "Learning material"
        b = io.BytesIO()
        p.save(b)
        self.assertEqual(
            extract(b.getvalue(), ".pptx")["sections"][0]["source"], "Slide 1"
        )

    def test_pdf_empty(self):
        p = PdfWriter()
        p.add_blank_page(width=100, height=100)
        b = io.BytesIO()
        p.write(b)
        with self.assertRaises(ExtractionError):
            extract(b.getvalue(), ".pdf")

    def test_auth(self):
        c = TestClient(app)
        self.assertEqual(c.get("/health").status_code, 200)
        self.assertEqual(
            c.post(
                "/api/documents/extract", files={"file": ("x.pdf", b"x")}
            ).status_code,
            401,
        )

    def test_legacy_ppt_rejected(self):
        with self.assertRaisesRegex(ExtractionError, "Supported formats"):
            extract(bytes.fromhex("D0CF11E0A1B11AE1"), ".ppt")

    def test_invalid(self):
        with self.assertRaises(ExtractionError):
            extract(b"invalid", ".pdf")


if __name__ == "__main__":
    unittest.main()
