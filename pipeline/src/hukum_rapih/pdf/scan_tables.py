"""Ruled tables on a scanned page (rule S44): the rulings are found in the page's picture, the page
is cut along them so no line of print crosses a border, and each cell is read on its own.

The stored text of the page is a second, separate reading of it (the whole page at once). A table
is kept only when the two agree on its numbers (``agreed``): a budget with a digit lost would be
worse than the plain lines the page keeps otherwise (2026-12-25: a first try read
"2.998.606.225" as "2.998.606.22").
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from itertools import pairwise, takewhile
from typing import NamedTuple

import cv2
import numpy as np

from .extract import OCR_DPI
from .library_grids import grids
from .tables import (
    PageTable,
    Span,
    agreeing_rows,
    agrees,
    best_row,
    cell_text,
    heading_rows,
    is_amount,
    kept_rows,
    numbers,
    rows_run_together,
)

DPI = OCR_DPI
MIN_CELLS = 6
RULING_THICK = 9         # pixels at DPI a cell's box reaches into the rulings round it
GAP = 70                 # white pixels between cells on the sheet the OCR reads
INK = 140                # darker than this is print
SLIVER = 225             # darker than this is a ruling's sliver, its pale edge too
TRACE = 30               # how much darker than the paper beside it a pale ruling is at least
FAINT_WIDE = 97          # percent of a cell's width that a pale ruling runs over; a line of print stays under it
SHADE = 30               # how much darker than its cell's paper a sliver is at least
MOSTLY = 0.7             # share of the printed rows a column must fill to be told apart by rows
LONG_RULING = 0.2        # share of the page's width a ruling must run to show the page's slant
LEVEL = 4                # pixels; the page is turned when its rulings rise by more over its width
OPEN = 0.15              # share of a table's cells that may lack a ruling on one side
RULING_HALF = 6          # pixels from the middle of a ruling to the cell beside it
RULING_WIDE = 14         # pixels between the edges of two cells beside one ruling, at most
DOT = 8                  # pixels, the widest dot of a dotted line
DOTTED_LONG = 0.15       # share of the page's width a dotted line runs at least
SPECK = 15               # joined dark pixels; fewer are a speck of the scan
SIDE_RULED = 0.8         # share of a cell's side that a ruling must cover
SURE_DIGITS = 4          # of a number that is compared between two readings
OFF, CLEAR = 3, 1        # characters a part of a cut line may differ from its print (bold is wider), and
#                          how many fewer than at the next space
INTO = 12                # pixels a line of print must reach into a cell to be partly in it
MIDDLE = 0.12            # of a cell's size, how far from its middle print meant for all of it stands
ALIGNED = 4              # pixels between the ends of dashes that stand under each other
DASH_LOW = 5             # pixels; the height of a dash hardly wider than high
DASH_WIDE = 45           # pixels; a wider stroke is what is left of a ruling
GLYPHS = 5               # copies of a lone character read as a word
STROKE = re.compile(r"[1IlijJ|!] (\d{1,3}(?:[.,]\d{3})+)")
LOOSE_AMOUNT = re.compile(r"(?<!\d)\d{1,3}(?:[.,:;\s]{1,3}\d{3})+(?!\d)")
AMOUNT = re.compile(r"\d{1,3}(?:[.,]\d{3})+|\d{4,}")
ZEROS = str.maketrans("OoQD", "0000")
BULLETS = ("•", "·", "■", "●", "○")
SYMBOL = re.compile(r"[\sOoQ0•●○◦]+[\d.,]*")   # a circle, as the OCR reads it, beside a number or alone
SYMBOL_TALL = 18         # pixels
SYMBOL_WIDE = 0.88       # of its height; a printed 0 is narrower
ONES = str.maketrans("Il|", "111")
SAME_GLYPH = 0.8         # share of the copies that must be read as one character
ZERO = re.compile(r"[-\s.]*[OoQ0][.\s]*")
LINE_LEVEL = 18          # pixels between the baselines of one printed line

Box = tuple[int, int, int, int]                         # left, top, right, bottom
Lines = list[tuple[Box, str]]                            # lines of print and where they stand
Read = Callable[[np.ndarray], Iterable[tuple[Box, str]]]   # a picture's lines of print


class Sight(NamedTuple):
    """How a page's rulings and cells are looked for."""

    pale: int                # how much darker than the page round it a ruling is at least, of 255
    narrow: float            # shares of the page's width and height a cell is wider and higher than
    low: float


PLAIN = Sight(12, 0.012, 0.006)
KEEN = Sight(5, 0.006, 0.004)    # for hairlines and for columns of two digits, where PLAIN gives no table


class Slot(NamedTuple):
    row: int
    col: int
    rowspan: int
    colspan: int


@dataclass
class Cell:
    box: Box
    slot: Slot
    lines: list[tuple[Box, str]] = field(default_factory=list)   # in page pixels

    @property
    def text(self) -> str:
        return cell_text([" ".join(t for _, t in sorted(line)) for line in _levels(self.lines)])


def _levels(lines: list[tuple[Box, str]]) -> list[list[tuple[Box, str]]]:
    """Pieces of print standing level with each other, top to bottom."""
    out: list[list[tuple[Box, str]]] = []
    for piece in sorted(lines, key=lambda ln: ln[0][1] + ln[0][3]):
        middle = (piece[0][1] + piece[0][3]) / 2
        if out and middle - (out[-1][0][0][1] + out[-1][0][0][3]) / 2 <= LINE_LEVEL:
            out[-1].append(piece)
        else:
            out.append([piece])
    return out


