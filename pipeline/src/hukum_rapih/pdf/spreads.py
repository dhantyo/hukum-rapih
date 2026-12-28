"""Two pages of a regulation printed side by side on one landscape sheet, as regions publish their
gazette (2026-12-28: Perda Kab. Tegal 16/2009, Perda Kab. Tabalong 18/2010). Read across the sheet, each
line of the left page ran on into the right one's ("Pasal 11 Pasal 10 (1) Untuk mewujudkan …")."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Callable

LANDSCAPE = 1.2       # a sheet, or the print on an upright one, at least this much wider than high
BINS = 200            # the sheet's width is looked at in this many strips
MIDDLE = (0.35, 0.65)  # where the gap between the two pages lies, as shares of the width
GAP = 0.01            # least width of the gap, a share of the sheet's (Perda Kab. Wakatobi 3/2010: a scan's fold)
STRAY = 0.01          # share of the words that may touch a strip of the gap (a dot leader, a speck)
HALF_WORDS = 20       # least words of each page
# A wide table can have an empty strip down its middle on page after page (2026-12-28: Perda Kab. Tegal
# 7/2025's 775 sheets of programmes). Printed pages have lines of prose on both halves and few of
# figures. Measured on the first 194 files split: tables have under 0.14 prose on one half, or 0.3 figures
MOST = 0.5            # share of a file's pages with text that must be such sheets
MOSTLY = 0.75         # ... and with this share, LITTLE_PROSE is enough: a budget's pages are part lists
PROSE, LITTLE_PROSE = 0.2, 0.1   # least share of a half's lines that hold PROSE_WORDS words
PROSE_WORDS = 5
FIGURES = 0.3         # most lines that are mostly digits


def gap_of(words: list[tuple], width: float, height: float) -> float | None:
    """Where the gap between two pages on one sheet lies (its middle), None when there is none."""
    if not words or max(width / height, _print_ratio(words)) < LANDSCAPE:
        return None
    width = max(width, max(w[2] for w in words))      # a scan lying on its side is read past its page's width
    touched = [0] * BINS
    for word in words:
        first, last = (min(max(int(x / width * BINS), 0), BINS - 1) for x in (word[0], word[2]))
        for strip in range(first, last + 1):
            touched[strip] += 1
    best = run = 0
    end = 0
    for strip in range(int(MIDDLE[0] * BINS), int(MIDDLE[1] * BINS)):
        run = run + 1 if touched[strip] <= STRAY * len(words) else 0
        if run > best:
            best, end = run, strip + 1
    if best < GAP * BINS:
        return None
    middle = (end - best / 2) / BINS * width
    left, right = halves(words, middle)
    return middle if min(len(left), len(right)) >= HALF_WORDS else None


def _print_ratio(words: list[tuple]) -> float:
    """How much wider than high the printed part of a page is: two pages may be set side by side on the
    upper half of an upright sheet (2026-12-28: Perda Kab. Majalengka 21/2001)."""
    left, top = min(w[0] for w in words), min(w[1] for w in words)
    return (max(w[2] for w in words) - left) / max(max(w[3] for w in words) - top, 1)


def halves(words: list[tuple], middle: float) -> tuple[list[tuple], list[tuple]]:
    """The words of the left page and of the right one."""
    left = [w for w in words if (w[0] + w[2]) / 2 < middle]
    return left, [w for w in words if (w[0] + w[2]) / 2 >= middle]


def gaps(pages: dict[int, tuple[list[tuple], float, float]]) -> dict[int, float]:
    """The gap of each sheet that may hold two pages, by page number. ``pages``: the words, width and
    height of each page."""
    return {n: gap for n, (words, width, height) in pages.items() if (gap := gap_of(words, width, height))}


def hold_pages(sheets: list[tuple[list[str], list[str]]], with_text: int) -> bool:
    """Whether the two halves of a file's ``sheets`` are printed pages, not a table's columns, from
    their lines; ``with_text``: the file's pages that hold text."""
    if not sheets or len(sheets) < MOST * with_text:
        return False
    lefts, rights = ([line for sheet in sheets for line in sheet[side]] for side in (0, 1))
    prose = min(_share(lefts, _is_prose), _share(rights, _is_prose))
    needed = LITTLE_PROSE if len(sheets) >= MOSTLY * with_text else PROSE
    return prose >= needed and _share(lefts + rights, _is_figures) <= FIGURES


def _share(lines: list[str], is_kind: Callable[[str], bool]) -> float:
    return sum(map(is_kind, lines)) / max(len(lines), 1)


def _is_prose(line: str) -> bool:
    return len(WORD_RE.findall(line)) >= PROSE_WORDS


def _is_figures(line: str) -> bool:
    printed = line.replace(" ", "")
    return sum(c.isdigit() for c in printed) > 0.4 * len(printed)


WORD_RE = re.compile(r"[^\W\d_]{2,}")
# a page's own number, alone on its first line: "- 14 -", "7", "- 8 –"
NUMBER_RE = re.compile(r"^\W{0,3}(\d{1,3})\W{0,3}$")


def booklet_order(sheets: list[tuple[int | None, int | None]]) -> list[tuple[int, int]] | None:
    """The pages of sheets laid out to be folded into a booklet, in reading order, as (sheet, half); None
    when the sheets just read on. ``sheets``: the numbers printed on each sheet's two pages. In a
    booklet the two add up to the same on every sheet (2026-12-28: Perda Kab. Bone 26/2009, "-16-" beside
    page 1, "-2-" beside "-15-"); a page without a number has what is left of that sum."""
    sums = Counter(left + right for left, right in sheets if left and right)
    if not sums:
        return None
    total, agree = sums.most_common(1)[0]
    if agree < 2 or agree < MOST * len(sheets):
        return None
    numbered = {}
    for n, (left, right) in enumerate(sheets):
        numbered[n, 0] = left or (total - right if right else 0)
        numbered[n, 1] = right or (total - left if left else 0)
    return sorted(numbered, key=lambda place: (numbered[place], place))
