"""Mark the paragraphs and margin notes of the Lampiran pages of stored files (rule S56,
``hukum_rapih.pdf.paragraphs``): fetches each file's PDF and writes which stored rows belong
together to data/sources/paragraphs/<kind>/<year>/<file>.yaml.

    uv run --extra ocr --extra layout python scripts/lampiran_paragraphs.py FILE_ID...
"""

from __future__ import annotations

import functools
import os
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pymupdf
from lampiran_tables import DATA, flag, lampiran_numbers, read_all

from hukum_rapih.pdf.extract import (
    OCR_DPI,
    Page,
    indra_print,
    is_furniture,
    page_picture,
    page_words,
    printed_lines,
)
from hukum_rapih.pdf.paragraphs import (
    PagePrint,
    Paragraphs,
    notes_cut,
    on_stored_rows,
    paragraphs_of,
    regions,
    stored_paragraphs,
    write_paragraphs,
)
from hukum_rapih.pdf.slant import slope_of
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages


def _prints(pdf: Path, numbers: list[int], pages: dict[int, Page]) -> list[PagePrint]:
    """The print of the pages ``numbers`` on their stored rows. A page a model read by eye (decision
    0034) has other rows than its print, and a sheet of two pages is left as it is."""
    prints = []
    with pymupdf.open(pdf) as doc:
        for n in numbers:
            page, stored = doc[n - 1], pages[n]
            words = page_words(page, stored.ocr)
            slope = slope_of(words, page.rect.width) if stored.ocr else 0.0
            lines = on_stored_rows(printed_lines(words, slope), stored.rows)
            if stored.second or not any(lines):
                continue
            furniture = stored.cut | {at for at, row in enumerate(stored.rows) if is_furniture(row)}
            marked = regions(page)
            if stored.ocr:
                lines = notes_cut(lines, marked, functools.partial(_read_box, page))
            prints.append(PagePrint(n, lines, frozenset(furniture), marked))
    return prints


def _read_box(page: pymupdf.Page, box: tuple[float, float, float, float]) -> str:
    """What the OCR reads in a part of the page."""
    scale = OCR_DPI / 72
    left, top, right, bottom = (round(v * scale) for v in box)
    part = np.pad(page_picture(page)[max(top - 4, 0):bottom + 4, left:right], 20, constant_values=255)
    return " ".join(text for _, text in indra_print(part))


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
