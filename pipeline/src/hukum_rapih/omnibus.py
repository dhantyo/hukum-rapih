"""The laws an omnibus law amends: "Beberapa ketentuan dalam Undang-Undang Nomor 26 Tahun 2007
tentang Penataan Ruang (…) diubah sebagai berikut:", one such lead-in per target, each in a pasal of
the omnibus law's own (decision 0025; UU 11/2020 and Perppu 2/2022, Cipta Kerja).

Each target becomes a ``Relation`` (records.py) of kind textualMod ``substitution`` on the omnibus
law. For the targets in ``MERGED`` the changes are read too (decision 0084): they become an ``amends``
in ``relationships`` with the pasal ``at`` which the omnibus law makes them, and the target gets
versions. For the others the site says the text lacks them (decision 0083). A law whose title names
what it amends is an ordinary amendment, not read here, nor is a law that enacts a Perppu: the Perppu
states the changes.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path
from typing import NamedTuple

from . import headings
from .amendments import (
    Instruction,
    changes_of,
    delete_units,
    end_replaced_parts,
    flatten,
    instruction,
    numbered_list,
)
from .amendments import instructions as ordinary_instructions
from .revocations import CHAIN, CITE, target_id

# "Beberapa ketentuan dalam UU …", "Ketentuan Pasal 15 UU …", "Di antara Pasal 53 dan Pasal 54 dalam
# UU …", "… menetapkan pengaturan baru yang diatur dalam UU …"; the citation follows at once.
_IN = r"(?:yang\s+diatur\s+)?(?:di\s?)?dalam\s+"
LEAD_IN = re.compile(r"\b(?:beberapa\s+(?:ketentuan|pasal)\s+" + _IN + r"|pengaturan\s+baru\s+" + _IN
                     + r"|(?:ketentuan|di\s?antara)\s+(?:dalam\s+)?(?:Pasal|ayat|huruf|angka|Penjelasan)"
                     r"[^.;:]{0,120}?\s(?:" + _IN + r")?)(?=" + CITE.pattern + ")", re.IGNORECASE)
# A citation misprinted in a lead-in of UU 11/2020: "Beberapa ketentuan dalam Undang-Undang 6 Tahun 2017"
# (Pasal 25, 44), "… dalam Undang Nomor 23 Tahun 2014" (176), "Beberapa ketentuan Undang-Undang" (63).
MISCITED = re.compile(r"\b(beberapa\s+ketentuan)\s+(?:dalam\s+)?Undang(?:-Undang)?\s+(?:Nomor\s+)?"
                      r"(?=\d+\s+Tahun\s+\d{4}\s+tentang\b)", re.IGNORECASE)
# What the lead-in says is done, after the citation, its title, publication data and chain; its colon
# may be missing before the list (UU 11/2020, UU 36/2009).
# Or only "…, sebagai berikut:" before the list, the verb left out (UU 7/2021, UU 8/1983).
CHANGED = re.compile(r"\b(?:diubah|dihapus|disisipkan)\b(?:(?!\s1\.\s)[^:]){0,120}(?::|(?=\s1\.\s))"
                     r"|\),\s+sebagai\s+berikut:(?=\s+1\.\s)", re.IGNORECASE)
# The laws whose changes are merged, by year: ``scripts/compare_omnibus.py`` found the same changes in
# two PDFs, Perppu 2/2022 and the Lampiran of UU 6/2023, which prints it again (decision 0084).
MERGED = frozenset({
    "uu_2_1981", "uu_6_1983", "uu_8_1983", "uu_7_1992", "uu_25_1992", "uu_5_1997", "uu_10_1997",
    "uu_5_1999", "uu_36_1999", "uu_41_1999", "uu_29_2000", "uu_36_2000", "uu_37_2000", "uu_22_2001",
    "uu_2_2002", "uu_28_2002", "uu_32_2002", "uu_13_2003", "uu_19_2003", "uu_31_2004", "uu_38_2004",
    "uu_40_2004", "uu_23_2007", "uu_25_2007", "uu_26_2007", "uu_27_2007", "uu_40_2007", "uu_17_2008",
    "uu_20_2008", "uu_21_2008", "uu_1_2009", "uu_4_2009", "uu_10_2009", "uu_18_2009", "uu_22_2009",
    "uu_30_2009", "uu_32_2009", "uu_33_2009", "uu_35_2009", "uu_36_2009", "uu_38_2009", "uu_39_2009",
    "uu_41_2009", "uu_44_2009", "uu_13_2010", "uu_1_2011", "uu_4_2011", "uu_6_2011", "uu_20_2011",
    "uu_24_2011", "uu_2_2012", "uu_16_2012", "uu_18_2012", "uu_18_2013", "uu_19_2013", "uu_3_2014",
    "uu_6_2014", "uu_7_2014", "uu_21_2014", "uu_23_2014", "uu_30_2014", "uu_32_2014", "uu_33_2014",
    "uu_39_2014", "uu_7_2016", "uu_13_2016", "uu_20_2016", "uu_2_2017", "uu_6_2017", "uu_18_2017",
    "uu_8_2019", "uu_11_2019", "uu_17_2019", "uu_22_2019",
})
HEADING_LINES = 7    # a pasal's heading, its ayat label and the lead-in
REACH = 6000         # a chain of eight amending laws, each with title and publication data
# The omnibus law's own pasal the lead-in opens, with the purpose some state first: "Pasal 27
# Untuk memberikan kemudahan bagi masyarakat …, beberapa ketentuan dalam …".
OWN_PASAL = re.compile(r"\bPasal\s+(\d+[A-Z]?|[IVXL]+)\s+(?:\(1\)\s+)?(?:(?:Untuk|Dalam\s+rangka)\s[^.;:]{0,900}?,?\s*)?$")
# The heading of the omnibus law's own BAB, Bagian or Paragraf at the end of its pasal, after the full
# stop of the last change; it may be missing: "... utang Perseroan. Bagian Keenam Undang-Undang Gangguan".
OWN_TITLE = re.compile(r"(?<=[.;:])(?:\s+(?:BAB|Bagian|Paragraf)\s+[^.;:]{1,300})?\s*\Z")


@dataclass(frozen=True)
class Block:
    """What an omnibus law changes in one other law."""
    target: str       # "uu_40_2007"
    citation: str     # "Undang-Undang Nomor 40 Tahun 2007"
    pasal: str        # the omnibus law's own pasal that makes the changes: "109"
    header: str       # the lead-in without the citation: "Beberapa ketentuan dalam diubah sebagai berikut:"
    content: str      # what follows it, up to the omnibus law's next pasal


class _LeadIn(NamedTuple):
    cited: re.Match
    header: str
    pasal: str        # the omnibus law's own pasal it opens
    start: int        # where that pasal's heading starts in the body
    end: int          # where the changes start


def _lead_ins(body: str) -> list[_LeadIn]:
    """The lead-ins that open a pasal of this law's own and say what they change."""
    found = []
    matches = list(LEAD_IN.finditer(body))
    for lead, following in zip(matches, [*matches[1:], None]):
        end = min(lead.end() + REACH, following.start() if following else len(body))
        cited = CITE.match(body, lead.end())
        changed = CHANGED.search(body, cited.end(), end)
        since = max(0, lead.start() - 1000)
        own = OWN_PASAL.search(body[since:lead.start()])
        if changed and own and not CHAIN.search(lead[0]):
            found.append(_LeadIn(cited, f"{lead[0]} {changed[0]}", own[1], since + own.start(), changed.end()))
    return found


