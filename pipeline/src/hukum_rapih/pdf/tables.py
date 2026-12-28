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
from collections import Counter
from collections.abc import Iterable
from dataclasses import replace
from itertools import takewhile
from pathlib import Path

import pymupdf
import yaml
from pydantic import BaseModel

from ..yamlio import load_yaml
from .extract import Page

# 2026-12-14: UU 23/2014 rules each column twice; snapped together they are its 5 columns, not 15
SNAP = 6
WORDS_AGREE = 0.85      # share of the stored words a table must hold
RANGE = ("s.d.", "s.d", "s/d", "sd", "")       # between two amounts; a dash alone is stripped to ""
ONE_AMOUNT = re.compile(r"\d{1,3}(?:[.,]\d{3})+")
NUMBER = re.compile(r"\d[\d.,]*")
LINE_GAP = 3            # words whose baselines are this close (in points) stand on one line
MARK = "␞TABLE "   # opens the line a table stands on; never printed in a law
LIST_START = re.compile(r"^(?:[a-z]\.|\d+\.|\d+\)|[a-z]\))\s")
PAGE_NUMBER = re.compile(r"-\s*\d{1,4}\s*-")     # "- 3 -" printed inside a table's frame
Word = tuple[float, float, float, float, str]


class Span(BaseModel):
    """The cell at ``row`` and ``col`` of a table reaches over ``rows`` rows and ``cols`` columns;
    the places it covers beside its own are empty in the table's rows."""

    row: int
    col: int
    rows: int
    cols: int


class PageTable(BaseModel):
    """A table on one page: it stands for the page's stored rows ``first`` to ``last`` (from 0),
    its first ``header`` rows are headings, and each cell is its text, paragraphs on lines."""

    page: int
    first: int
    last: int
    header: int
    rows: list[list[str]]
    spans: list[Span] = []       # of the cells larger than one place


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


DEEPEST_HEADING = 4


def heading_rows(rows: list[list[str]], spans: list[Span]) -> int:
    """The header rows: those down to the row numbering the columns ("1 2 3 4 5", "(1) (2) (3)"),
    else those the first row's cells reach down when one of them stands over several columns, else
    none."""
    numbers = [str(k) for k in range(1, len(rows[0]) + 1)] if rows else []
    numbered = next((k + 1 for k, row in enumerate(rows) if [cell.strip("()") for cell in row] == numbers), 0)
    top = [s for s in spans if s.row == 0]
    deep = max((s.rows for s in top), default=0) if any(s.cols > 1 for s in top) else 0
    return numbered or (deep if deep <= DEEPEST_HEADING else 0)


def _one_heading_row(rows: list[list[str]], header: int) -> list[list[str]]:
    """The heading lines above the column numbers as one row: a heading printed over two lines
    ("DAERAH" / "KABUPATEN/KOTA") is found as two rows, its words split between them."""
    if header <= 2:
        return rows
    heading = [" ".join(text for text in column if text) for column in zip(*rows[:header - 1], strict=True)]
    return [heading, *rows[header - 1:]]


def _overlap(a: list[str], b: list[str]) -> float:
    return len(set(a) & set(b)) / max(len(set(a) | set(b)), 1)


def best_row(line: list[str], rows: list[list[str]], start: int, expected: int) -> int:
    """The stored row most like ``line`` from ``start`` on; of equals, the nearest ``expected``."""
    return max(range(start, len(rows)), key=lambda k: (round(_overlap(line, rows[k]), 2), -abs(k - expected)))


