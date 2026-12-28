"""Phone numbers as printed, with what a phone dials for each (decision 0106)."""

from __future__ import annotations

import re

# A phone field also holds "-", "0", "000" or a lone area code "(0736)" where there is no number.
_FEWEST_DIGITS = 6
_NOT_DIALLED = re.compile(r"[^\d+]")
_COUNTRY_CODE = re.compile(r"^(?:\+620?|62(?=\d{9}))")
_DIALLABLE = re.compile(r"0\d{8,12}|\+[1-9]\d{8,13}")
_NUMBER_RANGE = re.compile(r"\d{6}-\d{2}$")


def phone_links(printed: list[str]) -> list[dict[str, str | None]]:
    """Each number once. A number with no area code, an extension or a range ("464318-19") is shown
    but not dialled."""
    numbers: dict[str, dict[str, str | None]] = {}
    for text in printed:
        dialled = _COUNTRY_CODE.sub("+62", _NOT_DIALLED.sub("", text))
        if len(re.sub(r"\D", "", text)) < _FEWEST_DIGITS:
            continue
        is_whole_number = _DIALLABLE.fullmatch(dialled) and not _NUMBER_RANGE.search(text)
        numbers.setdefault(dialled, {"text": text, "href": f"tel:{dialled}" if is_whole_number else None})
    return list(numbers.values())
