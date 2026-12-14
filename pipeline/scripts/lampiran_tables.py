"""How many Lampiran tables of the UU and Perppu PyMuPDF's ``find_tables`` reads (plan step 6,
ARCHITECTURE "Tables in a Lampiran"): for each stored file of a law with a Lampiran, counts the
Lampiran pages read with OCR (no text layer, so no tables found) and the tables found on the
others, and writes the first table of each file as Markdown for a look. Read-only.

    uv run python scripts/lampiran_tables.py OUT_DIR

writes OUT_DIR/tables.tsv (law, file, Lampiran pages, OCR'd pages, pages with a table, tables,
rows, cells) and OUT_DIR/samples/<file>.md, and prints a summary.
"""

from __future__ import annotations

import sys
import tempfile
from pathlib import Path

import pymupdf
from lampiran_pictures import DATA, files_of, laws_with_lampiran

from hukum_rapih.pictures import lampiran_start
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages

SAMPLE_ROWS = 25


def measure(meta: Path, samples: Path) -> list[int] | None:
    """[Lampiran pages, OCR'd ones, pages with a table, tables, rows, cells] of one stored file."""
    stored, pages = stored_pages(meta)
    start = lampiran_start(pages)
    if start is None:
        return None
    lampiran = range(start, len(pages) + 1)
    scanned = [n for n in lampiran if pages[n - 1].ocr]
    counts = [len(lampiran), len(scanned), 0, 0, 0, 0]
    if len(scanned) == len(lampiran):
        return counts
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "file.pdf"
        try:
            fetch(stored, pdf, DATA)
        except ValueError as e:
            print(f"{meta.stem}: {e}", file=sys.stderr)
            return None
        with pymupdf.open(pdf) as doc:
            for n in (n for n in lampiran if not pages[n - 1].ocr and n <= len(doc)):
                tables = doc[n - 1].find_tables().tables
                counts[2] += bool(tables)
                counts[3] += len(tables)
                counts[4] += sum(t.row_count for t in tables)
                counts[5] += sum(t.row_count * t.col_count for t in tables)
                sample = samples / f"{meta.stem}.md"
                if tables and not sample.exists():
                    rows = tables[0].extract()[:SAMPLE_ROWS]
                    sample.write_text(f"# {meta.stem} page {n}\n\n" + "\n".join(
                        "| " + " | ".join((c or "").replace("\n", " ") for c in row) + " |" for row in rows) + "\n")
    return counts


def main(out: Path) -> None:
    samples = out / "samples"
    samples.mkdir(parents=True, exist_ok=True)
    lines, total = [], [0] * 6
    for law in laws_with_lampiran():
        for meta in files_of(law.name):
            counts = measure(meta, samples)
            if counts:
                lines.append("\t".join([law.name, meta.stem, *map(str, counts)]))
                total = [a + b for a, b in zip(total, counts, strict=True)]
    (out / "tables.tsv").write_text("law\tfile\tpages\tocr\twith_table\ttables\trows\tcells\n" + "\n".join(lines) + "\n")
    with_tables = len({line.split("\t")[0] for line in lines if line.split("\t")[5] != "0"})
    print(f"Lampiran pages {total[0]}, read with OCR {total[1]}; pages with a table {total[2]}: "
          f"{total[3]} tables, {total[4]} rows, {total[5]} cells, in {with_tables} laws")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