def _cells(table, words: list[Word]) -> tuple[list[list[str]], list[Span]]:
    """The text of each cell, a place another cell covers left empty, and the spans of those cells
    (a heading over two columns). A column no cell starts in is not one."""
    columns = [k for k in range(len(table.rows[0].cells)) if any(row.cells[k] for row in table.rows)]
    lefts = [min(row.cells[k][0] for row in table.rows if row.cells[k]) for k in columns]
    tops = [min(c[1] for c in row.cells if c) if any(row.cells) else 0 for row in table.rows]
    rows, spans = [], []
    for r, row in enumerate(table.rows):
        rows.append([cell_text([" ".join(ln) for ln in _lines(_inside(words, pymupdf.Rect(c)))]) if (c := row.cells[k])
                     else "" for k in columns])
        for col, k in enumerate(columns):
            if c := row.cells[k]:
                across = _run(row.cells[columns[n]] is None and lefts[n] < c[2] - SNAP for n in range(col + 1, len(columns)))
                down = _run(table.rows[n].cells[k] is None and tops[n] < c[3] - SNAP for n in range(r + 1, len(tops)))
                spans += [Span(row=r, col=col, rows=1 + down, cols=1 + across)] if across or down else []
    return rows, spans


def _run(covered: Iterable[bool]) -> int:
    """How many places in a row are covered, up to the first that is not."""
    return sum(1 for _ in takewhile(bool, covered))


def kept_rows(rows: list[list[str]], spans: list[Span]) -> tuple[list[list[str]], list[Span]]:
    """The table without its empty rows (a heading's wrapped line) and a row that is only the page
    number, the spans moved with the rows they stand on."""
    kept = [k for k, row in enumerate(rows) if any(row) and not _page_number(row)]
    moved = [Span(row=kept.index(s.row), col=s.col, cols=s.cols, rows=sum(s.row <= k < s.row + s.rows for k in kept))
             for s in spans if s.row in kept]
    return [rows[k] for k in kept], [s for s in moved if s.rows > 1 or s.cols > 1]


# ---- the two readings of a table ------------------------------------------------------------

def numbers(text: str) -> Counter[str]:
    """The numbers of two digits or more in ``text``, by their digits alone: the readings differ
    in a full stop or a comma more often than in a digit."""
    digits = (re.sub(r"\D", "", n) for n in NUMBER.findall(text))
    return Counter(d for d in digits if len(d) > 1)

def _words(text: str) -> Counter[str]:
    return Counter(re.findall(r"[a-z]{3,}", text.lower()))

def _parted(text: str) -> Counter[str]:
    """The numbers of ``text`` whose first digit a space sets apart ("1 250.000"), as digits.
    ``numbers`` leaves out a digit that stands alone; one that stands elsewhere, as the "1" over a
    first column, is no part of a number."""
    return Counter(first + re.sub(r"\D", "", rest) for first, rest in re.findall(r"(?<!\S)(\d)\s+(\d[\d.,]*\d)", text))


def agree(text: str, stored: str) -> bool:
    """Whether ``text`` holds the numbers of ``stored`` and no others, and its words."""
    words = _words(stored)
    kept = sum((words & _words(text)).values()) >= WORDS_AGREE * sum(words.values())
    return kept and same_numbers(numbers(text), numbers(stored), _parted(text), _parted(stored))


NONE: Counter[str] = Counter()


def same_numbers(a: Counter[str], b: Counter[str], parted_a: Counter[str] = NONE, parted_b: Counter[str] = NONE) -> bool:
    """Whether the two readings hold the same digits, one number read as several at a space
    ("1.872 .900", "1 250.000") counting as the same. ``parted_a`` and ``parted_b`` are the ``_parted`` numbers
    of each reading."""
    left, right = a - b, b - a
    for whole, pieces, parted in ((left, right, parted_b), (right, left, parted_a)):
        for number in list(whole.elements()):
            if cut := _cut(number, pieces, parted):
                whole.subtract([number])
                pieces.subtract(piece for piece in cut if len(piece) > 1)
    return not +left and not +right


def _cut(number: str, pieces: Counter[str], parted: Counter[str]) -> list[str]:
    """``number`` as two or more of ``pieces`` in a row, or as a ``parted`` number and pieces; empty
    when they do not make it up."""
    heads = [(whole, [whole[0], whole[1:]]) for whole in parted if number.startswith(whole) and pieces[whole[1:]] > 0]
    heads += [(number[:k], [number[:k]]) for k in range(2, len(number) - 1) if pieces[number[:k]] > 0]
    for head, cut in heads:
        tail, rest = number[len(head):], pieces - Counter(cut)
        if not tail:
            return cut
        if rest[tail] > 0:
            return [*cut, tail]
        if more := _cut(tail, rest, NONE):
            return [*cut, *more]
    return []