def blocks(bluebell: str) -> tuple[Block, ...]:
    """Each law the BODY's lead-ins name, in order, with the changes to it; of two lead-ins for the
    same law the first counts."""
    out: dict[str, Block] = {}
    for block in _every_block(bluebell):
        out.setdefault(block.target, block)
    return tuple(out.values())


@lru_cache(maxsize=8)                            # read again for each law it changes
def _every_block(bluebell: str) -> tuple[Block, ...]:
    body = MISCITED.sub(r"\1 dalam Undang-Undang Nomor ", flatten(bluebell, ("BODY",)))
    lead_ins = _lead_ins(body)
    out = []
    for lead, following in zip(lead_ins, [*lead_ins[1:], None]):
        content = body[lead.end:following.start if following else len(body)]
        if not (following and lead.pasal.isdigit() and following.pasal == str(int(lead.pasal) + 1)):
            content = _own_part(content, lead.pasal)     # a pasal with no lead-in comes between
        out.append(Block(target_id(lead.cited), re.sub(r"\s+", " ", lead.cited[0]), lead.pasal, lead.header,
                         OWN_TITLE.sub("", content).strip()))
    return tuple(out)


def _own_part(content: str, pasal: str) -> str:
    """``content`` up to the heading of the omnibus law's pasal after ``pasal`` ("Bagian Keenam
    Undang-Undang Gangguan Pasal 110 Staatsblad ..." after Perppu 2/2022's Pasal 109). The last such
    heading: the changed law may have a pasal of that number too, quoted after "berbunyi sebagai
    berikut:" or named by an instruction ("22. Pasal 25 dihapus.")."""
    if not pasal.isdigit():
        return content
    after = re.compile(rf"(?<!berikut: )(?<!\d\. )\bPasal\s+{int(pasal) + 1}(?=\s)"
                       r"(?!\s+(?:ayat|huruf|angka|butir|dan|sampai|di\s?hapus|di\s?ubah)\b)")
    headings = [m for m in after.finditer(content) if OWN_TITLE.search(content, 0, m.start())]
    return content[:headings[-1].start()] if headings else content


