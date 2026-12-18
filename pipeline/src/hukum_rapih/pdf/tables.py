"""Tables in a Lampiran (plan step 6, rule S44): read from a page of the PDF with PyMuPDF's
``find_tables``, kept in ``data/sources/tables/<kind>/<year>/<file>.yaml`` beside the text store
(decision 0033), and put back into the stored page as one line that the parser reads as a table.

A page table keeps the stored rows it stands for (``first`` to ``last``), its header rows and its
cells, each cell's paragraphs separated by a line break. The tables of consecutive pages are one
table: ``join`` drops the header a page repeats and joins a row that runs on from the page before.
"""

from __future__ import annotations

import json
import re
from dataclasses import replace
from pathlib import Path

import pymupdf
import yaml
from pydantic import BaseModel

from ..yamlio import load_yaml
from .extract import Page

# 2026-12-14: UU 23/2014 rules each column twice; snapped together they are its 5 columns, not 15
SNAP = 6
LINE_GAP = 3            # words whose baselines are this close (in points) stand on one line
MARK = "␞TABLE "   # opens the line a table stands on; never printed in a law
LIST_START = re.compile(r"^(?:[a-z]\.|\d+\.|\d+\)|[a-z]\))\s")
PAGE_NUMBER = re.compile(r"-\s*\d{1,4}\s*-")     # "- 3 -" printed inside a table's frame
Word = tuple[float, float, float, float, str]


class PageTable(BaseModel):
    """A table on one page: it stands for the page's stored rows ``first`` to ``last`` (from 0),
    its first ``header`` rows are headings, and each cell is its text, paragraphs on lines."""

    page: int
    first: int
    last: int
    header: int
    rows: list[list[str]]


class Tables(BaseModel):
    """The Lampiran tables of one stored file, and the sha256 of the PDF they were read from."""

    id: str
    sha256: str
    tables: list[PageTable]


def _lines(words: list[Word]) -> list[list[str]]:
    """``words`` in lines, top to bottom, each left to right."""
    lines: list[list[Word]] = []
    for word in sorted(words, key=lambda w: (w[3], w[0])):
        if lines and abs(word[3] - lines[-1][0][3]) <= LINE_GAP:
            lines[-1].append(word)
        else:
            lines.append([word])
    return [[w[4] for w in sorted(line, key=lambda w: w[0])] for line in lines]


def _inside(words: list[Word], rect: pymupdf.Rect) -> list[Word]:
    return [w for w in words if rect.contains(pymupdf.Point((w[0] + w[2]) / 2, (w[1] + w[3]) / 2))]


def cell_text(lines: list[str]) -> str:
    """A cell's printed lines as its text: a line opening a list item ("a.", "1)") starts a new
    paragraph, a word broken at the line's end with a hyphen is kept whole."""
    paragraphs: list[str] = []
    for line in lines:
        if not paragraphs or LIST_START.match(line):
            paragraphs.append(line)
        else:
            paragraphs[-1] += line if paragraphs[-1].endswith("-") else f" {line}"
    return "\n".join(paragraphs)


def _header(rows: list[list[str]]) -> int:
    """The header rows: those down to the row numbering the columns ("1 2 3 4 5"), else none."""
    numbers = [str(k) for k in range(1, len(rows[0]) + 1)] if rows else []
    return next((k + 1 for k, row in enumerate(rows) if row == numbers), 0)


def _one_heading_row(rows: list[list[str]], header: int) -> list[list[str]]:
    """The heading lines above the column numbers as one row: a heading printed over two lines
    ("DAERAH" / "KABUPATEN/KOTA") is found as two rows, its words split between them."""
    if header <= 2:
        return rows
    heading = [" ".join(text for text in column if text) for column in zip(*rows[:header - 1], strict=True)]
    return [heading, *rows[header - 1:]]


def _overlap(a: list[str], b: list[str]) -> float:
    return len(set(a) & set(b)) / max(len(set(a) | set(b)), 1)


def _best(line: list[str], rows: list[list[str]], start: int, expected: int) -> int:
    """The stored row most like ``line`` from ``start`` on; of equals, the nearest ``expected``."""
    return max(range(start, len(rows)), key=lambda k: (round(_overlap(line, rows[k]), 2), -abs(k - expected)))


def _cells(table, words: list[Word]) -> list[list[str]]:
    """The text of each cell; a column whose top cell is part of the one to its left (a heading
    over two columns) is joined to that column."""
    rows = [[cell_text([" ".join(ln) for ln in _lines(_inside(words, pymupdf.Rect(c)))]) if c else None
             for c in row.cells] for row in table.rows]
    spans: list[list[int]] = []
    for k, top in enumerate(rows[0]):
        if spans and top is None:
            spans[-1].append(k)
        else:
            spans.append([k])
    return [["\n".join(t for k in span if (t := row[k])) for span in spans] for row in rows]


