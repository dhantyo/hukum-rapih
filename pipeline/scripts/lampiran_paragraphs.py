"""Mark the paragraphs and margin notes of the Lampiran pages of stored files (rule S56,
``hukum_rapih.pdf.paragraphs``): fetches each file's PDF and writes which stored rows belong
together to data/sources/paragraphs/<kind>/<year>/<file>.yaml.

    uv run --extra ocr --extra layout python scripts/lampiran_paragraphs.py FILE_ID...
"""

from __future__ import annotations

import os
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pymupdf
from lampiran_tables import DATA, flag, lampiran_numbers, read_all

from hukum_rapih.pdf.extract import Page
from hukum_rapih.pdf.paragraphs import (
    PagePrint,
    Paragraphs,
    page_print,
    paragraphs_of,
    stored_paragraphs,
    write_paragraphs,
)
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages


def _prints(pdf: Path, numbers: list[int], pages: dict[int, Page]) -> list[PagePrint]:
    with pymupdf.open(pdf) as doc:
        return [found for n in numbers if (found := page_print(doc[n - 1], n, pages[n]))]


def read_file(file_id: str) -> None:
    """Read, keep and report the paragraphs of one stored file."""
    kind, _, year = file_id.split("_")[:3]
    meta = DATA / "sources" / "text" / kind / year / f"{file_id}.yaml"
    stored, pages = stored_pages(meta)
    numbers = lampiran_numbers(stored, pages)
    cores = os.cpu_count() or 1
    chunks = [numbers[k::cores] for k in range(cores)]
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "file.pdf"
        fetch(stored, pdf, DATA)
        with ProcessPoolExecutor(cores) as pool:
            prints = [p for part in pool.map(_prints, [pdf] * cores, chunks,
                                             [{n: pages[n - 1] for n in chunk} for chunk in chunks]) for p in part]
    found = paragraphs_of(sorted(prints))
    root = DATA / "sources" / "paragraphs"
    if found != stored_paragraphs(root, kind, year, file_id, stored.sha256):
        write_paragraphs(root, kind, year, Paragraphs(id=file_id, sha256=stored.sha256, pages=found))
        flag(stored, "Lampiran paragraphs read again (rule S56)")
    print(f"{file_id}: {sum(len(p.paragraphs) for p in found)} paragraph(s) over several lines, "
          f"{sum(len(p.notes) for p in found)} margin note(s), {len(prints)} of {len(numbers)} page(s) read", flush=True)


if __name__ == "__main__":
    read_all(sys.argv[1:], read_file)
