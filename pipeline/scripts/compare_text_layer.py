"""The changes an omnibus law makes to other laws, read a second time from the text layer its scan
came with (decision 0088). Our text of such a scan is read by our own OCR, so the layer, made by
other software, is an independent reading where no second PDF exists.

    uv run python scripts/compare_text_layer.py <omnibus-law-id> <its PDF> <law-id>...

The PDF is the file the stored text was read from; its sha256 is checked. Prints, per changed law,
the words that differ in more than look-alike characters, with the page they stand on. The layer
is the poorer reading of the two: look at the page before calling ours wrong.
"""

from __future__ import annotations

import argparse
import difflib
import hashlib
import re
from collections import defaultdict
from pathlib import Path

import pymupdf
from compare_omnibus import record_path, text_of

from hukum_rapih import omnibus
from hukum_rapih.amendments import NewPasal
from hukum_rapih.records import load_record

RUN = 4                 # words in a row that place a pasal in the layer
SLACK = 140             # words of page furniture a pasal may have between its lines
NEAR = 1500             # words within which the next changed pasal starts; the same words come back later
LOOK_ALIKE = str.maketrans({"i": "1", "l": "1", "o": "0", "b": "8", "g": "8", "s": "5", "q": "9", "é": "e", "á": "a"})
FURNITURE = re.compile(r"(?m)^\s*(?:PRES\S{3,5}|REPUB\S+\s+\S+|SK\s*No.*|\S?\s*\d+\s*\S?)\s*$")


def words(text: str) -> list[str]:
    return re.findall(r"\w+", text.replace("_", " ").lower())


def shape(word: str) -> str:
    """A word as its look-alikes read: "44b" and "448"; a ")" after a number read as "1" goes."""
    return re.sub(r"(?<=\d)1$", "", word.translate(LOOK_ALIKE)) if len(word) < 4 else word.translate(LOOK_ALIKE)


class Layer:
    """The text layer of a PDF as one run of words, each with its page."""

    def __init__(self, pdf: Path) -> None:
        self.words: list[str] = []
        self.pages: list[int] = []
        for number, page in enumerate(pymupdf.open(pdf), 1):
            found = words(FURNITURE.sub("", page.get_text()))
            self.words += found
            self.pages += [number] * len(found)
        self.runs: dict[tuple[str, ...], list[int]] = defaultdict(list)
        for at in range(len(self.words) - RUN):
            self.runs[tuple(self.words[at:at + RUN])].append(at)

    def place(self, wording: list[str], after: int | None) -> int | None:
        """Where ``wording`` starts, near ``after`` when that is known: where most of its runs line up."""
        votes: dict[int, int] = defaultdict(int)
        for k in range(len(wording) - RUN):
            for at in self.runs.get(tuple(wording[k:k + RUN]), ()):
                if after is None or after - SLACK <= at - k <= after + NEAR:
                    votes[(at - k) // 40] += 1
        if not votes:
            return None
        best = max(votes, key=lambda bucket: (votes[bucket] + votes.get(bucket + 1, 0), -bucket))
        return max(0, best * 40 - 10)


def differences(wording: list[str], layer: list[str]) -> list[tuple[str, str]]:
    """The words of ours the layer has not, and those it has in their place; what the layer only
    adds (a catchword printed again on the next page) is left out."""
    ours, theirs = [shape(w) for w in wording], [shape(w) for w in layer]
    return [(" ".join(wording[max(0, i - 2):j + 2]), " ".join(layer[max(0, k - 2):m + 2]))
            for op, i, j, k, m in difflib.SequenceMatcher(None, ours, theirs, autojunk=False).get_opcodes()
            if op in ("replace", "delete") and "".join(ours[i:j]) != "".join(theirs[k:m])]


def changed_by(source: str, target: str) -> list[NewPasal]:
    """The new wording ``source`` gives pasal of ``target``: in a block of its own, or inside the omnibus
    law that ``source`` amends."""
    amended = next((a["id"] for a in load_record(record_path(source))["relationships"]["amends"] if not a.get("at")), None)
    entry = {"id": target, "at": "Pasal", **({"through": amended} if amended else {})}
    return [p for i in omnibus.instructions_for(text_of(source), entry, text_of) for p in i.pasal if p.text]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("omnibus")
    ap.add_argument("pdf", type=Path)
    ap.add_argument("laws", nargs="+")
    args = ap.parse_args()
    if hashlib.sha256(args.pdf.read_bytes()).hexdigest() not in record_path(args.omnibus).read_text():
        raise SystemExit(f"{args.pdf} is not the file {args.omnibus} was read from")
    layer = Layer(args.pdf)
    for target in args.laws:
        after, total = None, 0
        lines = []
        for pasal in changed_by(args.omnibus, target):
            wording = words(pasal.text)
            total += len(wording)
            start = layer.place(wording, after)
            if start is None:
                lines.append(f"    Pasal {pasal.num}: not found in the layer: {pasal.text[:80]!r}")
                continue
            after = start + len(wording)
            for ours, theirs in differences(wording, layer.words[start:start + len(wording) + SLACK]):
                lines.append(f"    Pasal {pasal.num}, page {layer.pages[start]}: {ours!r} / {theirs!r}")
        print(f"{target} by {args.omnibus}: {total} words, {len(lines)} places differ", *lines, sep="\n")


if __name__ == "__main__":
    main()
