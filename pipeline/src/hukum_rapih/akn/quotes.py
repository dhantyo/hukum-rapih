"""The wording an amending law quotes, in a stored Bluebell text: a QUOTE block under the change
that brings it (rule S42 in docs/parser-rules.md)."""

from __future__ import annotations

QUOTE = "QUOTE"


def drop_quotes(text: str) -> str:
    """``text`` without its QUOTE blocks: the amending law's own pasal and words, not those of the
    law it amends."""
    out: list[str] = []
    under: int | None = None            # the indent of the QUOTE line whose block is being left out
    for line in text.splitlines(keepends=True):
        indent, stripped = len(line) - len(line.lstrip(" ")), line.strip()
        if under is not None and (not stripped or indent > under):
            continue
        under = indent if stripped == QUOTE else None
        out += [] if under is not None else [line]
    return "".join(out)
