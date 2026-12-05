import io, zipfile
from pypdf import PdfReader
from docx import Document
from pptx import Presentation

MAX_BYTES = 10 * 1024 * 1024
MAX_TEXT = 150_000
MAX_SECTIONS = 300


class ExtractionError(ValueError):
    pass


def check_zip(data, required):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        entries = z.infolist()
        if len(entries) > 3000 or sum(i.file_size for i in entries) > 60 * 1024 * 1024:
            raise ExtractionError("Document expands beyond the processing limit.")
        if required not in z.namelist():
            raise ExtractionError("File contents do not match its extension.")
        if any(i.flag_bits & 1 for i in entries):
            raise ExtractionError("Encrypted documents are not supported.")


def extract(data: bytes, extension: str):
    if not data or len(data) > MAX_BYTES:
        raise ExtractionError("Choose a nonempty file up to 10 MB.")
    sections = []

    def add(source, text):
        text = "\n".join(line.strip() for line in text.splitlines() if line.strip())
        if text and len(sections) >= MAX_SECTIONS:
            raise ExtractionError("Document exceeds 300 readable sections.")
        if text:
            sections.append({"source": source, "text": text})

    if extension == ".pdf":
        if b"%PDF-" not in data[:1024]:
            raise ExtractionError("Invalid PDF signature.")
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ExtractionError("Password-protected PDFs are not supported.")
        if len(reader.pages) > MAX_SECTIONS:
            raise ExtractionError("PDF exceeds 300 pages.")
        for n, page in enumerate(reader.pages, 1):
            add(f"Page {n}", page.extract_text() or "")
    elif extension == ".docx":
        check_zip(data, "word/document.xml")
        doc = Document(io.BytesIO(data))
        for n, block in enumerate(doc.iter_inner_content(), 1):
            if hasattr(block, "text"):
                add(f"Paragraph {n}", block.text)
            else:
                add(
                    f"Table block {n}",
                    "\n".join(
                        " | ".join(c.text for c in row.cells) for row in block.rows
                    ),
                )
    elif extension == ".pptx":
        check_zip(data, "ppt/presentation.xml")
        slides = Presentation(io.BytesIO(data)).slides
        if len(slides) > MAX_SECTIONS:
            raise ExtractionError("Presentation exceeds 300 slides.")

        def shape_text(shape):
            if getattr(shape, "has_text_frame", False):
                yield shape.text
            if getattr(shape, "has_table", False):
                for row in shape.table.rows:
                    yield " | ".join(c.text for c in row.cells)
            if hasattr(shape, "shapes"):
                for child in shape.shapes:
                    yield from shape_text(child)

        for n, slide in enumerate(slides, 1):
            add(f"Slide {n}", "\n".join(t for s in slide.shapes for t in shape_text(s)))
    else:
        raise ExtractionError("Supported formats: PDF, DOCX, PPTX.")
    if not sections:
        raise ExtractionError(
            "No readable text found. Scanned or image-only documents require OCR, which is not included yet."
        )
    count = sum(len(s["text"]) for s in sections)
    if count > MAX_TEXT:
        raise ExtractionError(
            "Extracted text exceeds 150,000 characters. Split the document into smaller files."
        )
    return {
        "sections": sections,
        "character_count": count,
        "word_count": sum(len(s["text"].split()) for s in sections),
    }