def _page_number(row: list[str]) -> bool:
    """A row holding only the page number, printed inside the table's frame (2026-12-18: "- 3 -"
    on UU 9/2008's chemical schedule) is not a row of the table."""
    return [PAGE_NUMBER.fullmatch(cell.strip()) is not None for cell in row if cell.strip()] == [True]


def read_tables(page: pymupdf.Page, rows: list[str]) -> list[PageTable]:
    """The tables of ``page``, each with the range of the stored ``rows`` of the page it covers."""
    words = [w[:5] for w in page.get_text("words")]
    stored = [row.split() for row in rows]
    found = []
    for table in page.find_tables(snap_tolerance=SNAP).tables:
        printed = _lines(_inside(words, pymupdf.Rect(table.bbox)))
        if not printed or not stored:
            continue
        first = _best(printed[0], stored, 0, 0)
        last = _best(printed[-1], stored, first, first + len(printed) - 1)
        # an empty row is a heading's wrapped line
        cells = [row for row in _cells(table, words) if any(row) and not _page_number(row)]
        # one column: a box, or columns printed without rules between them, whose lines run
        # together in its cells (2026-12-16: UU 1/2021's services schedules); the lines stay
        if not cells or len(cells[0]) < 2:
            continue
        header = _header(cells)
        found.append(PageTable(page=page.number + 1, first=first, last=last, header=min(header, 2),
                               rows=_one_heading_row(cells, header)))
    return found


def tables_path(root: Path, kind: str, year: str, file_id: str) -> Path:
    return root / kind / year / f"{file_id}.yaml"


def write_tables(root: Path, kind: str, year: str, tables: Tables) -> None:
    path = tables_path(root, kind, year, tables.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(tables.model_dump(), sort_keys=False, allow_unicode=True, width=100))


def stored_tables(root: Path, kind: str, year: str, file_id: str, sha256: str) -> list[PageTable]:
    """The tables kept for a stored file, when they were read from the same bytes."""
    path = tables_path(root, kind, year, file_id)
    if not path.exists():
        return []
    kept = Tables.model_validate(load_yaml(path.read_text()))
    return kept.tables if kept.sha256 == sha256 else []


def with_tables(pages: list[Page], tables: list[PageTable]) -> list[Page]:
    """``pages`` with the rows each table covers given as one line holding the table."""
    out = list(pages)
    for t in sorted(tables, key=lambda t: (t.page, -t.first)):
        page = out[t.page - 1]
        line = MARK + json.dumps({"header": t.header, "rows": t.rows}, ensure_ascii=False)
        cut = t.last - t.first
        gone = frozenset(i if i < t.first else i - cut for i in page.gone if not t.first <= i <= t.last)
        out[t.page - 1] = replace(page, rows=(*page.rows[:t.first], line, *page.rows[t.last + 1:]), gone=gone)
    return out


def table_of(line: str) -> dict:
    return json.loads(line.removeprefix(MARK))


def printed(line: str) -> str:
    """A line's printed words: a table line's cells, not its JSON."""
    return "\n".join(cell for row in table_of(line)["rows"] for cell in row) if line.startswith(MARK) else line


def _runs_on(row: list[str]) -> bool:
    """A row whose number and first cells are empty goes on from the row before (a page turn)."""
    return len(row) > 1 and not row[0] and not row[1]


def _join_cell(before: str, after: str) -> str:
    if not before or not after:
        return before or after
    gap = "\n" if LIST_START.match(after) else "" if before.endswith("-") else " "
    return before + gap + after


def join(tables: list[dict]) -> dict:
    """The tables of consecutive pages as one: each later page's repeated header is dropped and a
    row that runs on from the page before is joined to that row, cell by cell."""
    first, rows = tables[0], [list(r) for r in tables[0]["rows"]]
    header = first["header"] or _repeated_heading(tables)
    for table in tables[1:]:
        body = table["rows"][table["header"] or header:]
        if body and rows and _runs_on(body[0]) and len(body[0]) == len(rows[-1]):
            rows[-1] = [_join_cell(a, b) for a, b in zip(rows[-1], body[0], strict=True)]
            body = body[1:]
        rows += body
    return {"header": header, "rows": rows}


def _repeated_heading(tables: list[dict]) -> int:
    """1 when every later page opens with the first page's first row: a heading printed again on
    each page with no row numbering the columns under it (2026-12-18: UU 10/2008's electoral
    districts, "NO. PROVINSI JUMLAH KURSI ..." over each page); else 0."""
    heading = tables[0]["rows"][:1]
    return int(len(tables) > 1 and all(table["rows"][:1] == heading for table in tables[1:]))