def is_amount(text: str) -> bool:
    """One amount, perhaps in brackets (negative) or with decimals."""
    return bool(re.fullmatch(ONE_AMOUNT.pattern + r"(?:[.,]\d{2})?", text.strip("()-– ")))


def rows_run_together(text: str) -> bool:
    """A cell of nothing but amounts holds more than one, or than one range ("1.028.401 s/d
    1.040.700"): the amounts of several rows (2026-12-28: PP 34/2014 had a salary column in a cell)."""
    words = [word.strip("()-–") for word in text.split()]
    amounts = sum(map(is_amount, words))
    ranges = sum(word.lower() in RANGE for word in words)
    others = [word for word in words if not is_amount(word) and word.lower() not in RANGE and not word.isdigit()]
    return amounts > ranges + 1 and not others


def agrees(table: PageTable, stored: list[str], printed: list[str]) -> bool:
    """The last word on a table as it will be kept: it holds the numbers and words of the ``stored``
    rows it stands for, and the numbers of each of its rows stand on one ``printed`` line of the page
    (2026-12-26: rows of Perpres 129/2018 held the amounts of the row above, every number of the page
    being there). The lines are the stored rows, or a straightened page's read again."""
    if any(rows_run_together(cell) for row in table.rows for cell in row):
        return False
    lines = [(numbers(line), _parted(line)) for line in printed]
    level = all(any(_holds_numbers(line, parted, row) for line, parted in lines) for row in map(_row_numbers, table.rows) if row)
    return level and agree(" ".join(cell for row in table.rows for cell in row), " ".join(stored))


def _holds_numbers(line: Counter[str], parted: Counter[str], row: Counter[str]) -> bool:
    """``line`` has the numbers of ``row``, one read as several at a space counting too."""
    rest = line - row
    return all(_cut(number, rest, parted) for number in (row - line).elements())


def _row_numbers(row: list[str]) -> Counter[str]:
    """The amounts of a row that is one line of print: those of its cells that are one amount."""
    amounts = [re.sub(r"\D", "", cell) for cell in row if ONE_AMOUNT.fullmatch(cell)]
    return Counter(amounts if len(amounts) > 1 else [])


NEAR = sorted(((a, b) for a in range(-2, 3) for b in range(-2, 3)), key=lambda ab: abs(ab[0]) + abs(ab[1]))


def agreeing_rows(text: str, stored: list[str], at: tuple[int, int]) -> tuple[int, int] | None:
    """The stored rows, at or next to ``at``, that a table's ``text`` agrees with."""
    return next(((at[0] + a, at[1] + b) for a, b in NEAR if 0 <= at[0] + a <= at[1] + b < len(stored)
                 and agree(text, " ".join(stored[at[0] + a:at[1] + b + 1]))), None)


def _page_number(row: list[str]) -> bool:
    """A row holding only the page number, printed inside the table's frame (2026-12-18: "- 3 -"
    on UU 9/2008's chemical schedule) is not a row of the table."""
    return [PAGE_NUMBER.fullmatch(cell.strip()) is not None for cell in row if cell.strip()] == [True]


def _upright(page: pymupdf.Page) -> bool:
    """The page's print runs left to right: a table printed sideways (Perpres 59/2014) has its
    words in no order the rows can be read in."""
    lines = [line for block in page.get_text("dict")["blocks"] for line in block.get("lines", [])]
    return 2 * sum(line["dir"][0] > 0.9 for line in lines) >= len(lines)


