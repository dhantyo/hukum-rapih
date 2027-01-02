"""The paragraphs of a Lampiran, and the notes in its margin (rule S56, decision 0106).

The text store keeps a page as its printed lines, so a Lampiran's sentences were shown cut wherever
the paper ends, and a note printed beside a paragraph stood inside its lines (2027-01-02: UU
18/2023, "Lainnya atau 24,29 persen"). PP-DocLayoutV2 (``regions``) marks the paragraphs, margin notes
and tables in a page's picture. What is kept in ``data/sources/paragraphs`` names stored rows, no
text: ``with_paragraphs`` puts the stored words in order and changes none of them."""

from __future__ import annotations

import functools
import re
from collections.abc import Callable, Sequence
from dataclasses import replace
from difflib import SequenceMatcher
from pathlib import Path
from statistics import median
from typing import NamedTuple

import yaml
from pydantic import BaseModel

from ..yamlio import load_yaml
from .extract import (
    OCR_DPI,
    Page,
    indra_print,
    is_furniture,
    page_picture,
    page_words,
    printed_lines,
)
from .slant import slope_of
from .tables import PageTable

Piece = tuple                                   # of print: x0, y0, x1, y1, text, ...
PROSE = {"text", "paragraph_title", "abstract", "reference_content", "footnote", "vision_footnote"}
NOTE = "aside_text"
PAGE_MARKS = {"doc_title", "header", "footer", "number"}   # the crest's caption is a doc_title; none is prose
SURE = 0.35             # how sure the model must be of a region
NARROWEST = 25          # points of a margin note; an item's number set apart from its text is narrower
AROUND = 3              # points a piece's middle may lie outside its region
SENTENCE_ENDS = (".", ";", ":", " dan", " atau", "dan/atau")
ITEM_RE = re.compile(r"(?:[A-Za-z]{1,2}|\d{1,3}|[ivx]{1,5})[.)]|\([a-z\d]{1,3}\)|[-–•●▪○]\s")


def join(a: str, b: str) -> str:
    """Two printed lines as one (S11)."""
    if not a:
        return b
    if not b:
        return a
    if re.search(r"[A-Za-z]-$", a):           # Undang-\nUndang
        return a + b
    return f"{a} {b}"


class Region(NamedTuple):
    x0: float
    y0: float
    x1: float
    y1: float
    label: str


class PageParagraphs(BaseModel):
    """What belongs together on one page, by its stored rows (from 0)."""

    page: int
    rows: int                                   # the page had when read; a page read anew has others
    paragraphs: list[list[int]] = []            # of more than one line, or going on from or to another page
    notes: list[dict[int, int]] = []            # a margin note: how many words at the start of each row
    runs_on: bool = False                       # the last paragraph goes on in the next page's first


class Paragraphs(BaseModel):
    """The paragraphs of one stored file, and the sha256 of the PDF they were read from."""

    id: str
    sha256: str
    pages: list[PageParagraphs]


@functools.cache
def model():
    """PP-DocLayoutV2 (PaddleOCR, Apache-2.0) through rapid-layout, 214 MB from ModelScope on first use."""
    from rapid_layout import ModelType, RapidLayout

    return RapidLayout(model_type=ModelType.PP_DOC_LAYOUTV2, conf_thresh=SURE,
                       engine_cfg={"intra_op_num_threads": 1, "inter_op_num_threads": 1})


def regions(page) -> list[Region]:
    """The regions PP-DocLayoutV2 marks on a PyMuPDF page, in its points."""
    import numpy as np
    import pymupdf

    zoom = 1.5                                  # the model takes 800 by 800 pixels
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csRGB, alpha=False)
    picture = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3)[:, :, ::-1].copy()
    found = model()(picture)
    if found.boxes is None:
        return []
    return margin_marked([Region(*(float(v) / zoom for v in box), label)
                          for box, label in zip(found.boxes, found.class_names, strict=True)])


def margin_marked(marked: list[Region]) -> list[Region]:
    """``marked`` with the headings that stand in the margin called notes: left of where most
    wide regions of text start, and beside one (UU 3/2021: "Pos Luar Biasa")."""
    texts = [r for r in marked if r.label in PROSE]
    widest = max((r.x1 - r.x0 for r in texts), default=0)
    column = [r for r in texts if r.x1 - r.x0 > widest / 2]
    left = median(r.x0 for r in column) if column else 0
    return [r._replace(label=NOTE) if r in texts and r.x1 - r.x0 > NARROWEST and r.x1 <= left + AROUND
            and any(min(r.y1, c.y1) - max(r.y0, c.y0) > (r.y1 - r.y0) / 2 for c in column) else r for r in marked]


