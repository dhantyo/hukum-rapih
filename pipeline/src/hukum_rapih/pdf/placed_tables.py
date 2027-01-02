"""The tables of a scanned page that ``scan_tables.py`` does not keep, filled with the page's own
words (decision 0107): its rows and columns are found in the picture, and each word of the stored
rows goes to the cell it stands in. Nothing is read anew, so such a table says what the page's lines
say, a misread digit with them; only where a word stands can be wrong, and that is checked
(2027-01-02: 14 of the 28 tables UU 3/2021 and UU 18/2023 number were shown as lines)."""

from __future__ import annotations

import re
from collections.abc import Sequence
from difflib import SequenceMatcher
from itertools import pairwise

import cv2
import numpy as np

from .library_grids import grids
from .scan_tables import (
    INK,
    INTO,
    KEEN,
    LINE_LEVEL,
    MIN_CELLS,
    PLAIN,
    Box,
    Cell,
    Read,
    Slot,
    _inset,
    _print_width,
    _touching,
    boxes,
    cut_at,
    dashes,
    grid,
    page_table,
    read_alone,
    rulings,
    slant,
    straighten,
    with_faint,
)
from .tables import PageTable, agree, is_amount, rows_run_together

Piece = tuple                # of print: x0, y0, x1, y1, text, ..., in the picture's pixels
AROUND = 12                  # pixels round a table's area
DARK = 110                   # darker than this is a coloured ground with white print on it
GROUND = (41, 25)            # pixels wide and high a dark ground is at least
NUMBER_CELL = re.compile(r"[(\-–]?\d[\d.,]*%?\)?\*?|-|–")
AMOUNT_IN_WORDS = re.compile(r"[A-Za-z]{3}.*\s\(?\d{1,3}(?:[.,]\d{3})+\)?(?:\s|$)")
TWO_NOTES = re.compile(r"[A-Z](?:\.\d+)+(?:\s+[A-Z](?:\.\d+)+)+")     # the note numbers of two rows: "G.3 G.3.1"
MARKER = re.compile(r"(?:\w{1,3}|\d+(?:\.\d+)*)[.)]?|[-•]")      # of an item: "a.", "12)", "2.1"
GUTTER = 12                  # pixels round a column's border in which a ruling may run
MOSTLY_RULED = 0.8           # share of the rows with a ruling between them, for the rulings to tell rows
TWO_LINES = 50               # pixels between the amounts of a row whose name takes two lines, at most
ENOUGH = 0.4                 # share of the printed lines that must have an amount to tell the rows by them
LOOSE = 40                   # pixels the OCR's box of a line may reach past its print
CLEAR_OF = 6                 # pixels a column starts before its first print
FEW = 3                      # lines with second words that make a column of them
STRAY = 0.2                  # share of the rows that may break a rule of columns
CLOSE = 0.8                  # of the rows' pitch: words nearer to an amount are of its row
SPECK_LETTERS = 2            # characters the OCR makes of a speck, at most
WORD_WIDE = 40               # pixels of print that can be a word
LIKE = 0.6                   # how like the reading of a cell its part of a line must be


def place_tables(gray: np.ndarray, rows: Sequence[list[Piece] | None], areas: Sequence[Box], number: int,
                 kept: list[PageTable], read: Read) -> list[PageTable]:
    """The tables in the ``areas`` of page ``number`` besides those ``kept``. ``rows``: the pieces of
    print of each stored row without its margin note; None for a row not known to stand anywhere."""
    slope = slant(gray)
    level = _lit(straighten(gray))
    shift = [[(p[0], p[1] - _fall(slope, p, gray), p[2], p[3] - _fall(slope, p, gray), p[4]) for p in row] if row is not None else None
             for row in rows]
    found: list[PageTable] = []
    for area in areas:
        taken = {at for t in (*kept, *found) for at in range(t.first, t.last + 1)}
        inside = [None if at in taken or row is None else _inside(row, area) for at, row in enumerate(shift)]
        at = [k for k, row in enumerate(inside) if row]
        if len(at) < 2 or None in inside[at[0]:at[-1]]:     # a table is kept, or not all of it is known, here
            continue
        if any(p not in inside[k] and _letters(p[4]) > SPECK_LETTERS for k in at for p in shift[k]):   # words beside it, lost with it
            continue
        inside = inside[:at[-1] + 1]
        if any(shift[k] and _inside(shift[k], area) for k in taken):        # the part no table stands for yet
            left = [p for row in inside if row for p in row]
            area = (area[0], round(min(p[1] for p in left)), area[2], round(max(p[3] for p in left)))
        ruled, unruled = (_grids_in(level, area, kind) for kind in (False, True))
        tried = [_placed(level, cells, inside, number, read) for cells in ruled]
        if not any(tried):
            tried = [_by_lines(level, area, inside, number, read)]
        if not any(tried):
            tried = [_placed(level, cells, inside, number, read) for cells in unruled]
        found += sorted((t for t in tried if t), key=lambda t: -_filled(t))[:1]
    return found


