"""Convert DOCX and PPTX uploads to PDF with LibreOffice so the reader can show them exactly like a PDF."""

import logging, os, shutil, signal, subprocess, tempfile, threading
from io import BytesIO
from pathlib import Path
from pypdf import PdfReader

logger = logging.getLogger("knovara.preview")
MAX_PREVIEW_BYTES = 10 * 1024 * 1024  # same as the storage bucket limit
MAX_PREVIEW_PAGES = 500
# LibreOffice parses untrusted files, so it only gets these variables. API keys never reach it.
SAFE_ENV = {
    "PATH",
    "LANG",
    "LC_ALL",
    "LC_CTYPE",
    "SYSTEMROOT",
    "SYSTEMDRIVE",
    "WINDIR",
    "TEMP",
    "TMP",
    "TMPDIR",
    "FONTCONFIG_PATH",
    "FONTCONFIG_FILE",
}
_lock = threading.Lock()  # one conversion at a time keeps memory use predictable


class PreviewError(Exception):
    pass


def soffice_path():
    explicit = os.getenv("SOFFICE_PATH", "").strip()
    if explicit:
        return shutil.which(explicit)
    return shutil.which("soffice") or shutil.which("libreoffice")


def timeout_seconds():
    try:
        return max(10, min(300, int(os.getenv("PREVIEW_TIMEOUT_SECONDS", "90"))))
    except ValueError:
        return 90


def available():
    if os.getenv("PREVIEW_ENABLED", "1").strip().lower() in ("0", "false", "no", "off"):
        return False
    return soffice_path() is not None


def safe_env(home):
    env = {k: v for k, v in os.environ.items() if k.upper() in SAFE_ENV}
    env["HOME"] = home
    env.setdefault("LANG", "C.UTF-8")
    return env


def _kill(proc):
    try:
        if os.name == "posix":
            os.killpg(
                proc.pid, signal.SIGKILL
            )  # soffice starts helper processes, kill the whole group
        else:
            proc.kill()
    except (ProcessLookupError, PermissionError, OSError):
        pass
    try:
        proc.wait(timeout=5)
    except Exception:
        pass


def _limit_output(proc):
    try:
        import resource

        cap = 150 * 1024 * 1024
        resource.prlimit(proc.pid, resource.RLIMIT_FSIZE, (cap, cap))
    except Exception:
        pass  # not available on this platform, the timeout still applies


def convert_to_pdf(data: bytes, extension: str) -> bytes:
    if extension not in ("docx", "pptx"):
        raise PreviewError("Only DOCX and PPTX files need a preview.")
    exe = soffice_path()
    if not exe or not available():
        raise PreviewError("Preview conversion is not available on this server.")
    with _lock, tempfile.TemporaryDirectory(prefix="knovara-preview-") as tmp:
        work = Path(tmp)
        source = work / f"document.{extension}"
        source.write_bytes(data)
        outdir = work / "out"
        outdir.mkdir()
        cmd = [
            exe,
            f"-env:UserInstallation={(work / 'profile').as_uri()}",
            "--headless",
            "--invisible",
            "--norestore",
            "--nolockcheck",
            "--nodefault",
            "--nologo",
            "--nofirststartwizard",
            "--convert-to",
            "pdf",
            "--outdir",
            str(outdir),
            str(source),
        ]
        options = dict(
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=safe_env(tmp),
            cwd=tmp,
        )
        if os.name == "posix":
            options["start_new_session"] = True
        try:
            proc = subprocess.Popen(cmd, **options)
        except OSError as e:
            raise PreviewError("Could not start LibreOffice.") from e
        _limit_output(proc)
        try:
            proc.communicate(timeout=timeout_seconds())
        except subprocess.TimeoutExpired:
            _kill(proc)
            raise PreviewError("The conversion took too long.")
        except BaseException:
            _kill(proc)
            raise
        result = outdir / "document.pdf"
        if proc.returncode != 0 or not result.is_file():
            raise PreviewError("LibreOffice could not convert this file.")
        pdf = result.read_bytes()
    if len(pdf) > MAX_PREVIEW_BYTES:
        raise PreviewError("The preview is larger than the 10 MB storage limit.")
    try:
        pages = len(PdfReader(BytesIO(pdf)).pages)
    except Exception as e:
        raise PreviewError("LibreOffice produced an unreadable PDF.") from e
    if not 1 <= pages <= MAX_PREVIEW_PAGES:
        raise PreviewError("The preview has no pages or too many pages.")
    return pdf