def on_stored_rows(lines: list[list[Piece]], rows: Sequence[str]) -> list[list[Piece]]:
    """The pieces of print of each of a page's stored ``rows``; none for a row that a fresh reading of
    the page gives other words (two pieces level within a hair may change places)."""
    found: list[list[Piece]] = [[] for _ in rows]
    printed = [" ".join(p[4] for p in line) for line in lines]
    for a, b, size in SequenceMatcher(None, printed, rows, autojunk=False).get_matching_blocks():
        found[b:b + size] = lines[a:a + size]
    return found


def notes_cut(lines: list[list[Piece]], marked: Sequence[Region], read: Callable[[Piece], str]) -> list[list[Piece]]:
    """``lines`` with no piece of print that is both of a margin note and of the text beside it. The OCR
    reads across the two ("Jangk pongok Rp892.289.644.366.744" in UU 18/2023), and its boxes do not
    tell them apart. ``read`` reads a part of the page: the text beside the note, which tells at
    which word of the line it starts."""
    notes = [r for r in marked if r.label == NOTE]
    return [_cut(line, notes, read) if line else line for line in lines]


def _cut(line: list[Piece], notes: list[Region], read: Callable[[Piece], str]) -> list[Piece]:
    x0, x1 = line[0][0], line[-1][2]
    y0, y1 = min(p[1] for p in line), max(p[3] for p in line)
    note = next((r for r in notes if r.y0 - AROUND <= (line[0][1] + line[0][3]) / 2 <= r.y1 + AROUND
                 and x0 < r.x1 < x1 - (y1 - y0)), None)
    if note is None:
        return line
    beside = read((note.x1 + 1, y0, x1, y1))
    words = " ".join(p[4] for p in line).split()
    start = max(range(len(words) + 1),
                key=lambda k: SequenceMatcher(None, " ".join(words[k:]), beside, autojunk=False).ratio())
    parts: list[Piece] = []
    for piece in line:                          # the words before ``start`` are the note's
        own = piece[4].split()
        before, start = min(start, len(own)), max(start - len(own), 0)
        if before:
            parts.append((piece[0], piece[1], min(piece[2], note.x1), piece[3], " ".join(own[:before])))
        if before < len(own):                   # its box may lie over the note, but its words do not
            left = max(piece[0], note.x1 + AROUND + 1)
            parts.append((left, piece[1], max(piece[2], left + piece[3] - piece[1]), piece[3], " ".join(own[before:])))
    return parts


def _region_of(piece: Piece, marked: Sequence[Region]) -> Region | None:
    """The smallest region the piece's middle lies in."""
    x, y = (piece[0] + piece[2]) / 2, (piece[1] + piece[3]) / 2
    around = [r for r in marked if r.x0 - AROUND <= x <= r.x1 + AROUND and r.y0 - AROUND <= y <= r.y1 + AROUND]
    return min(around, key=lambda r: (r.x1 - r.x0) * (r.y1 - r.y0), default=None)


class _Row(NamedTuple):
    at: int
    body: list[Piece]                           # without the margin note printed before it
    region: Region | None                       # the one all of its body lies in


def _wraps(row: _Row, following: _Row) -> bool:
    """The paper ended the line: the next one's first word did not fit on it. An item after the end
    of a sentence is a new one even so, and so is a line of a title."""
    last, first = row.body[-1], following.body[0]
    if _title_lines(row, following):
        return False
    words = first[4].split()
    word = (first[2] - first[0]) * len(words[0]) / len(first[4])
    height = last[3] - last[1]
    fits = last[2] + height / 4 + word < row.region.x1 - height / 2
    new_item = ITEM_RE.match(first[4]) and last[4].rstrip().endswith(SENTENCE_ENDS)
    return not fits and not new_item


def _title_lines(row: _Row, following: _Row) -> bool:
    """Lines of a title, each on its own: both in capitals, or with one middle and apart at the start
    ("LAMPIRAN" over "KOORDINASI BIDANG PMK"). A sentence goes on in lower case."""
    text, next_text = (" ".join(p[4] for p in r.body) for r in (row, following))
    if next_text[:1].islower():
        return False
    (left, right), (next_left, next_right) = ((r.body[0][0], r.body[-1][2]) for r in (row, following))
    height = row.body[0][3] - row.body[0][1]
    centred = abs(left + right - next_left - next_right) / 2 < height / 3 and abs(left - next_left) > height
    return centred or (text.isupper() and next_text.isupper())


