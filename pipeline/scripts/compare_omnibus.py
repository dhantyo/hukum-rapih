"""The changes Cipta Kerja makes to each law, read from two PDFs: Perppu 2/2022, and the Lampiran of
UU 6/2023, which prints it again (decision 0084). A law is added to ``omnibus.MERGED`` when this
finds nothing but words the OCR read differently.

    uv run python scripts/compare_omnibus.py [<law-id>...] [--words]

One line per law: its changed pasal, the words that differ, and what stands in the way:

- ``pasal``: changed in one copy only
- ``lines``: split into other ayat or points in the two copies
- ``unread``: an instruction or a wording that was not read, in the Perppu or in UU 11/2020
- ``not in the law``: a changed pasal the stored text of the law does not have
- ``missed``: a pasal of UU 11/2020 that changes the law and was not recognised as one
- ``also by``: another omnibus law changes it too, and has no second copy to compare

--words lists the words that differ.
"""

from __future__ import annotations

import argparse
import difflib
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

from hukum_rapih import omnibus
from hukum_rapih.amendments import Instruction, NewPasal, flatten
from hukum_rapih.records import load_record
from hukum_rapih.relations import _pasal_numbers, text_law

DATA = HERE.parent.parent / "data" / "peraturan"
PERPPU, REPLACED, ENACTING = "perppu_2_2022", "uu_11_2020", "uu_6_2023"
OTHERS = ("uu_7_2021", "uu_4_2023", "uu_1_2026")
# The publication data every lead-in ends its citation with, then what it does.
CHANGES = re.compile(r"Republik\s+Indonesia\s+Nomor\s+\d+\)[^.;:()]{0,60}\b(?:diubah|disisipkan|dihapus)\b[^:.;]{0,150}:")
WORD = re.compile(r"\w+|\(\w+\)")


def record_path(law_id: str) -> Path:
    kind, _, year = law_id.split("_")
    return DATA / kind / year / law_id / f"{law_id}.yaml"


def text_of(law_id: str) -> str:
    path = record_path(law_id)
    named = [v["text"] for v in load_record(path)["versions"] if v.get("text")]
    return (path.parent / named[-1]).read_text(encoding="utf-8") if named else ""


def attached(bluebell: str) -> str:
    """The attachments of a law as a body of its own, so that they read as one."""
    lines = bluebell[bluebell.index("\nATTACHMENT"):].splitlines()
    return "BODY\n" + "\n".join(line for line in lines if not line[:1].isalpha())


def changed(found: list[Instruction]) -> dict[str, NewPasal]:
    return {p.num: p for instruction in found for p in instruction.pasal}


def unread(found: list[Instruction]) -> list[str]:
    return [i.header[:60] for i in found if not i.pasal and i.affects_wording] + [
        num for num, p in changed(found).items() if p.kind != "dihapus" and not p.text]


def missed(bluebell: str, target: str) -> list[str]:
    """Where the text cites ``target`` with its publication data and changes it, unless its block was
    found: the block is missing when a lead-in is misprinted."""
    if any(block.target == target for block in omnibus.blocks(bluebell)):
        return []
    _, number, year = target.split("_")
    body = flatten(bluebell)
    return [body[at.start():at.start() + 60] for at in re.finditer(rf"\b{number}\s+Tahun\s+{year}\s+tentang\b", body)
            if CHANGES.search(body, at.end(), at.end() + 400)]


def differing_words(one: str, other: str) -> list[tuple[str, str]]:
    a, b = (WORD.findall(text.replace("_", " ")) for text in (one, other))
    return [(" ".join(a[max(0, i - 2):j + 2]), " ".join(b[max(0, k - 2):m + 2]))
            for op, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
            if op != "equal" and "".join(a[i:j]).lower() != "".join(b[k:m]).lower()]


def known_pasal(target: str) -> set[str]:
    """The pasal of the stored text, and those its amendments insert."""
    path = record_path(target)
    if not path.exists():
        return set()
    record = load_record(path)
    enacted = (record["relationships"].get("enacts") or [""])[0]
    held = {enacted: load_record(record_path(enacted))} if enacted and record_path(enacted).exists() else {}
    source = text_law(record, held)
    known = _pasal_numbers(source, record_path(source["id"]).parent)
    for by in record["relationships"]["amended_by"]:
        for entry in load_record(record_path(by))["relationships"]["amends"]:
            if entry["id"] == target:
                known |= set((entry.get("changes") or {}).get("disisipkan") or [])
    return known


def compare(target: str, texts: dict[str, str]) -> tuple[int, list[tuple[str, str, str]], dict[str, list]]:
    """The number of changed pasal of ``target``, the words that differ, and the obstacles."""
    perppu, copy, replaced = (omnibus.instructions(texts[k], target) for k in (PERPPU, ENACTING, REPLACED))
    one, other, before = changed(perppu), changed(copy), changed(replaced)
    both = [num for num in one if num in other]
    new = {num for num, p in {**before, **one}.items() if p.kind == "disisipkan"}
    words = [(num, *pair) for num in both for pair in differing_words(one[num].text, other[num].text)]
    obstacles = {
        "pasal": sorted(one.keys() ^ other.keys()),
        "lines": [num for num in both if [(line.num, line.indent) for line in one[num].lines]
                  != [(line.num, line.indent) for line in other[num].lines]],
        "unread": unread(perppu) + unread(replaced),
        "not in the law": sorted(one.keys() - known_pasal(target) - new),
        "missed": missed(texts[REPLACED], target),
        "also by": [law for law in OTHERS if target in {t[0] for t in omnibus.targets(texts[law])}],
    }
    return len(one), words, {name: found for name, found in obstacles.items() if found}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("laws", nargs="*")
    ap.add_argument("--words", action="store_true")
    args = ap.parse_args()
    texts = {law: text_of(law) for law in (PERPPU, REPLACED, *OTHERS)}
    texts[ENACTING] = attached(text_of(ENACTING))
    ready = 0
    targets = args.laws or [target for target, _, _ in omnibus.targets(texts[PERPPU])]
    for target in targets:
        count, words, obstacles = compare(target, texts)
        ready += not obstacles
        merged = "merged" if target in omnibus.MERGED else "-"
        why = "; ".join(f"{name}: {', '.join(found)}" for name, found in obstacles.items()) or "ready"
        print(f"{target}  {merged}  {count} pasal, {len(words)} words differ  {why}")
        if args.words:
            for num, one, other in words:
                print(f"    Pasal {num}: {one!r} / {other!r}")
    print(f"{ready} of {len(targets)} ready")


if __name__ == "__main__":
    main()