def _fall(slope: float, piece: Piece, gray: np.ndarray) -> float:
    return slope * ((piece[0] + piece[2]) / 2 - gray.shape[1] / 2)


def _filled(table: PageTable) -> int:
    return sum(bool(cell) for row in table.rows for cell in row)


def _inside(row: list[Piece], area: Box) -> list[Piece]:
    """The pieces of a row that stand in the area; those of a margin note beside it do not."""
    return [p for p in row if area[1] - AROUND <= (p[1] + p[3]) / 2 <= area[3] + AROUND
            and _reach(p, area) > min(INTO, (p[2] - p[0]) / 2)]


def _reach(piece: Piece, box: Box) -> float:
    """How far a piece of print runs into a box, from its side."""
    return min(piece[2], box[2]) - max(piece[0], box[0])


def _lit(gray: np.ndarray) -> np.ndarray:
    """The page with its dark grounds turned round: white print on black is black on white."""
    ground = cv2.morphologyEx((gray < DARK).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    ground = cv2.morphologyEx(ground, cv2.MORPH_OPEN, np.ones(GROUND[::-1], np.uint8))
    _, _, stats, _ = cv2.connectedComponentsWithStats(ground, connectivity=8)
    lit = gray.copy()
    for x, y, w, h, _ in stats[1:]:
        part = lit[y:y + h, x:x + w]
        if np.median(part) < DARK:
            lit[y:y + h, x:x + w] = 255 - part
    return lit


# ---- the cells -----------------------------------------------------------------------------

def _grids_in(level: np.ndarray, area: Box, unruled: bool) -> list[list[Cell]]:
    """The cells of the table in ``area``, as each way to find them by its rulings gives them, or
    ``unruled``, by the white between its columns."""
    found = []
    for sight in () if unruled else (PLAIN, KEEN):
        mask = rulings(level, sight.pale)
        mask = with_faint(level, mask, boxes(mask, sight))
        found += [cells for table in _touching(boxes(mask, sight)) if (cells := grid(table, level, mask))]
    left, top = max(area[0] - AROUND, 0), max(area[1] - AROUND, 0)
    part = level[top:area[3] + AROUND, left:area[2] + AROUND]
    found += [[Cell((b[0] + left, b[1] + top, b[2] + left, b[3] + top), Slot(*place))
               for b, place in ((_inset(box), place) for box, place in cells)] for cells in grids(part, unruled)]
    return [cells for cells in found if len(cells) >= MIN_CELLS and _covers(cells, area)]


def _covers(cells: list[Cell], area: Box) -> bool:
    """The cells fill the area but for its edges, and stay in it."""
    left, top = min(c.box[0] for c in cells), min(c.box[1] for c in cells)
    right, bottom = max(c.box[2] for c in cells), max(c.box[3] for c in cells)
    shared = max(min(right, area[2]) - max(left, area[0]), 0) * max(min(bottom, area[3]) - max(top, area[1]), 0)
    return shared > 0.7 * max((right - left) * (bottom - top), (area[2] - area[0]) * (area[3] - area[1]))


# ---- the words -----------------------------------------------------------------------------

def _placed(level: np.ndarray, cells: list[Cell], inside: list[list[Piece] | None], number: int,
            read: Read) -> PageTable | None:
    """The table of ``cells`` with the words of the stored rows ``inside`` it, the last of which ends it;
    None when a word stands in no cell."""
    first = next(k for k, row in enumerate(inside) if row)
    inside = inside[first:]
    cells = _with_heading(cells, [p for row in inside for p in row])
    mask = rulings(level)
    for row in inside:
        for piece in row:
            if not _place(level, mask, cells, piece, read):
                return None
    _fill(level, mask, cells, read)
    return _checked(_rows_apart(_cells_apart(cells)), inside, number, first)


def _fill(level: np.ndarray, mask: np.ndarray, cells: list[Cell], read: Read) -> None:
    """Fill the ruled cells left empty that print something the page's own reading missed: a dash, known
    by its shape, or words (UU 3/2021's "Belanja Negara"). A number missed there is left out: no
    second reading confirms it."""
    dashes(level, mask, cells)
    for cell in cells:
        if not cell.lines and _print_width(level, mask, cell.box) > WORD_WIDE:
            lines = read_alone(level, mask, cell, read, 1.5)
            if not any(ch.isdigit() for _, text in lines for ch in text):
                cell.lines = [line for line in lines if re.search(r"[^\W\d_]{3}", line[1])]


def _checked(cells: list[Cell], inside: list[list[Piece]], number: int, first: int) -> PageTable | None:
    """The table of the filled ``cells`` for the stored rows from ``first`` on; None when it lacks words
    of theirs, or a word of it stands in the wrong row or column."""
    amounts: dict[int, list[float]] = {}
    for cell in cells:
        heights = [(b[1] + b[3]) / 2 for b, text in cell.lines if _ends_in_number(text)]
        if heights and max(heights) - min(heights) > LINE_LEVEL:
            return None
        amounts.setdefault(cell.slot.row, []).extend(heights)
    if any(max(heights) - min(heights) > TWO_LINES for heights in amounts.values() if heights) or _beside_others(cells, amounts):
        return None
    table = _headed(page_table(cells, number, first, first + len(inside) - 1))
    printed = " ".join(p[4] for row in inside for p in row)
    held = " ".join(cell for row in table.rows for cell in row)
    together = any(rows_run_together(cell) for row in table.rows for cell in row)
    whole = agree(held, printed) and _letters(held) >= _letters(printed)
    if len(table.rows) > len(inside) or _has_torn_number(table) or any(TWO_NOTES.fullmatch(cell) for row in table.rows for cell in row):
        return None
    within = sum(bool(AMOUNT_IN_WORDS.search(cell)) for row in table.rows for cell in row)
    if any(sum(bool(AMOUNT_IN_WORDS.search(cell)) for cell in row) > 1 for row in table.rows):     # a row in the heading
        return None
    return table if whole and _has_its_columns(table) and not together and within <= STRAY * len(table.rows) and len(table.rows[0]) > 1 and len(table.rows) > 1 else None


def _beside_others(cells: list[Cell], amounts: dict[int, list[float]]) -> bool:
    """A line of words stands level with the amounts of another row than its own: a name a row too high
    or low (UU 3/2021 had the police's beside the ministry's amount)."""
    for cell in cells:
        for box, text in cell.lines:
            middle = (box[1] + box[3]) / 2
            level = {row for row, heights in amounts.items() if any(abs(h - middle) < LINE_LEVEL / 2 for h in heights)}
            if level and not _ends_in_number(text) and not level & set(range(cell.slot.row, cell.slot.row + cell.slot.rowspan)):
                return True
    return False


def _has_torn_number(table: PageTable) -> bool:
    """A row holds nothing but a digit or two: the end of an amount too wide for its column."""
    return any(re.fullmatch(r"\d{1,2}\)?", "".join(row)) for row in table.rows[table.header:])


def _has_its_columns(table: PageTable) -> bool:
    """No border was taken for two, nor a heading put over its neighbour: each column has words or a
    heading of its own, and under a heading row nothing but the first column stands without one."""
    heading, body = table.rows[:table.header], table.rows[table.header:]
    headed = {c for row in heading for c, cell in enumerate(row) if cell}
    headed |= {c for s in table.spans if s.row < table.header for c in range(s.col, s.col + s.cols)}
    for c, column in enumerate(zip(*body, strict=True)):
        if not any(re.search(r"\w", cell) for cell in column) and c not in headed:
            return False
        if heading and c and c not in headed:
            return False
    return True


def _letters(text: str) -> int:
    return len("".join(text.split()))


def _headed(table: PageTable) -> PageTable:
    """``table`` with the rows over its first amount that print over the amounts as its heading."""
    above = next((k for k, row in enumerate(table.rows) if any(re.search(r"\d[.,]\d", c) or (_ends_in_number(c) and re.search(r"\d", c))
                                                               for c in row[1:])), 0)
    of_amounts = {c for c, column in enumerate(zip(*table.rows[above:], strict=True)) if c and sum(any(ch.isdigit() for ch in cell)
                                                                                      for cell in column) > len(column) / 2}
    of_amounts |= {c for s in table.spans if s.row >= above and s.col in of_amounts for c in range(s.col, s.col + s.cols)}
    above = next((k for k, row in enumerate(table.rows[:above]) if any(row[c] in ("-", "–") for c in of_amounts)), above)   # a nil
    heading = [k for k, row in enumerate(table.rows[:above]) if any(row[c] for c in of_amounts)]
    return table.model_copy(update={"header": max(table.header, heading[-1] + 1 if heading else 0)})


def _ends_in_number(text: str) -> bool:
    """A line of print whose last word is an amount or a dash: no year, and no account number."""
    last = (text.split() or [""])[-1]
    return bool(NUMBER_CELL.fullmatch(last)) and not re.fullmatch(r"\D*(?:(?:19|20)\d\d|\d{5,})\D*", last)


def _with_heading(cells: list[Cell], pieces: list[Piece]) -> list[Cell]:
    """New cells for the same places, and a row of them over the first when print stands there: the
    grid starts under a heading printed white on black (UU 3/2021's table 6)."""
    top = min(c.box[1] for c in cells)
    above = [p for p in pieces if (p[1] + p[3]) / 2 < top - INTO / 2]
    if not above:
        return [Cell(c.box, c.slot) for c in cells]
    columns = {c.slot.col: (c.box[0], c.box[2]) for c in cells if c.slot.colspan == 1}
    heading = [Cell((left, round(min(p[1] for p in above)), right, top), Slot(0, col, 1, 1)) for col, (left, right) in columns.items()]
    return heading + [Cell(c.box, c.slot._replace(row=c.slot.row + 1)) for c in cells]


def _place(level: np.ndarray, mask: np.ndarray, cells: list[Cell], piece: Piece, read: Read) -> bool:
    """Put a piece of print in the cell it stands in, or its words in those it runs over."""
    x0, y0, x1, y1, text = piece[:5]
    box = tuple(round(v) for v in (x0, y0, x1, y1))
    row = [c for c in cells if c.box[1] - INTO / 2 <= (y0 + y1) / 2 <= c.box[3] + INTO / 2]
    touched = sorted((c for c in row if _reach(piece, c.box) > min(INTO, (x1 - x0) / 2)), key=lambda c: c.box[0])     # a lone 1 is narrow
    if len(touched) > 1:
        widths = [_print_width(level, mask, (c.box[0], box[1], c.box[2], box[3])) for c in touched]
        touched = [c for c, width in zip(touched, widths, strict=True) if width] or touched[:1]
        widths = [width for width in widths if width]
    if not touched:
        return False
    parts = [text]
    if len(touched) > 1:
        parts = cut_at(text, widths) or _cut_as_read(text, [_alone(level, mask, c, box, read) for c in touched])
    if len(parts) != len(touched):
        return False
    for cell, part in zip(touched, parts, strict=True):
        cell.lines.append(((max(box[0], cell.box[0]), box[1], min(box[2], cell.box[2]), box[3]), part))
    return True


def _alone(level: np.ndarray, mask: np.ndarray, cell: Cell, line: Box, read: Read) -> str:
    """What the OCR reads of a line in one cell."""
    part = Cell((cell.box[0], line[1] - INTO // 2, cell.box[2], line[3] + INTO // 2), cell.slot)
    return " ".join(text for _, text in read_alone(level, mask, part, read, 1.5))


def _cut_as_read(text: str, readings: list[str]) -> list[str]:
    """``text`` cut at the spaces that make its parts most like the ``readings`` of the cells; empty when
    a part is not like its cell's."""
    words, parts = text.split(), []
    for k, reading in enumerate(readings[:-1]):
        rest = " ".join(readings[k + 1:])
        most = len(words) - (len(readings) - 1 - k)
        if most < 1:
            return []
        cut = max(range(1, most + 1), key=lambda n: _like(" ".join(words[:n]), reading) + _like(" ".join(words[n:]), rest))
        parts.append(" ".join(words[:cut]))
        words = words[cut:]
    parts.append(" ".join(words))
    return parts if all(_like(a, b) >= LIKE for a, b in zip(parts, readings, strict=True)) else []


def _like(a: str, b: str) -> float:
    return SequenceMatcher(None, a, b, autojunk=False).ratio()


# ---- a table with no rulings to go by --------------------------------------------------------

def _by_lines(level: np.ndarray, area: Box, inside: list[list[Piece]], number: int, read: Read) -> PageTable | None:
    """The table in ``area`` with a row for each printed line that has an amount, and a column where
    amounts stand under each other."""
    first = next(k for k, row in enumerate(inside) if row)
    lines = [[part for piece in row for part in _sign_apart(piece)] for row in inside[first:] if row]
    with_amount = [k for k, row in enumerate(lines) if any(_ends_in_number(p[4]) for p in row)]
    if len(with_amount) < max(2, ENOUGH * (len(lines) - with_amount[0] if with_amount else 0)):     # a table of words
        return None
    mask = rulings(level)
    columns = _columns(area, lines, with_amount, mask)
    placed = []                                 # the cells of each printed line, by column
    over: dict[int, dict[int, int]] = {}        # a heading's line over several columns: from which to which
    for k, row in enumerate(lines):
        top, bottom = round(min(p[1] for p in row)), round(max(p[3] for p in row))
        cells = [Cell((left, top, right, bottom), Slot(0, c, 1, 1)) for c, (left, right) in enumerate(columns)]
        for piece in row:
            reach = [c for c in cells if min(piece[2], c.box[2]) - max(piece[0], c.box[0]) > (c.box[2] - c.box[0]) / 2]
            if len(reach) > 1 and _parted(level, mask, piece) and _place(level, mask, cells, piece, read):
                continue
            if k < with_amount[0] and len(reach) > 1:
                over.setdefault(k, {})[reach[0].slot.col] = reach[-1].slot.col
            elif _amounts_apart(piece[4]):
                if not _place(level, mask, cells, piece, read):
                    return None
                continue
            home = reach[0] if reach else max(cells, key=lambda c: min(piece[2], c.box[2]) - max(piece[0], c.box[0]))
            home.lines.append((tuple(round(v) for v in piece[:4]), piece[4]))
        for cell in cells:                      # one printed line: all of it is level
            cell.lines = [((box[0], top, box[2], bottom), text) for box, text in cell.lines]
        dashes(level, mask, cells)
        placed.append(cells)
    groups = _text_joined(placed, with_amount, mask)
    placed = [[Cell(_around([row[c] for c in group]), Slot(0, g, 1, 1), [ln for c in group for ln in row[c].lines])
               for g, group in enumerate(groups)] for row in placed]
    if len(groups) < 2 or _lost_columns(placed[with_amount[0]:]) or any(
            _words_apart(c) for row in placed[:with_amount[0]] for c, number in zip(row, _numeric(placed, with_amount), strict=True) if number):
        return None
    rows = _rows_of(placed, with_amount, mask, area, bool(over))
    group_of = {c: g for g, group in enumerate(groups) for c in group}
    filled = []
    for r, members in enumerate(rows):
        wide = {group_of[a]: group_of[b] for a, b in over.get(members[0], {}).items()}
        for c, parts in enumerate(zip(*(placed[k] for k in members), strict=True)):
            if any(a < c <= b for a, b in wide.items()):
                continue
            filled.append(Cell(_around(parts), Slot(r, c, 1, wide.get(c, c) - c + 1), [ln for part in parts for ln in part.lines]))
    return _checked(filled, inside[first:], number, first)


def _sign_apart(piece: Piece) -> list[Piece]:
    """An amount read with the minus or nil of the next cell ("13.646.277.700 -") as two pieces."""
    x0, y0, x1, y1, text = piece[:5]
    amount, _, sign = text.rpartition(" ")
    if sign not in ("-", "–") or not _ends_in_number(amount):
        return [piece]
    border = x1 - (y1 - y0) / 2
    return [(x0, y0, border, y1, amount), (border, y0, x1, y1, sign)]


def _parted(level: np.ndarray, mask: np.ndarray, piece: Piece) -> bool:
    """White as wide as the line is high runs through a piece of print: it is of several columns, where
    a heading over them all prints its words together."""
    x0, y0, x1, y1 = (round(v) for v in piece[:4])
    inked = (np.where(mask[y0:y1, x0:x1] > 0, 255, level[y0:y1, x0:x1]) < INK).any(axis=0)
    printed = np.flatnonzero(inked)
    return bool(len(printed)) and int(np.diff(printed).max(initial=0)) > y1 - y0


def _around(cells: Sequence[Cell]) -> Box:
    return (min(c.box[0] for c in cells), min(c.box[1] for c in cells), max(c.box[2] for c in cells), max(c.box[3] for c in cells))


def _columns(area: Box, lines: list[list[Piece]], with_amount: list[int], mask: np.ndarray) -> list[tuple[int, int]]:
    """The left and right of each column: of amounts where they stand under each other, and of words
    where the second words of several lines start. Between two lies the ruling, where one is printed."""
    body = [p for row in lines[with_amount[0]:] for p in row]
    amounts = _with_signs(_under_each_other([p for p in body if len(p[4].split()) == 1 and _ends_in_number(p[4])]),
                          body, [p for row in lines[:with_amount[0]] for p in row])
    words = [p for p in body if not _ends_in_number(p[4])]
    amounts = [(left, right) for left, right in amounts
               if sum(p[0] + LOOSE < right and p[2] - LOOSE > left for p in words) <= STRAY * len(with_amount)]
    upright = _uprights(mask, round(min(p[1] for p in body)), round(max(p[3] for p in body)))
    starts = set()
    for (_, before), (left, _) in pairwise([(area[0] - AROUND, area[0] - AROUND), *amounts]):
        ruled = [x for x in upright if max(before - CLEAR_OF, area[0] + LOOSE) < x <= left + CLEAR_OF]
        after_words = before < area[0] or any(before < (p[0] + p[2]) / 2 < left for p in words)
        starts.add(ruled[-1] if ruled else left - CLEAR_OF if after_words else before + CLEAR_OF)
    for after, before in pairwise([area[0] - AROUND, *(edge for column in amounts for edge in column), area[2] + AROUND]):
        between = [[p for p in row if not _ends_in_number(p[4]) and after <= (p[0] + p[2]) / 2 <= before] for row in lines[with_amount[0]:]]
        later = sorted(p[0] for row in between for p in sorted(row, key=lambda p: p[0])[1:])
        if len(later) >= FEW and later[-1] - later[0] < (before - after) / 4 \
                and not any(p[0] + LOOSE < later[0] < p[2] - LOOSE for row in between for p in row):
            starts.add(later[0] - CLEAR_OF)
        own = sorted(p[0] for row in between for p in row if p[0] > after - LOOSE)
        if len(own) >= FEW and any(after == right for _, right in amounts):        # words after a column of amounts
            starts.add(max(own[0], after) - CLEAR_OF)
    left, right = min(area[0], *(p[0] for p in body)) - AROUND, max(area[2], *(p[2] for p in body)) + AROUND
    words_left = any(p[0] < min(starts, default=right) - LOOSE for p in body)
    borders = [left, *sorted(x for x in starts if x > left)] if words_left else sorted(starts)
    return [(round(a), round(b)) for a, b in pairwise([*borders, right])]


def _uprights(mask: np.ndarray, top: int, bottom: int) -> list[int]:
    """Where a vertical ruling runs along more than half of the lines from ``top`` to ``bottom``."""
    covered = (mask[top:bottom] > 0).mean(axis=0) > 0.5
    return [x for x in range(1, len(covered)) if covered[x] and not covered[x - 1]]


def _with_signs(columns: list[tuple[float, float]], body: list[Piece], heading: list[Piece]) -> list[tuple[float, float]]:
    """``columns`` with each one of dashes alone, which no heading stands over, as one with the next: a
    minus or a nil printed at the left of its cell (UU 18/2023's "-     4.962.971.604")."""
    out: list[tuple[float, float]] = []
    for left, right in reversed(columns):
        printed = [p[4] for p in body if left <= (p[0] + p[2]) / 2 <= right]
        headed = any(left <= (p[0] + p[2]) / 2 <= right for p in heading)
        if out and not headed and all(text in ("-", "–") for text in printed):
            out[-1] = (left, out[-1][1])
        else:
            out.append((left, right))
    return out[::-1]


def _lost_columns(placed: list[list[Cell]]) -> bool:
    """Many lines print words apart from each other in one cell: columns of words that were not told
    apart, as in a list of leases (UU 18/2023 page 1008)."""
    lines = [[cell for cell in row if cell.lines] for row in placed]
    apart = [any(_words_apart(cell) for cell in row) for row in lines if row]
    return sum(apart) > STRAY * len(apart)


def _words_apart(cell: Cell) -> bool:
    pieces = [(box, text) for box, text in sorted(cell.lines) if not MARKER.fullmatch(text) and text not in ("-", "–")]
    return any(b[0] - a[2] > a[3] - a[1] for (a, _), (b, _) in pairwise(pieces))


def _under_each_other(pieces: list[Piece]) -> list[tuple[float, float]]:
    """Where columns of ``pieces`` stand, from left to right: those that lie over each other."""
    columns: list[tuple[float, float]] = []
    for left, right in sorted((p[0], p[2]) for p in pieces):
        if columns and left < columns[-1][1] - min(INTO, (columns[-1][1] - columns[-1][0]) / 2):
            columns[-1] = (columns[-1][0], max(columns[-1][1], right))
        else:
            columns.append((left, right))
    return columns


def _amounts_apart(text: str) -> bool:
    """A piece of print that may belong to several columns: it holds an amount after other words."""
    return any(map(_ends_in_number, text.split()[1:]))


def _text_joined(placed: list[list[Cell]], with_amount: list[int], mask: np.ndarray) -> list[list[int]]:
    """The columns, one of items' markers as one with the words after it, unless a ruling parts them or
    it has a heading of its own ("No")."""
    numeric = _numeric(placed, with_amount)
    groups: list[list[int]] = []
    for c, number in enumerate(numeric):
        before = groups[-1][-1] if groups else None
        if before is not None and not number and not numeric[before]:
            border = [row[c].box for row in placed]
            ruled = np.mean([mask[b[1]:b[3], b[0] - GUTTER:b[0] + GUTTER].any() for b in border]) > 0.5
            markers = all(MARKER.fullmatch(row[before].text) for row in placed[with_amount[0]:] if row[before].text)
            headed = any(row[before].text for row in placed[:with_amount[0]])
            if markers and not headed and not ruled:
                groups[-1].append(c)
                continue
        groups.append([c])
    return groups


def _numeric(placed: list[list[Cell]], with_amount: list[int]) -> list[bool]:
    """Which columns are of numbers, by what most of the lines with an amount print there."""
    columns = [[c.text for c in column if c.text] for column in zip(*(placed[k] for k in with_amount), strict=True)]
    return [sum(map(_ends_in_number, filled)) > len(filled) / 2 for filled in columns]


def _rows_of(placed: list[list[Cell]], with_amount: list[int], mask: np.ndarray, area: Box, apart_above: bool) -> list[list[int]]:
    """The printed lines of each row: one with an amount, and the words that go on above and below it.
    Lines of a heading, which print over the amounts, are one row, or ``apart_above`` one each."""
    middles = [(row[0].box[1] + row[0].box[3]) / 2 for row in placed]

    def ruled(a: int, b: int) -> bool:
        part = mask[round(middles[a]):round(middles[b]), area[0]:area[2]] > 0
        return bool(part.size) and part.any(axis=0).mean() > 0.5

    numeric = _numeric(placed, with_amount)
    heading = max((k for k in range(with_amount[0]) if any(c.lines for c, number in zip(placed[k], numeric, strict=True) if number)),
                  default=-1) + 1
    near = [middles[b] - middles[a] for a, b in pairwise(with_amount) if b - a == 1]
    pitch = np.median(near) if near else 0
    by_rulings = np.mean([ruled(a, b) for a, b in pairwise(with_amount)]) > MOSTLY_RULED
    names = next(c for c, number in enumerate(numeric) if not number) if not all(numeric) else 0
    home = {k: k for k in with_amount}
    for a, b in pairwise(with_amount):          # a name on two lines with one amount level with each
        both = any(x.lines and y.lines for x, y, number in zip(placed[a], placed[b], numeric, strict=True) if number)
        if not both and middles[b] - middles[a] < min(CLOSE * pitch, TWO_LINES) and not ruled(a, b):
            home[b] = home[a]
    for k in range(heading, len(placed)):
        if k in home:
            continue
        nearest = min(with_amount, key=lambda w: abs(middles[w] - middles[k]))
        apart = abs(middles[nearest] - middles[k])
        level = apart < placed[k][0].box[3] - placed[k][0].box[1]       # half over and half under the amount
        together = not ruled(*sorted((k, nearest))) if by_rulings else level or apart < CLOSE * pitch
        alone = any(c.lines for at, c in enumerate(placed[k]) if at != names)      # a note's number: a row of its own
        home[k] = nearest if together and not alone else k
    rows = [[k] for k in range(heading)] if apart_above else [list(range(heading))] if heading else []
    return rows + [[k for k in range(heading, len(placed)) if home[k] == row] for row in sorted(set(home.values()))]


# ---- the rows ------------------------------------------------------------------------------

def _cells_apart(cells: list[Cell]) -> list[Cell]:
    """The cells with each one that reaches over several rows or columns cut into them when its lines
    of print stand in different ones: a ruling between them is not printed, or lost in the black of a
    heading (UU 3/2021's police stood beside the ministry's amount)."""
    columns = {c.slot.col: (c.box[0], c.box[2]) for c in cells if c.slot.colspan == 1}
    rows = {c.slot.row: (c.box[1], c.box[3]) for c in cells if c.slot.rowspan == 1}
    out = []
    for cell in cells:
        row, col, rowspan, colspan = cell.slot
        across, down = range(col, col + colspan), range(row, row + rowspan)
        if len(cell.lines) < 2 or len(across) * len(down) == 1 or any(c not in columns for c in across) or any(r not in rows for r in down):
            out.append(cell)
            continue
        homes = [(_home((box[1] + box[3]) / 2, down, rows), _home((box[0] + box[2]) / 2, across, columns)) for box, _ in cell.lines]
        within = all(len(across) == 1 or (box[0] > columns[c][0] - LOOSE and box[2] < columns[c][1] + LOOSE)
                     for (box, _), (_, c) in zip(cell.lines, homes, strict=True))
        if len(set(homes)) < 2 or not within:
            out.append(cell)
            continue
        out += [Cell((columns[c][0], rows[r][0], columns[c][1], rows[r][1]), Slot(r, c, 1, 1),
                     [line for line, home in zip(cell.lines, homes, strict=True) if home == (r, c)]) for r in down for c in across]
    return out


def _home(middle: float, places: range, edges: dict[int, tuple[int, int]]) -> int:
    return min(places, key=lambda k: abs((edges[k][0] + edges[k][1]) / 2 - middle))


def _rows_apart(cells: list[Cell]) -> list[Cell]:
    """The cells with each row that holds the numbers of several printed rows cut into them: no ruling
    parts those. A line without a number goes to the nearest one that has."""
    out, shift = [], 0
    for row in range(max(c.slot.row + c.slot.rowspan for c in cells)):
        here = [c for c in cells if c.slot.row == row]
        middles = [] if any(c.slot.rowspan > 1 for c in here) else _number_rows(here)
        for cell in here:
            slot = cell.slot._replace(row=row + shift)
            if len(middles) < 2:
                out.append(Cell(cell.box, slot, cell.lines))
                continue
            borders = [cell.box[1], *(round((a + b) / 2) for a, b in pairwise(middles)), cell.box[3]]
            for k, (top, bottom) in enumerate(pairwise(borders)):
                lines = [ln for ln in cell.lines if min(range(len(middles)), key=lambda m: abs(middles[m] - (ln[0][1] + ln[0][3]) / 2)) == k]
                out.append(Cell((cell.box[0], top, cell.box[2], bottom), slot._replace(row=row + shift + k), lines))
        shift += max(len(middles), 1) - 1
    return out


def _number_rows(here: list[Cell]) -> list[float]:
    """The heights of the printed rows in a row of cells, by the column with the most numbers; none when
    that column holds anything else, as a heading does."""
    columns = [sorted((ln[0][1] + ln[0][3]) / 2 for ln in cell.lines) for cell in here
               if cell.lines and all(NUMBER_CELL.fullmatch(text) for _, text in cell.lines)
               and not all(re.fullmatch(r"\(?(?:19|20)\d\d\)?", text) for _, text in cell.lines)
               and any(is_amount(text) or "," in text or "%" in text for _, text in cell.lines)]
    return max(columns, key=len, default=[])
