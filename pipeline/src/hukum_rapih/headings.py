"""The BAB, Bagian and Paragraf headings an amending law puts in, renames, renumbers or deletes.

``read`` takes the headings one instruction prints or names; ``place`` gives each its first pasal: the
one printed under it, or the first one of the instructions after it, since an amending law goes through
the amended law in order ("7. ... yakni BAB IVA ... 8. ... yakni Pasal 8A": UU 3/2020). With that pasal
``corpus/merge_headings.py`` finds the heading's place, however the instruction words it."""

from __future__ import annotations

import re
from dataclasses import dataclass

LEVELS = ("bab", "bagian", "paragraf")

_ORDINAL = (r"(?:[Kk]esatu|[Pp]ertama|[Kk]edua|[Kk]etiga|[Kk]eempat|[Kk]elima|[Kk]eenam|[Kk]etujuh|[Kk]edelapan|"
            r"[Kk]esembilan|[Kk]esepuluh|[Kk]esebelas)(?:\s+[Bb]elas)?(?:\s+[A-Z](?=\s|$|[,.;]))?")
_NAMES = {"bab": r"(?:BAB|Bab|bab)\s+([IVXLC]+(?:\s?[A-Z](?=\s|$|[,.;]))?)", "bagian": rf"[Bb]agian\s+({_ORDINAL})",
          "paragraf": r"[Pp]aragraf\s+(\d+[A-Z]?)"}
NAME = re.compile("|".join(f"(?P<{level}>{pattern})" for level, pattern in _NAMES.items()))
_NEXT = r"(?=\s+(?:BAB\s+[IVXLC]|Bagian\s+Ke|Bagian\s+Pertama|Paragraf\s+\d|Pasal\s+\d)|\s*$)"
# one printed heading: its name and title, up to the next heading, the first pasal or the end
_PRINTED = {"bab": rf"BAB\s+[IVXLC]+(?:\s?[A-Z](?=\s))?\s+[A-Z][A-Z0-9 ,/()-]*?{_NEXT}",
            "bagian": rf"Bagian\s+{_ORDINAL}\s+[A-Z][^.;:]{{0,200}}?{_NEXT}",
            "paragraf": rf"Paragraf\s+\d+[A-Z]?\s+[A-Z][^.;:]{{0,200}}?{_NEXT}"}
# headings stand at the start of the wording or after a sentence, one after the other, over a pasal
BLOCK = re.compile(r"(?:^|(?<=[.;])\s)\s*((?:(?:" + "|".join(_PRINTED.values()) + r")\s*)+)(?:(?=Pasal\s+(\d+\s?[A-Z]*)\b)|$)")
HEADING = re.compile("|".join(f"(?:{p})" for p in _PRINTED.values()))
RENUMBERED = re.compile(r"diubah\s+menjadi\s+(?:BAB|Bab|Bagian|Paragraf)\b")
TITLE_DELETED = re.compile(r"^\s*(?:\d+\.\s*)?[Jj]udul\b.*\bdi\s?hapus\b")
UNIT_DELETED = re.compile(r"^\s*(?:\d+\.\s*)?(?:Ketentuan\s+)?(?:BAB|Bab|Bagian|Paragraf)\b[^,;:]{0,60}?\b(?:di\s?hapus|DIHAPUS)\b")
BETWEEN = re.compile(r"(?:[Dd]i\s*antara|[Ss]etelah|[Ss]esudah)\s+(.{0,60}?)(?=\s+dan\s|\s+(?:di)?(?:sisip|tambah))")
NEW = re.compile(r"\b(?:di)?(?:sisip|tambah)|[Mm]enambah")


@dataclass
class NewHeading:
    level: str                  # bab | bagian | paragraf
    num: str                    # "IVA", "Kesatu", "1A"
    change: str                 # disisipkan | diubah | dinomori | judul_dihapus | dihapus
    title: str = ""
    first: str | None = None    # the pasal it stands over
    until: str | None = None    # the first pasal of the next heading that ends it
    after: str | None = None    # the unit of its level it follows: "Di antara Bab IV dan Bab V"
    bab: str | None = None      # the BAB the instruction names for a Bagian or Paragraf
    bagian: str | None = None


def _number(raw: str) -> str:
    """"XV A" is BAB XVA; "kelima A" is Bagian Kelima A."""
    raw = " ".join(raw.split())
    if re.fullmatch(r"[IVXLC]+ [A-Z]", raw):
        return raw.replace(" ", "")
    return raw[0].upper() + raw[1:]


def _named(text: str) -> dict[str, str]:
    """The first BAB, Bagian and Paragraf a header names."""
    out: dict[str, str] = {}
    for m in NAME.finditer(text):
        level = m.lastgroup
        out.setdefault(level, _number(re.fullmatch(_NAMES[level], m[0])[1]))
    return out


def read(header: str, content: str) -> list[NewHeading]:
    """The headings of one instruction: those its wording prints, else the one it deletes."""
    named = _named(header)
    if TITLE_DELETED.match(header) or UNIT_DELETED.match(header):
        level = next((x for x in reversed(LEVELS) if x in named), None)
        change = "judul_dihapus" if TITLE_DELETED.match(header) else "dihapus"
        gone = [NewHeading(level, named[level], change, **_within(level, named))] if level else []
        return gone + (_printed(header, content, "disisipkan", named) if NEW.search(header) else [])
    change = "dinomori" if RENUMBERED.search(header) else "disisipkan" if NEW.search(header) else "diubah"
    return _printed(header, content, change, named)


def _printed(header: str, content: str, change: str, named: dict[str, str]) -> list[NewHeading]:
    between = BETWEEN.search(header) if change == "disisipkan" else None
    after = _named(between[1]) if between else {}
    out: list[NewHeading] = []
    for block in BLOCK.finditer(content):
        for printed in HEADING.finditer(block[1]):
            m = NAME.match(printed[0])
            level = m.lastgroup
            num = _number(re.fullmatch(_NAMES[level], m[0])[1])
            out.append(NewHeading(level, num, change, printed[0][m.end():].strip(" ."),
                                  block[2] and block[2].replace(" ", ""), after=after.get(level),
                                  **(_within(level, named) if change == "diubah" else {})))
            if level in after:
                after[level] = num            # the next one follows this one
    return out


def _within(level: str, named: dict[str, str]) -> dict[str, str]:
    return {k: named[k] for k in LEVELS[:LEVELS.index(level)] if k in named}


def place(found: list) -> list:
    """``found`` with a first pasal for every heading that has none: the first of the next instructions."""
    following = None
    ends: dict[str, str | None] = dict.fromkeys(LEVELS)      # per level, the pasal at which its next heading starts
    for ins in reversed(found):
        own = {p.num for p in ins.pasal}
        for heading in reversed(ins.headings):
            if heading.change in ("dihapus", "judul_dihapus"):
                heading.first = heading.first or next((p.num for p in ins.pasal), following)
                continue
            heading.first = _as_named(heading.first, own) or following
            heading.until = ends[heading.level]
            outer = "bab" if heading.bab else heading.level           # "Bagian Pertama Bab II" is in the next BAB
            ends.update(dict.fromkeys(LEVELS[LEVELS.index(outer):], heading.first))
        following = next((p.num for p in ins.pasal), following)
    return found


def _as_named(printed: str | None, named: set[str]) -> str | None:
    """The pasal over which a heading is printed, as the instruction numbers it: "Pasal 2781" is 278I."""
    letter = {"0": "O", "1": "I", "5": "S", "8": "B"}.get((printed or " ")[-1])
    return printed[:-1] + letter if letter and printed not in named and printed[:-1] + letter in named else printed
