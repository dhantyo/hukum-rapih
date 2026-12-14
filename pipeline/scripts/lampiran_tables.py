"""Read the Lampiran tables of stored files (plan step 6, rule S44, ``hukum_rapih.pdf.tables``):
fetches each file's PDF and writes the tables of its Lampiran pages, with the stored rows each
stands for, to data/sources/tables/<kind>/<year>/<file>.yaml.

    uv run python scripts/lampiran_tables.py FILE_ID...

2026-12-14: started with UU 23/2014; `lampiran-tables.yml` measured which other laws have
tables find_tables reads, and how well (docs/plan-one-akn-structure-2026-12.md, step 6).
"""

from __future__ import annotations

import sys
import tempfile
from pathlib import Path

import pymupdf

from hukum_rapih.pdf.tables import Tables, read_tables, write_tables
from hukum_rapih.pictures import lampiran_start
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages

DATA = Path(__file__).resolve().parents[2] / "data"


def tables_of(meta: Path, pdf: Path) -> Tables:
    """The tables on the Lampiran pages of the stored file ``meta``, read from its ``pdf``."""
    stored, pages = stored_pages(meta)
    start = lampiran_start(pages) or len(pages) + 1
    with pymupdf.open(pdf) as doc:
        found = [t for n in range(start, min(len(doc), len(pages)) + 1) if not pages[n - 1].ocr
                 for t in read_tables(doc[n - 1], list(pages[n - 1].rows))]
    return Tables(id=meta.stem, sha256=stored.sha256, tables=found)


def main(file_ids: list[str]) -> None:
    for file_id in file_ids:
        kind, _, year = file_id.split("_")[:3]
        meta = DATA / "sources" / "text" / kind / year / f"{file_id}.yaml"
        stored, _ = stored_pages(meta)
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "file.pdf"
            fetch(stored, pdf, DATA)
            tables = tables_of(meta, pdf)
        write_tables(DATA / "sources" / "tables", kind, year, tables)
        print(f"{file_id}: {len(tables.tables)} page table(s)")


if __name__ == "__main__":
    main(sys.argv[1:])