# ---- the rulings ---------------------------------------------------------------------------

def _strokes(gray: np.ndarray, pale: int = PLAIN.pale) -> tuple[np.ndarray, np.ndarray]:
    """The long horizontal and the long vertical strokes of a page, as masks of half its size."""
    small = cv2.resize(gray, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
    height, width = small.shape
    dark = cv2.adaptiveThreshold(small, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 31, pale)
    across = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((1, width // 25), np.uint8))
    down = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((height // 45, 1), np.uint8))
    return cv2.dilate(across, np.ones((3, 15), np.uint8)), cv2.dilate(down, np.ones((15, 3), np.uint8))


def slant(gray: np.ndarray) -> float:
    """How far the horizontal rulings of a page fall in one pixel across; 0 when they are level."""
    across, _ = _strokes(gray)
    _, labels, stats, _ = cv2.connectedComponentsWithStats(across, connectivity=8)
    slopes = []
    for label, (x, y, w, h, _) in enumerate(stats[1:], start=1):
        if w > LONG_RULING * across.shape[1]:
            piece, end = labels[y:y + h, x:x + w] == label, max(w // 20, 1)
            left, right = (np.nonzero(part)[0].mean() for part in (piece[:, :end], piece[:, -end:]))
            slopes.append((right - left) / (w - end))
    slope = float(np.median(slopes)) if slopes else 0.0
    return slope if abs(slope) * gray.shape[1] >= LEVEL else 0.0


def straighten(gray: np.ndarray) -> np.ndarray:
    """The page turned so that its horizontal rulings are level: on a slanted scan the borders of
    one row lie at the height of the next row's, across the page (2026-12-26: Perpres 129/2018 lost
    16 of a page's 17 rows)."""
    slope = slant(gray)
    if not slope:
        return gray
    height, width = gray.shape
    turn = cv2.getRotationMatrix2D((width / 2, height / 2), np.degrees(np.arctan(slope)), 1)
    return cv2.warpAffine(gray, turn, (width, height), flags=cv2.INTER_CUBIC, borderValue=255)


def rulings(gray: np.ndarray, pale: int = PLAIN.pale) -> np.ndarray:
    """The long horizontal and vertical strokes of a page, as a mask of its size."""
    whole = cv2.resize(cv2.bitwise_or(*_strokes(gray, pale)), (gray.shape[1], gray.shape[0]), interpolation=cv2.INTER_NEAREST)
    return cv2.bitwise_or(whole, _dotted(gray))


def _dotted(gray: np.ndarray) -> np.ndarray:
    """The dotted lines that run over a good part of the page, as a mask: the rulings between the
    rows of PP 9/2024's pension tables. A cell's leader dots ("....") are shorter."""
    _, labels, stats, _ = cv2.connectedComponentsWithStats((gray < INK + 40).astype(np.uint8), connectivity=8)
    dots = (stats[:, cv2.CC_STAT_WIDTH] <= DOT) & (stats[:, cv2.CC_STAT_HEIGHT] <= DOT)
    alone = (dots[labels] * 255).astype(np.uint8)
    joined = cv2.morphologyEx(cv2.dilate(alone, np.ones((5, 1), np.uint8)), cv2.MORPH_CLOSE, np.ones((1, 25), np.uint8))
    lines = cv2.morphologyEx(joined, cv2.MORPH_OPEN, np.ones((1, int(gray.shape[1] * DOTTED_LONG)), np.uint8))
    return cv2.dilate(lines, np.ones((5, 21), np.uint8))


def boxes(mask: np.ndarray, sight: Sight = PLAIN) -> list[Box]:
    """The white rectangles the rulings close in, but for a frame round other rectangles."""
    height, width = mask.shape
    found = set()
    for contour in cv2.findContours(255 - mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)[0]:
        x, y, w, h = cv2.boundingRect(contour)
        if w > width * sight.narrow and h > height * sight.low and cv2.contourArea(contour) > 0.7 * w * h:
            found.add((x, y, x + w, y + h))
    return [box for box in found if sum(_holds(box, other) for other in found) < 2]


def with_faint(gray: np.ndarray, mask: np.ndarray, found: list[Box]) -> np.ndarray:
    """``mask`` with the rulings too pale for it that run through a box from side to side: two rows, not
    one (2026-12-28: UU 18/2023's light blue rulings had left four names in one cell)."""
    traced = mask.copy()
    for left, top, right, bottom in found:
        inside = gray[top:bottom, left + 6:right - 6]
        if inside.shape[0] < 4 * RULING_WIDE or not inside.shape[1]:
            continue
        shade = np.percentile(inside, FAINT_WIDE, axis=1)      # paper on a line of print, darker on a ruling
        for y in range(RULING_WIDE, len(shade) - RULING_WIDE):
            if min(shade[y - 5], shade[y + 5]) - shade[y] >= TRACE:
                traced[top + y - 3:top + y + 4, left - 6:right + 6] = 255
    return traced


def _holds(box: Box, other: Box) -> bool:
    area = (box[2] - box[0]) * (box[3] - box[1])
    return ((other[2] - other[0]) * (other[3] - other[1]) < 0.6 * area
            and box[0] < (other[0] + other[2]) / 2 < box[2] and box[1] < (other[1] + other[3]) / 2 < box[3])


def _touching(found: list[Box]) -> list[list[Box]]:
    """The boxes of each table: those within a ruling's width of each other."""
    tables: list[list[Box]] = []
    for box in sorted(found, key=lambda b: (b[1], b[0])):
        near = [t for t in tables if any(box[0] <= b[2] + 30 and b[0] <= box[2] + 30
                                         and box[1] <= b[3] + 30 and b[1] <= box[3] + 30 for b in t)]
        tables = [t for t in tables if t not in near] + [[box, *(b for t in near for b in t)]]
    return [t for t in tables if len(t) >= MIN_CELLS]


def _borders(edges: Iterable[int], apart: float) -> list[float]:
    groups: list[list[int]] = []
    for edge in sorted(edges):
        if groups and edge - groups[-1][-1] <= apart:
            groups[-1].append(edge)
        else:
            groups.append([edge])
    return [sum(g) / len(g) for g in groups]


def grid(table: list[Box], gray: np.ndarray, mask: np.ndarray) -> list[Cell] | None:
    """The table's cells with the rows and columns each spans; None when they do not fill the grid
    once each (two tables run together). A few cells may be open at a gap in a ruling: they stand
    where the other rows and columns have their borders, when no print is near those (2026-12-28: a
    gap at the edge of UU 3/2021's list of land left its 43 rows as lines)."""
    width = mask.shape[1]
    # edges further apart than a ruling is wide but nearer than the narrowest cell are one border
    columns = _borders((x for b in table for x in (b[0], b[2])),
                       max(min(width * 0.012, 0.6 * min(b[2] - b[0] for b in table)), RULING_WIDE))
    lines = _borders((y for b in table for y in (b[1], b[3])),
                     max(min(width * 0.008, 0.6 * min(b[3] - b[1] for b in table)), RULING_WIDE))
    if len(columns) < 3:
        return None

    def near(borders: list[float], edge: int) -> int:
        return min(range(len(borders)), key=lambda k: abs(borders[k] - edge))

    cells, taken = [], Counter()
    for box in sorted(table, key=lambda b: (b[1], b[0])):
        left, top, right, bottom = (near(columns, box[0]), near(lines, box[1]), near(columns, box[2]), near(lines, box[3]))
        if bottom <= top or right <= left:              # two borders taken for one
            return None
        cells.append(Cell(box, Slot(top, left, bottom - top, right - left)))
        taken.update((r, c) for r in range(top, bottom) for c in range(left, right))
    whole = {(r, c) for r in range(len(lines) - 1) for c in range(len(columns) - 1)}
    left_open = 0
    for r, c in sorted(whole - set(taken)):
        box = (int(columns[c]), int(lines[r]), int(columns[c + 1]), int(lines[r + 1]))
        if not _ruled_round(box, mask):
            left_open += 1
            if left_open > OPEN * len(whole) or _print_on_a_side(box, gray, mask):
                return None
        cells.append(Cell((box[0] + 6, box[1] + 6, box[2] - 6, box[3] - 6), Slot(r, c, 1, 1)))
    return cells if max(taken.values(), default=0) == 1 else None


def _ruled_round(box: Box, mask: np.ndarray) -> bool:
    """A ruling runs along each side of ``box``: a cell whose print touches it, say, was not found
    as a white rectangle."""
    left, top, right, bottom = box
    sides = (mask[max(top - 12, 0):top + 12, left:right].any(axis=0), mask[bottom - 12:bottom + 12, left:right].any(axis=0),
             mask[top:bottom, max(left - 12, 0):left + 12].any(axis=1), mask[top:bottom, right - 12:right + 12].any(axis=1))
    return all(side.size and side.mean() >= SIDE_RULED for side in sides)


def _print_on_a_side(box: Box, gray: np.ndarray, mask: np.ndarray) -> bool:
    """Print runs over a side of ``box`` or stands against it, where a ruling should be."""
    clear = np.where(mask > 0, 255, gray)
    left, top, right, bottom = box
    sides = (clear[max(top - 3, 0):top + 3, left:right], clear[bottom - 3:bottom + 3, left:right],
             clear[top + 6:bottom - 6, max(left - 6, 0):left + 6], clear[top + 6:bottom - 6, right - 3:right + 6])
    return any(_printed(side) for side in sides)


# ---- reading the cells ---------------------------------------------------------------------

def _print_of(gray: np.ndarray, mask: np.ndarray, box: Box) -> np.ndarray:
    """A cell's picture with the rulings round it painted white; a digit printed against a
    ruling keeps what stands clear of it. A sliver the mask leaves of a ruling at the cell's side is
    white too (2026-12-26: Perpres 76/2023 had "1 320.434.742", printed "320.434.742")."""
    left, top = max(box[0] - RULING_THICK, 0), max(box[1] - RULING_THICK, 0)
    area = np.s_[top:box[3] + RULING_THICK, left:box[2] + RULING_THICK]
    picture = gray[area].copy()
    picture[mask[area] > 0] = 255
    if not picture.size:
        return picture
    paper = int(np.median(picture))         # grey in a shaded cell
    darker = picture < min(SLIVER, paper - SHADE)
    _, labels, stats, _ = cv2.connectedComponentsWithStats(darker.astype(np.uint8), connectivity=8)
    slivers = [n for n, (x, _, w, _, _) in enumerate(stats) if n and (x + w <= RULING_THICK or x >= picture.shape[1] - RULING_THICK)]
    picture[np.isin(labels, slivers)] = paper
    return picture


def _printed(picture: np.ndarray) -> list[tuple[int, int, int, int]]:
    """The joined pieces of print of a cell's picture, as (left, top, width, height), specks left out."""
    if not picture.size:                    # a cell narrower than its rulings
        return []
    _, _, stats, _ = cv2.connectedComponentsWithStats((picture < INK).astype(np.uint8), connectivity=8)
    return [(int(x), int(y), int(w), int(h)) for x, y, w, h, area in stats[1:] if area >= SPECK]


def read_cells(gray: np.ndarray, mask: np.ndarray, cells: list[Cell], read: Read) -> None:
    """Fill the cells' ``lines``: every cell laid on one white sheet, ``GAP`` apart, read at once."""
    prints = [_print_of(gray, mask, cell.box) for cell in cells]
    left, top = min(c.box[0] for c in cells), min(c.box[1] for c in cells)
    places = [(c.box[0] - left + GAP * (c.slot.col + 1), c.box[1] - top + GAP * (c.slot.row + 1)) for c in cells]
    sheet = np.full((max(y + p.shape[0] for (_, y), p in zip(places, prints, strict=True)) + GAP,
                     max(x + p.shape[1] for (x, _), p in zip(places, prints, strict=True)) + GAP), 255, np.uint8)
    for (x, y), picture in zip(places, prints, strict=True):
        sheet[y:y + picture.shape[0], x:x + picture.shape[1]] = picture
    for box, text in read(sheet):
        middle = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
        for cell, (x, y), picture in zip(cells, places, prints, strict=True):
            if x - 9 <= middle[0] <= x + picture.shape[1] + 9 and y - 9 <= middle[1] <= y + picture.shape[0] + 9:
                dx, dy = cell.box[0] - RULING_THICK - x, cell.box[1] - RULING_THICK - y
                cell.lines.append(((box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy), text.strip()))
                break


def place_lines(gray: np.ndarray, mask: np.ndarray, cells: list[Cell], page: Lines, read: Read) -> bool:
    """Fill the cells' ``lines`` with the ``page``'s lines of print. One that runs on into other cells
    is cut at their borders, or read again in each: False when that gives other numbers (2026-12-28:
    UU 3/2021 had amounts one column too far)."""
    for box, text in page:
        text = text.strip()
        touched = sorted((c for c in cells if min(box[2], c.box[2]) - max(box[0], c.box[0]) > INTO
                          and c.box[1] <= (box[1] + box[3]) / 2 < c.box[3]), key=lambda c: c.box[0])
        widths = [_print_width(gray, mask, (c.box[0], box[1], c.box[2], box[3])) for c in touched]
        touched = [c for c, width in zip(touched, widths, strict=True) if width] or touched[:1]
        parts = cut_at(text, [width for width in widths if width]) if len(touched) > 1 else [text]
        if parts:
            for cell, part in zip(touched, parts, strict=False):
                cell.lines.append(((max(box[0], cell.box[0]), box[1], min(box[2], cell.box[2]), box[3]), part))
            continue
        alone = [read_alone(gray, mask, Cell((c.box[0], box[1] - LINE_LEVEL // 2, c.box[2], box[3] + LINE_LEVEL // 2), c.slot),
                            read, 1.5) for c in touched]
        if re.sub(r"\D", "", text) != re.sub(r"\D", "", "".join(line for lines in alone for _, line in lines)):
            return False
        for cell, lines in zip(touched, alone, strict=True):
            cell.lines += lines
    return True


def _print_width(gray: np.ndarray, mask: np.ndarray, box: Box) -> int:
    """How wide the print in ``box`` runs, its rulings left out."""
    pieces = _printed(_print_of(gray, mask, box))
    return max(x + w for x, _, w, _ in pieces) - min(x for x, *_ in pieces) if pieces else 0


def _read_differently(gray: np.ndarray, mask: np.ndarray, cells: list[Cell], read: Read) -> bool:
    """A number of as many digits comes out otherwise when its cell is read by itself: on a blurred
    page neither reading is sure (2026-12-28: UU 3/2021 had "1.960.224.070.627", printed
    "3.960.224.870.627"). A shorter one lost a digit that touches a ruling, which says nothing."""
    again = [Cell(cell.box, cell.slot) for cell in cells]
    read_cells(gray, mask, again, read)
    pairs = [(re.sub(r"\D", "", a.text), re.sub(r"\D", "", b.text)) for a, b in zip(cells, again, strict=True)]
    return any(a != b and len(a) == len(b) >= SURE_DIGITS for a, b in pairs)


def cut_at(text: str, widths: list[int]) -> list[str]:
    """``text`` cut at the spaces that leave each cell as much of it as it has print, of ``widths``;
    empty when no space fits (2026-12-28: UU 3/2021's "74 LK PLN 13" belongs to two cells)."""
    letter = sum(widths) / max(len(text) - len(widths) + 1, 1)
    parts, rest = [], text
    for width in widths[:-1]:
        spaces = sorted((abs(k - width / letter), k) for k, ch in enumerate(rest) if ch == " ")
        if not spaces or spaces[0][0] > OFF or (len(spaces) > 1 and spaces[1][0] - spaces[0][0] < CLEAR):
            return []
        at = spaces[0][1]
        parts.append(rest[:at].strip())
        rest = rest[at + 1:]
    return [*parts, rest.strip()]


def read_alone(gray: np.ndarray, mask: np.ndarray, cell: Cell, read: Read, scale: float) -> list[tuple[Box, str]]:
    """A cell read once more by itself, ``scale`` times its size; its lines in page pixels."""
    picture = cv2.resize(_print_of(gray, mask, cell.box), None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    picture = cv2.copyMakeBorder(picture, GAP, GAP, GAP, GAP, cv2.BORDER_CONSTANT, value=255)
    left, top = cell.box[0] - RULING_THICK, cell.box[1] - RULING_THICK
    return [(tuple(int((v - GAP) / scale) + o for v, o in zip(box, (left, top, left, top), strict=True)), text.strip())
            for box, text in read(picture)]


def read_glyph(gray: np.ndarray, mask: np.ndarray, cell: Cell, read: Read) -> list[tuple[Box, str]]:
    """The one character printed in a cell, too small a print for the OCR to find: a dash by its
    shape, another ("0" in most cells of a budget) laid side by side ``GLYPHS`` times and read as a
    word of that character."""
    picture = _print_of(gray, mask, cell.box)
    pieces = _printed(picture)
    if not pieces:
        return []
    left, top = min(p[0] for p in pieces), min(p[1] for p in pieces)
    right, bottom = max(p[0] + p[2] for p in pieces), max(p[1] + p[3] for p in pieces)
    width, height = right - left, bottom - top
    x, y = cell.box[0] - RULING_THICK + left, cell.box[1] - RULING_THICK + top
    box = (x, y, x + width, y + height)
    if len(pieces) == 1 and 2 * height <= width <= DASH_WIDE:
        return [(box, "-")]
    if width > 1.5 * height:                            # more than one character
        return []
    glyph = np.where(picture[top:bottom, left:right] < INK, picture[top:bottom, left:right], 255).astype(np.uint8)
    tile = cv2.copyMakeBorder(glyph, GAP, GAP, 3, 3, cv2.BORDER_CONSTANT, value=255)
    word = cv2.copyMakeBorder(np.hstack([tile] * GLYPHS), 0, 0, GAP, GAP, cv2.BORDER_CONSTANT, value=255)
    text = "".join(ch for _, line in read(word) for ch in line if ch.isalnum() or ch == "|").translate(ZEROS)
    if "1" in text:
        text = text.translate(ONES)
    character, count = (Counter(text).most_common(1) or [("", 0)])[0]
    return [(box, character)] if count >= max(GLYPHS - 1, SAME_GLYPH * len(text)) else []


# ---- the two readings ----------------------------------------------------------------------

def text_of(cells: list[Cell]) -> str:
    return " ".join(cell.text for cell in cells)


def settle(cells: list[Cell], stored: str, again: Callable[[Cell], list[tuple[Box, str]]]) -> None:
    """A cell with a number the stored text lacks is read ``again``, and takes that third reading
    when it is the stored text's."""
    for cell in cells:
        extra, missing = numbers(text_of(cells)) - numbers(stored), numbers(stored) - numbers(text_of(cells))
        if numbers(cell.text) & extra:
            third = again(cell)
            anew = numbers(" ".join(text for _, text in third))
            if anew & missing and not anew & extra:
                cell.lines = third


# ---- the table -----------------------------------------------------------------------------

def without_stroke(lines: list[tuple[Box, str]], stored: str) -> list[tuple[Box, str]]:
    """A cell's lines without a stroke of its ruling read as a character before its one amount, which
    the ``stored`` reading prints alone (2026-12-28: UU 3/2021 had "I 109,552,199,901,723")."""
    found = STROKE.fullmatch(" ".join(text for _, text in lines))
    if not found or found[0] in stored or found[1] not in stored:
        return lines
    return [(box, found[1]) for box, text in lines if found[1] in text]


def separators(text: str, stored: str) -> str:
    """``text``, a cell without words, with the thousands of its amounts set apart as printed: the
    scan's "2 213.700" or "2.940:000" is the amount the stored reading has in full, or takes its own
    other separator (a clear machine misread; 2026-12-25: PP 18/2019)."""
    if re.search(r"[A-Za-z]", text.replace("s.d", "")):
        return text
    full = {re.sub(r"\D", "", n): n for n in AMOUNT.findall(stored) if not n.isdigit()}

    def amount(found: re.Match) -> str:
        groups = re.split(r"\D+", found[0])
        printed = [mark for mark in re.findall(r"\D+", found[0]) if mark in (".", ",")]
        if len(printed) == len(groups) - 1:
            return found[0]
        return full.get("".join(groups)) or (printed[0].join(groups) if printed else found[0])

    return LOOSE_AMOUNT.sub(amount, text)


def zeros(cells: list[Cell]) -> None:
    """"O" alone in a cell of a table with numbers is a misread 0 (a clear machine misread)."""
    for cell in cells:
        if len(cell.lines) == 1 and ZERO.fullmatch(cell.text):
            cell.lines = [(cell.lines[0][0], "0")]


Look = Callable[[Cell], list[tuple[Box, str]] | None]     # a cell's print, None when it cannot be read


def unmerge(cells: list[Cell], gray: np.ndarray, mask: np.ndarray, look: Look) -> list[Cell] | None:
    """The cells with each one that reaches over several rows only for a gap in the ruling between them
    cut at those rows: one of numbers, or a heading with the amount of the row under it (2026-12-25: PP 9/2024 had "556.800 564.600" on one row;
    2026-12-26: Perpres 104/2021 the next row's "787.602", the dash of its own row unread;
    2026-12-28: UU 18/2023 "TA 2022 (Audited) 22.000.000.000"). at the middle of the
    rows it stands over is meant for them all. None when the print of a row cannot be read."""
    tops = {c.slot.row: c.box[1] for c in cells}
    out = []
    for cell in cells:
        starts = [tops.get(cell.slot.row + k) for k in range(cell.slot.rowspan)]
        if len(starts) < 2 or None in starts or not (
                only_numbers(cell.text) or _amount_under_text(cell) or _names_each_row(cell, starts, cells)):
            out.append(cell)
            continue
        parts = [Cell((cell.box[0], top, cell.box[2], bottom), cell.slot._replace(row=cell.slot.row + k, rowspan=1),
                      [ln for ln in cell.lines if top <= (ln[0][1] + ln[0][3]) / 2 < bottom])
                 for k, (top, bottom) in enumerate(pairwise([*starts, cell.box[3]]))]
        pieces = _printed(_print_of(gray, mask, cell.box))
        borders = [part.box[1] - cell.box[1] + RULING_THICK for part in parts[1:]]
        if _stands_over(pieces, 1, borders, cell.box[3] - cell.box[1]):
            out.append(cell)
            continue
        for part in parts:
            if not part.lines:
                part.lines = look(Cell(_within(part.box), part.slot))
            if part.lines is None:
                return None
        out += parts
    return out


def _names_each_row(cell: Cell, starts: list[int], cells: list[Cell]) -> bool:
    """The cell has print for each row it reaches over, level with an amount of that row: names run
    together for a gap in their ruling (2027-01-01: Perpres 104/2021 had "Kab. Mimika Kab. Nabire").
    The name of a merged cell stands in its middle, level with none or one."""
    for k, (top, bottom) in enumerate(pairwise([*starts, cell.box[3]])):
        names = [box for box, _ in cell.lines if top <= (box[1] + box[3]) / 2 < bottom]
        amounts = [(box[1] + box[3]) / 2 for other in cells if other.slot.row == cell.slot.row + k and other.slot.rowspan == 1
                   for box, text in other.lines if is_amount(text)]
        if not names or not amounts:
            return False
        levels = ((names[0][1] + names[0][3]) / 2, (min(b[1] for b in names) + max(b[3] for b in names)) / 2)
        if not any(abs(level - amount) <= LINE_LEVEL / 2 for level in levels for amount in amounts):
            return False
    return True


def _amount_under_text(cell: Cell) -> bool:
    """Text and, on the lines under it, nothing but amounts."""
    lines = [" ".join(text for _, text in line) for line in _levels(cell.lines)]
    words = list(takewhile(lambda text: not only_numbers(text), lines))
    return 0 < len(words) < len(lines) and all(map(is_amount, lines[len(words):]))


def only_numbers(text: str) -> bool:
    return bool(text) and not re.search(r"[A-Za-z]", text.replace("s.d", ""))


def _stands_over(pieces: list[tuple[int, int, int, int]], axis: int, borders: list[int], size: int) -> bool:
    """The print of a cell is one piece of text for all the rows (``axis`` 1) or columns (0) it
    reaches over: it crosses a border between them, or stands at the cell's middle."""
    if not pieces:
        return True
    start, end = min(p[axis] for p in pieces), max(p[axis] + p[axis + 2] for p in pieces)
    crosses = any(p[axis] < b - RULING_THICK and p[axis] + p[axis + 2] > b + RULING_THICK for p in pieces for b in borders)
    alone = sum(start < b < end for b in borders) == 0        # nothing printed on both sides of a border
    return crosses or (alone and abs((start + end) / 2 - RULING_THICK - size / 2) < MIDDLE * size)


def split_columns(cells: list[Cell], gray: np.ndarray, mask: np.ndarray, read: Read) -> list[Cell]:
    """The cells with each one that reaches over several columns only for a gap in the ruling between
    them cut there and read again: it holds a digit, prints in at least two of the columns or a
    number in one, and no print crosses the border the other rows have (2026-12-25: PP 18/2019 had
    "2 1.560.801 s.d. 1.574.500" in one cell)."""
    lefts = {c.slot.col: c.box[0] for c in cells}
    out = []
    for cell in cells:
        parts = _columns_of(cell, lefts)
        printed = [part for part in parts if _printed(_print_of(gray, mask, part.box))]
        borders = [part.box[0] - cell.box[0] for part in parts[1:]]
        one = _stands_over(_printed(_print_of(gray, mask, cell.box)), 0, borders, cell.box[2] - cell.box[0])
        apart = len(printed) >= 2 or (len(printed) == 1 and only_numbers(cell.text))
        if one or not apart or not any(ch.isdigit() for ch in cell.text):
            out.append(cell)
            continue
        for part in printed:
            part.lines = read_alone(gray, mask, part, read, 1.5) or read_glyph(gray, mask, part, read)
        out += parts
    return out


def _columns_of(cell: Cell, lefts: dict[int, int]) -> list[Cell]:
    """The part of ``cell`` in each column it reaches over; none when it stands in one."""
    columns = range(cell.slot.col, cell.slot.col + cell.slot.colspan)
    if len(columns) < 2 or any(k not in lefts for k in columns):
        return []
    borders = [cell.box[0], *(lefts[k] for k in columns[1:]), cell.box[2] + 2 * RULING_THICK]
    return [Cell((left, cell.box[1], right - 2 * RULING_THICK, cell.box[3]), cell.slot._replace(col=k, colspan=1))
            for k, (left, right) in zip(columns, pairwise(borders), strict=True)]


def has_symbol(gray: np.ndarray, mask: np.ndarray, cell: Cell) -> bool:
    """The cell holds a mark that is no character, such as a status circle in a colour the text
    cannot show (2026-12-25: Perpres 115/2021's were read as "0")."""
    if cell.text in BULLETS:
        return True
    if not SYMBOL.fullmatch(cell.text):
        return False
    pieces = _printed(_print_of(gray, mask, cell.box))
    return any(h >= SYMBOL_TALL and w >= SYMBOL_WIDE * h for _, _, w, h in pieces)


def dashes(gray: np.ndarray, mask: np.ndarray, cells: list[Cell]) -> None:
    """A dash read as a bullet, or too small to be read, is a dash, by its shape. A dash of a few
    pixels has a dot's proportions, so it needs a number or a dash above or below it (2026-12-28:
    UU 3/2021 and UU 18/2023 print dashes 5 pixels wide)."""
    small = []
    for cell in cells:
        pieces = _printed(_print_of(gray, mask, cell.box)) if not cell.text or cell.text in BULLETS else []
        if len(pieces) != 1:
            continue
        x, y, w, h = pieces[0]
        left, top = cell.box[0] - RULING_THICK + x, cell.box[1] - RULING_THICK + y
        dash = [((left, top, left + w, top + h), "-")]
        if 2 * h <= w <= DASH_WIDE:
            cell.lines = dash
        elif h < w and h <= DASH_LOW:
            small.append((cell, dash))
    amounts = {c.slot.col for c in cells if c.text == "-" or only_numbers(c.text)}
    for cell, dash in small:
        if cell.slot.col in amounts or sum(c.slot.col == cell.slot.col for c, _ in small) > 1:
            cell.lines = dash
    _faint_dashes(gray, mask, [c for c in cells if not c.lines])


def _faint_dashes(gray: np.ndarray, mask: np.ndarray, blank: list[Cell]) -> None:
    """Marks as small as a scan's specks are dashes when three or more of a column's cells hold one
    each and they stand under each other (2026-12-28: UU 18/2023 prints some 5 by 2 pixels)."""
    marks: dict[int, list[tuple[int, Cell, Box]]] = {}
    for cell in blank:
        picture = _print_of(gray, mask, cell.box)
        if not picture.size:
            continue
        _, _, stats, _ = cv2.connectedComponentsWithStats((picture < INK).astype(np.uint8), connectivity=8)
        if len(stats) == 2 and stats[1][2] >= 1.5 * stats[1][3]:
            x, y, w, h = (int(v) for v in stats[1][:4])
            left, top = cell.box[0] - RULING_THICK + x, cell.box[1] - RULING_THICK + y
            marks.setdefault(cell.slot.col, []).append((left + w, cell, (left, top, left + w, top + h)))
    for column in marks.values():
        for right, cell, box in column:
            if sum(abs(other - right) <= ALIGNED for other, _, _ in column) >= 3:
                cell.lines = [(box, "-")]


def split_rows(cells: list[Cell], look: Callable[[Cell], list[tuple[Box, str]] | None]) -> list[Cell] | None:
    """The cells with each ruled row that holds several printed rows cut into them (2026-12-25: PP
    18/2019 rules only round its ten pension rows). A place left empty is looked at again on its
    own (``look``: its print, None when it cannot be read), as the OCR misses a lone digit. None
    when such a place cannot be read, or the numbers of several rows stay run together."""
    out, shift = [], 0
    for row in range(max(c.slot.row + c.slot.rowspan for c in cells)):
        here = [c for c in cells if c.slot.row == row]
        levels = _printed_rows(here)
        for cell in here:
            slot = cell.slot._replace(row=row + shift)
            if levels is None:
                out.append(Cell(cell.box, slot, cell.lines))
                continue
            for k, (top, bottom) in enumerate(levels):
                part = Cell((cell.box[0], top, cell.box[2], bottom), slot._replace(row=row + shift + k),
                            [ln for ln in cell.lines if top <= (ln[0][1] + ln[0][3]) / 2 < bottom])
                if not part.lines and (seen := look(part)) is None:
                    return None
                part.lines = part.lines or seen
                out.append(part)
        shift += len(levels or [0]) - 1
    return None if _run_together(out) else out


def _printed_rows(here: list[Cell]) -> list[tuple[int, int]] | None:
    """The top and bottom of each printed row in the ruled row ``here``, when at least two columns
    print a number on (nearly) all of its lines and no column runs on without one."""
    levels = _levels([line for cell in here for line in cell.lines])
    filled = [_levels(c.lines) for c in here if c.lines]
    if len(levels) < 2 or len(filled) < 2 or any(c.slot.rowspan > 1 for c in here) or not all(
            len(column) >= MOSTLY * len(levels) and all(any(ch.isdigit() for _, t in line for ch in t) for line in column)
            for column in filled):
        return None
    middles = [sum(b[1] + b[3] for b, _ in level) / (2 * len(level)) for level in levels]
    between = [int((a + b) / 2) for a, b in pairwise(middles)]
    box = here[0].box
    return list(pairwise([box[1], *between, box[3]]))


def _run_together(cells: list[Cell]) -> bool:
    """A cell holds the amounts of several rows, one under the other or side by side, or a heading and
    the amount under it: rows not told apart (2026-12-25: Perpres 129/2018 had "1.440.553.463
    1.200.000.000" beside two names; 2026-12-28: UU 18/2023's coloured tables have no rulings
    between their rows)."""
    return any(_amount_under_text(cell) or rows_run_together(cell.text)
               or sum(bool(AMOUNT.fullmatch(" ".join(text for _, text in line).strip("()"))) for line in _levels(cell.lines)) > 1
               for cell in cells)


def _stored_range(cells: list[Cell], stored: list[list[str]]) -> tuple[int, int]:
    printed = _levels([line for cell in cells for line in cell.lines])
    words = [" ".join(t for _, t in level).split() for level in (printed[0], printed[-1])]
    first = best_row(words[0], stored, 0, 0)
    return first, best_row(words[1], stored, first, first + len(printed) - 1)


def read_table(gray: np.ndarray, mask: np.ndarray, cells: list[Cell], stored: list[str],
               read: Read, page: Lines | None = None) -> tuple[tuple[int, int], list[Cell]] | None:
    """The stored rows the table of ``cells`` stands for and its cells, filled with the ``page``'s
    lines or, without them, read one by one; None when they do not agree with the stored rows."""
    if page is None:
        read_cells(gray, mask, cells, read)
    elif not place_lines(gray, mask, cells, page, read) or _read_differently(gray, mask, cells, read):
        return None
    def look(cell: Cell) -> list[tuple[Box, str]] | None:
        """What an empty cell prints: nothing, or its print read alone; None when that fails."""
        if not _printed(_print_of(gray, mask, cell.box)):
            return []
        return read_alone(gray, mask, cell, read, 1.5) or read_glyph(gray, mask, cell, read) or None

    for cell in cells:
        if not cell.lines and (seen := look(cell)):
            cell.lines = seen
    dashes(gray, mask, cells)
    cells = split_columns(cells, gray, mask, read)
    if any(has_symbol(gray, mask, cell) for cell in cells):
        return None
    if not any(cell.lines for cell in cells):
        return None
    at = _stored_range(cells, [row.split() for row in stored])
    if agreeing_rows(text_of(cells), stored, at) is None:
        settle(cells, " ".join(stored[at[0]:at[1] + 1]), lambda c: read_alone(gray, mask, c, read, 1.5))
    found = agreeing_rows(text_of(cells), stored, at)
    unread = any(not c.lines and _printed(_print_of(gray, mask, c.box)) for c in cells)
    if found is None or unread:
        return None
    zeros(cells)
    second = " ".join(stored[found[0]:found[1] + 1])
    for cell in cells:
        cell.lines = [(box, separators(text, second)) for box, text in without_stroke(cell.lines, second)]
    apart = unmerge(cells, gray, mask, look)
    rows = split_rows(apart, lambda c: look(Cell(_within(c.box), c.slot))) if apart else None
    return (found, rows) if rows else None


def _within(box: Box) -> Box:
    """A part of a cell drawn in by what ``_print_of`` adds round a box: its neighbours' print
    stays out."""
    return box[0], box[1] + RULING_THICK, box[2], box[3] - RULING_THICK


def read_scan(gray: np.ndarray, stored: list[str], number: int, read: Read) -> list[PageTable]:
    """The ruled tables of the scanned page ``number``, whose picture at ``DPI`` is ``gray``, that
    agree with its ``stored`` rows. Grids come from img2table and from the rulings found here; of two
    tables for the same rows the one that tells more cells apart is kept, as a ruling one of them
    misses runs two rows together (a dotted one, a gap)."""
    if not stored:
        return []
    level = straighten(gray)
    page = [(tuple(round(v) for v in box), text) for box, text in read(level)]      # the OCR gives fractions
    # on a slanted page the stored rows run pieces of neighbouring lines together
    printed = stored if level is gray else [" ".join(t for _, t in sorted(line)) for line in _levels(page)]

    def tried(cells: list[Cell], mask: np.ndarray, lines: Lines | None) -> PageTable | None:
        got = read_table(level, mask, [Cell(c.box, c.slot) for c in cells], stored, read, lines)
        if got is None:
            return None
        (first, last), filled = got
        table = page_table(filled, number, first, last)
        return table if agrees(table, stored[first:last + 1], printed) else None

    passed: list[PageTable | None] = []
    for sight in (PLAIN, KEEN):
        mask = rulings(level, sight.pale)
        mask = with_faint(level, mask, boxes(mask, sight))
        own = [tried(cells, mask, None) if (cells := grid(table, level, mask)) else None
               for table in _touching(boxes(mask, sight))]
        passed += own
        if own and all(own):
            break
    mask = rulings(level)
    library = [[Cell(_inset(box), Slot(*place)) for box, place in found] for found in grids(level) if len(found) >= MIN_CELLS]
    passed += [tried(cells, mask, page) or tried(cells, mask, None) for cells in library]
    return sorted(_finest([table for table in passed if table]), key=lambda t: t.first)


def _finest(tables: list[PageTable]) -> list[PageTable]:
    """Of the tables that stand for the same stored rows, the one with the most filled cells."""
    kept: list[PageTable] = []
    for table in sorted(tables, key=lambda t: -sum(bool(cell) for row in t.rows for cell in row)):
        if not any(table.first <= other.last and other.first <= table.last for other in kept):
            kept.append(table)
    return kept


def _inset(box: Box) -> Box:
    """A cell of img2table's, which reaches to the middle of its rulings, without them."""
    return box[0] + RULING_HALF, box[1] + RULING_HALF, box[2] - RULING_HALF, box[3] - RULING_HALF


def page_table(cells: list[Cell], number: int, first: int, last: int) -> PageTable:
    rows = [[""] * max(c.slot.col + c.slot.colspan for c in cells)
            for _ in range(max(c.slot.row + c.slot.rowspan for c in cells))]
    for cell in cells:
        rows[cell.slot.row][cell.slot.col] = cell.text
    spans = [Span(row=s.row, col=s.col, rows=s.rowspan, cols=s.colspan)
             for s in (c.slot for c in cells) if s.rowspan > 1 or s.colspan > 1]
    rows, spans = kept_rows(rows, spans)
    return PageTable(page=number, first=first, last=last, header=heading_rows(rows, spans), rows=rows, spans=spans)