def read_tables(page: pymupdf.Page, rows: list[str]) -> list[PageTable]:
    """The tables of ``page`` that agree with its stored ``rows``, each with the range of them it
    covers."""
    words = [w[:5] for w in page.get_text("words")]
    stored = [row.split() for row in rows]
    found = []
    for table in page.find_tables(snap_tolerance=SNAP).tables if _upright(page) else []:
        printed = _lines(_inside(words, pymupdf.Rect(table.bbox)))
        if not printed or not stored:
            continue
        first = best_row(printed[0], stored, 0, 0)
        last = best_row(printed[-1], stored, first, first + len(printed) - 1)
        cells, spans = kept_rows(*_cells(table, words))
        # one column: a box, or columns printed without rules between them, whose lines run
        # together in its cells (2026-12-16: UU 1/2021's services schedules); the lines stay
        if not cells or len(cells[0]) < 2:
            continue
        at = agreeing_rows(" ".join(cell for row in cells for cell in row), rows, (first, last))
        if at is None:
            continue
        header = heading_rows(cells, spans)
        if not any(s.row < header for s in spans):
            cells, header = _one_heading_row(cells, header), min(header, 2)
        kept = PageTable(page=page.number + 1, first=at[0], last=at[1], header=header, rows=cells, spans=spans)
        if agrees(kept, *[rows[at[0]:at[1] + 1]] * 2):
            found.append(kept)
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
        line = MARK + json.dumps({"header": t.header, "rows": t.rows,
                                  **({"spans": [s.model_dump() for s in t.spans]} if t.spans else {})}, ensure_ascii=False)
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


def join(tables: list[dict]) -> tuple[dict, list[str]]:
    """The tables of consecutive pages as one, and the text left out of it: each later page's
    repeated header is dropped and a row that runs on from the page before is joined to that row,
    cell by cell."""
    first, rows = tables[0], [list(r) for r in tables[0]["rows"]]
    header = first["header"] or _repeated_heading(tables)
    spans, dropped = list(first.get("spans", [])), []
    for table in tables[1:]:
        cut = table["header"] or (header if _alike(table["rows"][:header], rows[:header]) else 0)
        dropped += [cell for row in table["rows"][:cut] for cell in row if cell]
        body = table["rows"][cut:]
        if body and rows and _runs_on(body[0]) and len(body[0]) == len(rows[-1]):
            for col, text in enumerate(body[0]):
                row, start = _cell_over(spans, len(rows) - 1, col)
                rows[row][start] = _join_cell(rows[row][start], text)
            body, cut = body[1:], cut + 1
        spans += [{**s, "row": s["row"] - cut + len(rows)} for s in table.get("spans", []) if s["row"] >= cut]
        rows += body
    return {"header": header, "rows": rows, **({"spans": spans} if spans else {})}, dropped


def _cell_over(spans: list[dict], row: int, col: int) -> tuple[int, int]:
    """The place of the cell that stands at ``row`` and ``col``: another's when it reaches there."""
    return next(((s["row"], s["col"]) for s in spans if s["row"] <= row < s["row"] + s["rows"]
                 and s["col"] <= col < s["col"] + s["cols"]), (row, col))


def places_covered(table: dict) -> tuple[dict[tuple[int, int], dict], set[tuple[int, int]]]:
    """The table's spans by their place, and the places they cover. A span over a place that holds
    text is left out: the text is shown rather than the span."""
    rows, spans, covered = table["rows"], {}, set()
    for s in table.get("spans", []):
        under = {(r, c) for r in range(s["row"], s["row"] + s["rows"]) for c in range(s["col"], s["col"] + s["cols"])}
        under.discard((s["row"], s["col"]))
        if all(r < len(rows) and not rows[r][c] for r, c in under) and not under & covered:
            spans[s["row"], s["col"]] = s
            covered |= under
    return spans, covered


ALIKE = 0.9     # share of a heading's words a later page must repeat; OCR misreads one now and then


def _alike(a: list[list[str]], b: list[list[str]]) -> bool:
    one, other = (Counter(" ".join(cell for row in rows for cell in row).lower().split()) for rows in (a, b))
    return bool(one) and sum((one & other).values()) >= ALIKE * max(sum(one.values()), sum(other.values()))


def _repeated_heading(tables: list[dict]) -> int:
    """1 when a later page opens with the first page's first row: a heading printed again with no
    row numbering the columns under it (2026-12-18: UU 10/2008's electoral districts, "NO. PROVINSI
    JUMLAH KURSI ..." over each page; 2026-12-25: Perpres 49/2021, over most)."""
    return int(any(_alike(table["rows"][:1], tables[0]["rows"][:1]) for table in tables[1:]))
