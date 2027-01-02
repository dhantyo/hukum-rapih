"""Read the Lampiran tables of stored files (plan step 6, rule S44, ``hukum_rapih.pdf.tables``):
fetches each file's PDF and writes the tables of its Lampiran pages, with the stored rows each
stands for, to data/sources/tables/<kind>/<year>/<file>.yaml.

    uv run python scripts/lampiran_tables.py FILE_ID...

2026-12-14: started with UU 23/2014; `lampiran-tables.yml` measured which other laws have
tables find_tables reads, and how well (docs/plan-one-akn-structure-2026-12.md, step 6).
"""

from __future__ import annotations

import os
import sys
import tempfile
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pymupdf

from hukum_rapih.pdf.extract import Page
from hukum_rapih.pdf.tables import PageTable, Tables, read_tables, stored_tables, write_tables
from hukum_rapih.pictures import lampiran_start
from hukum_rapih.records import load_record, save_record
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import StoredText, stored_pages

DATA = Path(__file__).resolve().parents[2] / "data"


def is_attachment(stored: StoredText) -> bool:
    """The file is joined after the law's own (decision 0023): all of it is Lampiran."""
    record = load_record(_record_of(stored))
    return any(stored.sha256 in (v.get("extra_pdf_sha256") or []) for v in record.get("versions") or [])


def lampiran_numbers(stored: StoredText, pages: list[Page]) -> list[int]:
    """The numbers of the file's Lampiran pages, from 1."""
    start = 1 if is_attachment(stored) else lampiran_start(pages) or len(pages) + 1
    return list(range(start, len(pages) + 1))


def _page_tables(pdf: Path, numbers: list[int], pages: dict[int, Page]) -> list[PageTable]:
    """The tables of the pages ``numbers``: a scanned page's from its picture."""
    found = []
    with pymupdf.open(pdf) as doc:
        for n in numbers:
            rows = list(pages[n].rows)
            if pages[n].ocr:
                from hukum_rapih.pdf.extract import indra_print, page_picture
                from hukum_rapih.pdf.paragraphs import page_print, table_print
                from hukum_rapih.pdf.placed_tables import place_tables
                from hukum_rapih.pdf.scan_tables import read_scan

                picture = page_picture(doc[n - 1])
                read = read_scan(picture, rows, n, indra_print)
                printed = page_print(doc[n - 1], n, pages[n])
                found += read + (place_tables(picture, *table_print(printed), n, read, indra_print) if printed else [])
            else:
                found += read_tables(doc[n - 1], rows)
    return found


def tables_of(meta: Path, pdf: Path) -> Tables:
    """The tables on the Lampiran pages of the stored file ``meta``, read from its ``pdf``, a
    process for each core."""
    stored, pages = stored_pages(meta)
    numbers = lampiran_numbers(stored, pages)
    cores = os.cpu_count() or 1
    chunks = [numbers[k::cores] for k in range(cores)]
    with ProcessPoolExecutor(cores) as pool:
        found = [t for part in pool.map(_page_tables, [pdf] * cores, chunks,
                                        [{n: pages[n - 1] for n in chunk} for chunk in chunks]) for t in part]
    return Tables(id=meta.stem, sha256=stored.sha256, tables=sorted(found, key=lambda t: (t.page, t.first)))


def flag(stored: StoredText, why: str) -> None:
    """Mark the file's law for the next reparse, which takes what was read into its text."""
    record = _record_of(stored)
    law = load_record(record)
    law["recheck"] = why
    save_record(record, law)


def _record_of(stored: StoredText) -> Path:
    law = "_".join(stored.id.split("_")[:3])
    return DATA / "peraturan" / stored.jenis / stored.tahun / law / f"{law}.yaml"


def read_all(file_ids: list[str], read_file: Callable[[str], None]) -> None:
    """Read each file; one that fails is reported, and fails the run once the others are read."""
    failed = 0
    for file_id in file_ids:
        try:
            read_file(file_id)
        except Exception as e:  # noqa: BLE001 - reported per file; the others go on
            failed += 1
            print(f"{file_id}: skipped, {type(e).__name__}: {str(e)[:200]}", flush=True)
    if failed:
        sys.exit(f"{failed} of {len(file_ids)} file(s) not read")


def read_file(file_id: str) -> None:
    """Read, keep and report the tables of one stored file; a file without any keeps none."""
    kind, _, year = file_id.split("_")[:3]
    meta = DATA / "sources" / "text" / kind / year / f"{file_id}.yaml"
    stored, _ = stored_pages(meta)
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "file.pdf"
        fetch(stored, pdf, DATA)
        tables = tables_of(meta, pdf)
    root = DATA / "sources" / "tables"
    kept = stored_tables(root, kind, year, file_id, stored.sha256)
    if tables.tables != kept:
        write_tables(root, kind, year, tables)
        flag(stored, "Lampiran tables read again (rule S44)")
    read = {t.page for t in tables.tables}
    print(f"{file_id}: {len(tables.tables)} table(s) on {len(read)} of {stored.pages} page(s)", flush=True)


if __name__ == "__main__":
    read_all(sys.argv[1:], read_file)
