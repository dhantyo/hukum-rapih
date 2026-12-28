"""Two pages of a regulation printed side by side on one landscape sheet, as regions publish their
gazette (2026-12-28: Perda Kab. Tegal 16/2009, Perda Kab. Tabalong 18/2010). Read across the sheet, each
line of the left page ran on into the right one's ("Pasal 11 Pasal 10 (1) Untuk mewujudkan …")."""

from __future__ import annotations

import re
from collections import Counter

LANDSCAPE = 1.2       # a sheet at least this much wider than high
BINS = 200            # the sheet's width is looked at in this many strips
MIDDLE = (0.35, 0.65)  # where the gap between the two pages lies, as shares of the width
GAP = 0.03            # least width of the gap, a share of the sheet's
STRAY = 0.01          # share of the words that may touch a strip of the gap (a dot leader, a speck)
HALF_WORDS = 20       # least words of each page
MOST = 0.5            # share of a file's pages with text that must be such sheets: a wide table is not


def gap_of(words: list[tuple], width: float, height: float) -> float | None:
    """Where the gap between two pages on one sheet lies (its middle), None when there is none."""
    if width < LANDSCAPE * height:
        return None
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


def halves(words: list[tuple], middle: float) -> tuple[list[tuple], list[tuple]]:
    """The words of the left page and of the right one."""
    left = [w for w in words if (w[0] + w[2]) / 2 < middle]
    return left, [w for w in words if (w[0] + w[2]) / 2 >= middle]


def gaps(pages: dict[int, tuple[list[tuple], float, float]]) -> dict[int, float]:
    """The gap of each sheet that holds two pages, by page number: none unless most pages with text
    are such sheets. ``pages``: the words, width and height of each page."""
    found = {n: gap for n, (words, width, height) in pages.items() if (gap := gap_of(words, width, height))}
    with_text = sum(len(words) >= HALF_WORDS for words, _, _ in pages.values())
    return found if len(found) >= MOST * with_text else {}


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