def targets(bluebell: str) -> list[tuple[str, str, str]]:
    """Each law ``blocks`` finds: its id, the words that cite it, and the pasal that changes it."""
    return [(block.target, block.citation, block.pasal) for block in blocks(bluebell)]


def instructions(bluebell: str, target: str) -> list[Instruction]:
    """The instructions an omnibus law gives for ``target``: a numbered list, or the one change its
    lead-in states ("Di antara Pasal 53 dan Pasal 54 dalam ... disisipkan 1 (satu) pasal, ...")."""
    block = next((b for b in blocks(bluebell) if b.target == target), None)
    if block is None:
        return []
    return numbered_list(block.content) or [instruction(1, f"{block.header} {block.content}")]


# How a law that amends an omnibus law names a change inside one of its blocks: "Ketentuan Pasal 1 pada
# angka 1 dalam Pasal 7 diubah", "Di antara angka 6 dan angka 7 dalam Pasal 7 disisipkan 1 (satu)
# angka" (UU 4/2026 on UU 4/2023, whose Pasal 7 changes UU 24/2004).
INSIDE = re.compile(r"\s*(?:pada\s+angka\s+\d+[a-z]?|(?<=[Aa]ntara)\s+angka\s+\d+[a-z]?\s+dan\s+angka\s+\d+[a-z]?)"
                    r"\s+dalam\s+Pasal\s+(\d+[A-Z]?)\b,?")
_STARTS = r"(?=(?:Ketentuan|Di\s?antara|Judul|Setelah|Pasal\s+\d+[A-Z]*\s+(?:pada\s+angka|di\s?hapus))\b)"
# An instruction put into a block, under its new number: "6a. Di antara Pasal 7 dan Pasal 8 disisipkan ...".
PUT_IN = re.compile(r"(?<!\S)\d+[a-z]\.\s*" + _STARTS)          # "47a.Ketentuan" too


def _steps(bluebell: str) -> list[str]:
    """The instructions of an amending law's Pasal I by its own numbers, each up to the next: an
    instruction that prints others keeps them, whatever their numbers."""
    body = flatten(bluebell)
    starts: list[re.Match] = []
    while step := re.compile(rf"(?<!\S){len(starts) + 1}\.\s+" + _STARTS).search(body, starts[-1].end() if starts else 0):
        starts.append(step)
    return [body[step.end():following.start() if following else len(body)].strip()
            for step, following in zip(starts, [*starts[1:], None])]


@lru_cache(maxsize=8)
def through(bluebell: str, omnibus: str) -> dict[str, list[Instruction]]:
    """What a law that amends the omnibus law with the text ``omnibus`` changes in the laws that one
    changes, per law; under "" what it changes in the omnibus law itself. There the first change inside
    each block stands too, as one not applied: the block is shown as it was printed."""
    target_of = {block.pasal: block.target for block in _every_block(omnibus)}
    out: dict[str, list[Instruction]] = {}
    for step in _steps(bluebell):
        inside = INSIDE.search(step[:200])
        target = target_of.get(inside[1], "") if inside else ""
        if target and target not in out:
            own = out.setdefault("", [])
            own.append(Instruction(len(own) + 1, instruction(0, step).header))
        found = out.setdefault(target, [])
        if not target:
            parts = [step]
        elif step.startswith("Di"):
            parts = PUT_IN.split(step)[1:]
        else:
            parts = [INSIDE.sub("", step, count=1)]
        for part in parts:
            found.append(instruction(len(found) + 1, part.strip()))
    return out


def instructions_for(bluebell: str, entry: dict, text_of: Callable[[str], str]) -> list[Instruction]:
    """The instructions of an amending law for the law its ``amends`` entry names, from its text:
    those of its own Pasal I, the block of an omnibus law, or those inside the omnibus law it
    amends. Of a law that amends an omnibus law, only the changes to its own pasal count for that
    one. ``text_of`` gives the stored text of a law."""
    amended = text_of(entry["id"])
    if entry.get("through"):
        found = through(bluebell, text_of(entry["through"])).get(entry["id"], [])
    elif entry.get("at"):
        found = instructions(bluebell, entry["id"])
    else:
        found = through(bluebell, amended).get("", []) if blocks(amended) else ordinary_instructions(bluebell)
    return headings.place(end_replaced_parts(delete_units(found, amended), amended))


