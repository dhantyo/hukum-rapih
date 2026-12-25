"""File orders (decision 0023) for the laws whose BPK file names say what each file is, as answers
in ``data/queue-answers/file-order/`` (the same files the agent routine writes).

    uv run python scripts/order_by_name.py [<law id> ...]

The law's own files come first, then its other files: by the number in their names when every
one has a number of its own ("Lampiran II", "Lamp. Va", "4.1. Lampiran III ..."), else as BPK
lists them when none has one ("Naskah Resmi", "Terjemahan"). A file is skipped when it holds
mostly map sheets, was read with too many unknown words, or repeats the law's own files. The routine is left a law with a zip, with a
file the text store could not read, or with names that are only partly numbered.
"""

from __future__ import annotations

import re
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import NamedTuple

import yaml

from hukum_rapih.file_order import ANSWERS, needs_order
from hukum_rapih.records import load_record
from hukum_rapih.sources.peraturan_bpk import BUNDLE, files_to_read, stored_file
from hukum_rapih.textstore import StoredText, stored_meta
from hukum_rapih.yamlio import load_yaml

DATA = Path("../data")
# a file with this share of its word runs in the law's own files is a copy of their Lampiran; other
# annexes are not compared (PP 34/2015's Lampiran IV and V have the same amounts for other people)
REPEATED = 0.85
MIN_KNOWN = 0.8          # under this share of known words, a file is the labels of maps or misread
RUN = 6                  # words in a run
ROMAN = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}
CITATION = re.compile(r"(?:salinan\s+)?(?:uu|perp?pu|pp|perpres)[\s._-]*(?:no(?:mor)?)?[\s._]*\d+[\s._-]*(?:th|tahun)?"
                      r"[\s._-]*\d{4}", re.IGNORECASE)
LISTED = re.compile(r"^(\d+(?:\.\d+)*)\.\s")                      # "4.1. Lampiran III Salinan Perpres ..."
NUMBERED = re.compile(r"(?:lampiran|lamp|\bfile|\bappendix|\bannex)[\s._]*((?:[ivxlc]+|\d+)(?:(?:\s*[.-]\s*|\s+)?(?:\d+|[a-z])\b)*)",
                      re.IGNORECASE)
# "PJL PP 47 Tahun 2008", "penj"; a treaty's "Naskah Penjelasan" is not the law's (Perpres 71/2014)
PENJELASAN = re.compile(r"(?<!naskah )\b(?:pjl|penj)", re.IGNORECASE)

Key = tuple[tuple[int, str], ...]


class Listed(NamedTuple):
    """A BPK file of a law with its text in the store."""

    file: dict
    stored: StoredText
    text: str

    def runs(self) -> set[int]:
        words = re.findall(r"\w+", self.text.lower())
        return {hash(tuple(words[i:i + RUN])) for i in range(len(words) - RUN + 1)}


def roman(numeral: str) -> int:
    values = [ROMAN[c] for c in numeral.upper()]
    return sum(-v if v < after else v for v, after in zip(values, [*values[1:], 0], strict=True))


def part(token: str) -> tuple[int, str]:
    """A number, Arabic or Roman, before the letter printed on it ("Va")."""
    if token.isdigit():
        return int(token), ""
    m = re.fullmatch(r"([ivxlc]*)([a-z]?)", token, re.IGNORECASE)
    return (roman(m[1]) if m and m[1] else 0), (m[2] if m else token).lower()


def number_in(filename: str) -> Key | None:
    """Where ``filename`` says its file stands: BPK's own list number, else the Lampiran's."""
    if m := LISTED.match(filename):
        return tuple(part(t) for t in m[1].split("."))
    m = NUMBERED.search(CITATION.sub(" ", Path(filename).stem))
    return tuple(part(t) for t in re.split(r"[\s.-]+", m[1])) if m else None


def in_order(files: list[dict]) -> list[dict] | None:
    """``files`` as their names order them; None when the names do not settle it."""
    numbers = [number_in(f["filename"]) for f in files]
    if not any(numbers):
        return files
    if None in numbers or len(set(numbers)) < len(numbers):
        return None
    return [f for _, f in sorted(zip(numbers, files, strict=True), key=lambda pair: pair[0])]


def listed(rec: dict, f: dict) -> Listed | None:
    pdf = stored_file(f, rec)
    meta = stored_meta(pdf.sha256) if pdf else None
    if meta is None:
        return None
    return Listed(f, StoredText.model_validate(load_yaml(meta.read_text())), meta.with_suffix(".txt").read_text())


def answer(rec: dict) -> dict | str:
    """The ``FileOrder`` of ``rec``, or why its file names do not give one."""
    files = rec["bpk"]["files"]
    if any(f["filename"].lower().endswith(BUNDLE) for f in files):
        return "a zip"
    main = files_to_read(rec["bpk"])[0]
    own = [main, *(f for f in files if f is not main and PENJELASAN.search(f["filename"]))]
    rest = in_order([f for f in files if f not in own])
    if rest is None:
        return "names only partly numbered"
    texts = [listed(rec, f) for f in (*own, *rest)]
    if None in texts:
        return "a file is not in the text store"
    order, skip, seen = [f["bpk_file_id"] for f in own], [], set()
    for text in texts:
        runs = text.runs()
        if text.file in own:
            seen |= runs
        elif text.stored.verdict == "map":
            skip.append({"bpk_file_id": text.file["bpk_file_id"], "reason": "map sheets"})
        elif text.stored.quality and text.stored.quality.known < MIN_KNOWN:
            skip.append({"bpk_file_id": text.file["bpk_file_id"], "reason": "read with too many unknown words"})
        elif runs and len(runs & seen) >= REPEATED * len(runs):
            skip.append({"bpk_file_id": text.file["bpk_file_id"], "reason": "repeats the law's own file"})
        else:
            order.append(text.file["bpk_file_id"])
    return {"order": order, "skip": skip, "reason": "by the file names on BPK (scripts/order_by_name.py)"}


def main(only: set[str]) -> Iterator[str]:
    (DATA / ANSWERS).mkdir(parents=True, exist_ok=True)
    for path in sorted((DATA / "peraturan").glob("*/*/*/*.yaml")):
        if only and path.stem not in only:
            continue
        rec = load_record(path)
        if not needs_order(rec):
            continue
        got = answer(rec)
        if isinstance(got, str):
            yield f"skip {rec['id']}: {got}"
            continue
        (DATA / ANSWERS / f"{rec['id']}.yaml").write_text(yaml.safe_dump(got, allow_unicode=True, sort_keys=False))
        yield f"ok   {rec['id']}: {len(got['order'])} read, {len(got['skip'])} skipped"


if __name__ == "__main__":
    for line in main(set(sys.argv[1:])):
        print(line)
