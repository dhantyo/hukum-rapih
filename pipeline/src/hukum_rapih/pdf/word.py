"""Word files BPK lists as a regulation's text (the 1959 Perpres, PP 3/1945): LibreOffice makes
a PDF of one, which is then read like any other."""

from __future__ import annotations

import subprocess
import zipfile
from pathlib import Path

OLE = bytes.fromhex("d0cf11e0a1b11ae1")            # the container of .doc, but also of .xls
RTF = b"{\\rtf"                                     # BPK's Perda hold some
WORD_STREAM = "WordDocument".encode("utf-16-le")   # the stream only a .doc has
CONVERT_SECONDS = 120


def is_word(path: Path) -> bool:
    """By its bytes: the store keeps every download under the name ``<id>.pdf``."""
    content = path.read_bytes()
    if content.startswith(RTF):
        return True
    if content.startswith(OLE):
        return WORD_STREAM in content
    if not zipfile.is_zipfile(path):
        return False
    with zipfile.ZipFile(path) as z:
        return "word/document.xml" in z.namelist()


def to_pdf(word: Path, folder: Path) -> Path:
    """The PDF LibreOffice makes of ``word``, in ``folder``; ``RuntimeError`` when it makes none."""
    source = folder / "word.doc"        # LibreOffice looks at the bytes, but refuses to read a ".pdf" as Word
    source.write_bytes(word.read_bytes())
    done = subprocess.run(["soffice", "--headless", f"-env:UserInstallation=file://{folder}/profile",
                           "--convert-to", "pdf", "--outdir", str(folder), str(source)],
                          capture_output=True, text=True, timeout=CONVERT_SECONDS, check=False)
    pdf = folder / "word.pdf"
    if not pdf.exists():
        raise RuntimeError(f"LibreOffice made no PDF: {(done.stderr or done.stdout).strip()[-120:]}")
    return pdf