def _entry(amending: dict | None, target: str) -> dict:
    """What ``amending`` records of its changes to ``target``; empty when it makes none."""
    entries = (amending or {}).get("relationships", {}).get("amends") or []
    return next((a for a in entries if a["id"] == target), {})


def replaced_by(amending: dict | None, amended_by: list[str], target: str, records: dict[str, dict]) -> list[str]:
    """The omnibus laws among ``amended_by`` that a later one repealed and replaced: it states its
    changes to ``target`` anew, so theirs end (decision 0086; Perppu 2/2022 repealed UU 11/2020)."""
    if not _entry(amending, target).get("at"):
        return []
    repealed = amending["relationships"].get("revokes") or []
    return [law for law in amended_by if law in repealed and _entry(records.get(law), target).get("at")]


def split_for(rec: dict, folder: Path, target: str, text_of: Callable[[str], str]) -> dict | None:
    """What ``rec`` says about ``target``, pasal by pasal; None when it does not amend that law, no
    instruction was found, or its title names several laws and the instructions do not say which."""
    entry = _entry(rec, target)
    ordinary = [a for a in rec["relationships"]["amends"] if not a.get("at")]
    if not entry or not entry.get("at") and len(ordinary) != 1:
        return None
    texts = [v["text"] for v in rec.get("versions") or [] if v.get("text")]
    found = instructions_for((folder / texts[-1]).read_text(), entry, text_of) if texts else []
    return {"id": rec["id"], "amends": target, "instructions": [asdict(i) for i in found]} if found else None


def amends(stated: list[dict], bluebell: str, text_of: Callable[[str], str], omnibus: str = "") -> list[dict]:
    """The ``amends`` entries of an omnibus law for the targets whose changes are merged, from its
    ``relations``, each with the pasal it changes; with ``omnibus``, of a law that changes them
    inside that omnibus law."""
    entries = [{"id": r["target"], "at": r["at"], **({"through": omnibus} if omnibus else {})}
               for r in stated if r["type"] == "substitution" and r["confidence"] == "clean"
               and r["target"] in MERGED]
    return [{**entry, "changes": changes_of(instructions_for(bluebell, entry, text_of))} for entry in entries]


def opens(bluebell: str, pasal: str, cite: str) -> bool:
    """Whether the first heading "Pasal ``pasal``" of the stored text is the one that opens this
    law's changes to the law cited as ``cite`` ("40 Tahun 2007"): the parser runs some of these
    headings into the text before them, and the amended law's own "Pasal 109" is quoted elsewhere."""
    lines = [line.strip() for line in bluebell.splitlines()]
    first = next((i for i, line in enumerate(lines) if line.startswith(f"ART {pasal} -")), None)
    return first is not None and f" {cite}" in " ".join(lines[first:first + HEADING_LINES])


def relations(source: dict, bluebell: str, records: dict[str, dict]) -> list[dict]:
    """The amendments of an omnibus law as ``Relation`` dicts, none when it names fewer than two
    laws; ``clean`` when the target is a record held here that is not newer than ``source``."""
    found = [t for t in targets(bluebell) if t[0] != source["id"]]
    return _relations(source, found, records) if len(found) > 1 else []


def relations_through(source: dict, bluebell: str, omnibus: str, records: dict[str, dict]) -> list[dict]:
    """The amendments ``source`` makes inside the omnibus law with the text ``omnibus``, as
    ``relations`` gives them; they stand in its Pasal I."""
    changed = through(bluebell, omnibus) if blocks(omnibus) else {}
    return _relations(source, [(block.target, block.citation, "I") for block in blocks(omnibus)
                               if block.target in changed], records)


def _relations(source: dict, found: list[tuple[str, str, str]], records: dict[str, dict]) -> list[dict]:
    out = []
    for target, citation, pasal in found:
        rec = records.get(target)
        problem = ("no record of the target" if rec is None else
                   "the target is newer than the law that amends it"
                   if int(rec["year"]) > int(source["year"]) else None)
        out.append({"mod": "textualMod", "type": "substitution", "target": target, "citation": citation,
                    "at": f"Pasal {pasal}", "evidence": ["body"],
                    "confidence": "reported" if problem else "clean",
                    **({"note": problem} if problem else {})})
    return out
