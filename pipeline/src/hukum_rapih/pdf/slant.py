"""How far a scanned page is turned, from where its print stands. On a slanted page the pieces of
one printed line lie at the height of its neighbours' across the page, and joined by height they
make lines of two rows (2026-12-26: Perpres 129/2018 had amounts beside another region's name)."""

from __future__ import annotations

from itertools import combinations

STEEPEST = 0.03          # points a line rises in one point across; scans are turned less
STEP = 0.0005
LEVEL = 1.5              # points between the middles of two pieces on one line
APART = 0.05             # share of the page's width between two pieces that can show its slant
RISE = 2                 # points over the page's width; less leaves the lines as they are
CLEARER, MORE = 1.2, 4   # a slant must level this many times, and this much, more than none

Words = list[tuple]                                     # (x0, y0, x1, y1, text, ...)


def slope_of(words: Words, width: float) -> float:
    """The slope at which most pieces of print stand level with another; 0 when that is not
    clearly better than taking the page as straight."""
    middles = [((w[0] + w[2]) / 2, (w[1] + w[3]) / 2) for w in words if w[4].strip()]
    steps = round(STEEPEST / STEP)
    levelled = [0.0] * (2 * steps + 1)                  # by slope, how near to level the pairs stand
    for (x, y), (other_x, other_y) in combinations(middles, 2):
        across = abs(other_x - x)
        if across <= APART * width:
            continue
        rise = other_y - y if other_x > x else y - other_y
        first = max(int((rise - LEVEL) / across / STEP), -steps)
        last = min(int((rise + LEVEL) / across / STEP) + 1, steps)
        for step in range(first, last + 1):
            levelled[step + steps] += max(1 - abs(rise - step * STEP * across) / LEVEL, 0)
    best = max(range(-steps, steps + 1), key=lambda step: (levelled[step + steps], -abs(step)))
    clear = levelled[best + steps] > CLEARER * levelled[steps] + MORE
    return best * STEP if clear and abs(best * STEP) * width > RISE else 0.0
