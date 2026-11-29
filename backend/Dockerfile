FROM python:3.12-slim
# LibreOffice turns DOCX and PPTX uploads into PDF previews. Carlito and Caladea have the same
# letter widths as Calibri and Cambria, so text wraps the way it does in Office.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libreoffice-writer libreoffice-impress fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
RUN useradd -m knovara
USER knovara
CMD ["sh","-c","uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