class PagePrint(NamedTuple):
    """A page to be read: its number, the pieces of print of each stored row (``on_stored_rows``), the
    rows that are its header or footer, and the regions the model marks."""

    number: int
    lines: list[list[Piece]]
    furniture: frozenset[int]
    marked: Sequence[Region]


def page_print(page, number: int, stored: Page) -> PagePrint | None:
    """The print of a PyMuPDF page on its stored rows, and the regions the model marks; None for a sheet
    of two pages, or one whose rows are not its print: a model read it by eye (decision 0034)."""
    words = page_words(page, stored.ocr)
    slope = slope_of(words, page.rect.width) if stored.ocr else 0.0
    lines = on_stored_rows(printed_lines(words, slope), stored.rows)
    if stored.second or not any(lines):
        return None
    marked = regions(page)
    if stored.ocr:
        lines = notes_cut(lines, marked, functools.partial(_read_box, page))
    furniture = stored.cut | {at for at, row in enumerate(stored.rows) if is_furniture(row)}
    return PagePrint(number, lines, frozenset(furniture), marked)


def _read_box(page, box: Piece) -> str:
    """What the OCR reads in a part of the page."""
    import numpy as np

    left, top, right, bottom = (round(v * OCR_DPI / 72) for v in box)
    part = np.pad(page_picture(page)[max(top - 4, 0):bottom + 4, left:right], 20, constant_values=255)
    return " ".join(text for _, text in indra_print(part))


def table_print(page: PagePrint) -> tuple[list[list[Piece] | None], list[tuple[int, ...]]]:
    """For ``placed_tables``: the pieces of print of each row without its margin note, None for a row not
    found on the page, and the areas of the tables, in the pixels of the page's picture."""
    scale = OCR_DPI / 72
    rows = [[(*(v * scale for v in p[:4]), p[4]) for p in line
             if not ((region := _region_of(p, page.marked)) and region.label == NOTE)] if line else None
            for line in page.lines]
    return rows, [tuple(round(v * scale) for v in r[:4]) for r in page.marked if r.label == "table"]


def paragraphs_of(pages: Sequence[PagePrint]) -> list[PageParagraphs]:
    """The paragraphs and margin notes of a file's pages, of each page that has any."""
    found = []
    came_on = False                             # the page before goes on in this one's first paragraph
    read = [_split(page) for page in pages]
    for page, (notes, paragraphs), (following, (_, next_ones)) in zip(
            pages, read, [*zip(pages, read, strict=True)][1:] + [(None, ([], []))], strict=True):
        runs_on = bool(following and following.number == page.number + 1 and paragraphs and next_ones
                       and _runs_on(paragraphs[-1][-1], next_ones[0][0]))
        kept = [p for k, p in enumerate(paragraphs)
                if len(p) > 1 or (came_on and k == 0) or (runs_on and k == len(paragraphs) - 1)]
        if kept or notes:
            found.append(PageParagraphs(page=page.number, rows=len(page.lines), runs_on=runs_on, notes=notes,
                                        paragraphs=[[row.at for row in p] for p in kept]))
        came_on = runs_on
    return found


def _split(page: PagePrint) -> tuple[list[dict[int, int]], list[list[_Row]]]:
    """A page's margin notes, and its other rows in paragraphs but for its header and footer; a row
    that is not prose is alone."""
    notes: dict[Region, dict[int, int]] = {}
    paragraphs: list[list[_Row]] = []
    for at, pieces in enumerate(page.lines):
        if at in page.furniture:
            continue
        of = [_region_of(p, page.marked) for p in pieces]
        lead = next((k for k, r in enumerate(of) if r is None or r.label != NOTE), len(of))
        for piece, region in zip(pieces[:lead], of[:lead], strict=True):
            note = notes.setdefault(region, {})
            note[at] = note.get(at, 0) + len(piece[4].split())
        if pieces and lead == len(pieces):
            continue
        row = _Row(at, pieces[lead:], of[lead] if len(set(of[lead:])) == 1 else None)
        if row.region and row.region.label in PAGE_MARKS:
            continue
        before = paragraphs[-1][-1] if paragraphs else None
        if before and _is_prose(row) and row.region is before.region and _wraps(before, row):
            paragraphs[-1].append(row)
        else:
            paragraphs.append([row])
    return list(notes.values()), paragraphs


def _is_prose(row: _Row) -> bool:
    return row.region is not None and row.region.label in PROSE


def _runs_on(last: _Row, first: _Row) -> bool:
    """The last line of a page is not the end of its paragraph, which the next page goes on with."""
    return (_is_prose(last) and _is_prose(first) and not last.body[-1][4].rstrip().endswith((".", ";", ":"))
            and _wraps(last, first))


def with_paragraphs(pages: list[Page], kept: list[PageParagraphs], tables: list[PageTable]) -> list[Page]:
    """``pages`` with each paragraph on the row it starts on, its other rows empty, and each margin
    note on a line of its own over the paragraph it stands beside (one row then holds two lines,
    which ``lines_apart`` takes apart). The rows keep their numbers, which ``tables`` and
    ``Page.gone`` go by; a page read anew since, with other rows, stays as it is."""
    out = list(pages)
    current = {p.page: p for p in kept if p.rows == len(pages[p.page - 1].rows) and not pages[p.page - 1].second}
    for page in current.values():
        stored = out[page.page - 1]
        in_table = frozenset(row for t in tables if t.page == page.page for row in range(t.first, t.last + 1))
        out[page.page - 1] = replace(stored, rows=tuple(_arranged(stored, page, in_table)))
    for page in sorted(current.values(), key=lambda p: -p.page):
        if page.runs_on and page.page + 1 in current:
            _take_rest(out, page, current[page.page + 1])
    return out


def _arranged(stored: Page, page: PageParagraphs, in_table: frozenset[int]) -> list[str]:
    rows = list(stored.rows)
    over: dict[int, str] = {}                   # the margin notes above a row
    for note in page.notes:
        place = _place(min(note), page.paragraphs, [at for at in range(len(rows))
                                                    if at not in in_table and at not in stored.gone])
        if place is None:                       # nothing but a table on the page: the words stay in its rows
            continue
        words = {at: rows[at].split() for at in sorted(note)}
        text = " ".join(" ".join(words[at][:note[at]]) for at in words)
        over[place] = over.get(place, "") + text + "\n"
        for at, printed in words.items():
            rows[at] = " ".join(printed[note[at]:])
    for first, *others in page.paragraphs:
        if not in_table.intersection((first, *others)):
            rows[first] = functools.reduce(join, (rows[at] for at in (first, *others)))
            for at in others:
                rows[at] = ""
    return [over.get(at, "") + row for at, row in enumerate(rows)]


def _place(start: int, paragraphs: list[list[int]], free: list[int]) -> int | None:
    """The row to put a margin note over that is printed from row ``start`` on: the first of the
    paragraph it stands beside, or else the nearest row outside a table, above it rather than below."""
    beside = next((p[0] for p in paragraphs if p[0] <= start <= p[-1]), start)
    return max((at for at in free if at <= beside), default=min(free, default=None))


def _take_rest(out: list[Page], page: PageParagraphs, following: PageParagraphs) -> None:
    """Put the first paragraph of the ``following`` page behind the last one of ``page``."""
    here, there = list(out[page.page - 1].rows), list(out[following.page - 1].rows)
    last, first = page.paragraphs[-1][0], following.paragraphs[0][0]
    *notes, rest = there[first].split("\n")
    here[last] = join(here[last], rest)
    there[first] = "\n".join(notes)
    out[page.page - 1] = replace(out[page.page - 1], rows=tuple(here))
    out[following.page - 1] = replace(out[following.page - 1], rows=tuple(there))


def lines_apart(pages: list[list[str]]) -> list[list[str]]:
    """The lines of each page, a margin note and its paragraph on one each."""
    return [[line for row in page for line in row.split("\n")] for page in pages]


def paragraphs_path(root: Path, kind: str, year: str, file_id: str) -> Path:
    return root / kind / year / f"{file_id}.yaml"


def write_paragraphs(root: Path, kind: str, year: str, paragraphs: Paragraphs) -> None:
    path = paragraphs_path(root, kind, year, paragraphs.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(paragraphs.model_dump(exclude_defaults=True), sort_keys=False,
                                   default_flow_style=None, width=100))


def stored_paragraphs(root: Path, kind: str, year: str, file_id: str, sha256: str) -> list[PageParagraphs]:
    """The paragraphs kept for a stored file, when they were read from the same bytes."""
    path = paragraphs_path(root, kind, year, file_id)
    if not path.exists():
        return []
    kept = Paragraphs.model_validate(load_yaml(path.read_text()))
    return kept.pages if kept.sha256 == sha256 else []
