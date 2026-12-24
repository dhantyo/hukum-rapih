"""The laws an omnibus law amends: "Beberapa ketentuan dalam Undang-Undang Nomor 26 Tahun 2007
tentang Penataan Ruang (…) diubah sebagai berikut:", one such lead-in per target, each in a pasal of
the omnibus law's own (decision 0025; UU 11/2020 and Perppu 2/2022, Cipta Kerja).

Each target becomes a ``Relation`` (records.py) of kind textualMod ``substitution`` on the omnibus
law. It is not an ``amends`` in ``relationships``: the changes themselves are not read yet, so no
version of the target can be built from them, and the site says so on the target's page (decision
0083). A law whose title names what it amends is an ordinary amendment, not read here, nor is a
law that enacts a Perppu: the Perppu states the changes.
"""

from __future__ import annotations

import re

from .amendments import flatten
from .revocations import CHAIN, CITE, target_id

# "Beberapa ketentuan dalam UU …", "Ketentuan Pasal 15 UU …", "Di antara Pasal 53 dan Pasal 54 dalam
# UU …", "… menetapkan pengaturan baru yang diatur dalam UU …"; the citation follows at once.
_IN = r"(?:yang\s+diatur\s+)?(?:di\s?)?dalam\s+"
LEAD_IN = re.compile(r"\b(?:beberapa\s+(?:ketentuan|pasal)\s+" + _IN + r"|pengaturan\s+baru\s+" + _IN
                     + r"|(?:ketentuan|di\s?antara)\s+(?:dalam\s+)?(?:Pasal|ayat|huruf|angka|Penjelasan)"
                     r"[^.;:]{0,120}?\s(?:" + _IN + r")?)(?=" + CITE.pattern + ")", re.IGNORECASE)
# What the lead-in says is done, after the citation, its title, publication data and chain.
CHANGED = re.compile(r"\b(?:diubah|dihapus|disisipkan)\b[^:]{0,120}:", re.IGNORECASE)
HEADING_LINES = 7    # a pasal's heading, its ayat label and the lead-in
REACH = 6000         # a chain of eight amending laws, each with title and publication data
# The omnibus law's own pasal the lead-in opens, with the purpose some state first: "Pasal 27
# Untuk memberikan kemudahan bagi masyarakat …, beberapa ketentuan dalam …".
OWN_PASAL = re.compile(r"\bPasal\s+(\d+[A-Z]?|[IVXL]+)\s+(?:\(1\)\s+)?(?:(?:Untuk|Dalam\s+rangka)\s[^.;:]{0,900}?,?\s*)?$")


def targets(bluebell: str) -> list[tuple[str, str, str]]:
    """Each law the BODY's lead-ins name, in order: its id, the words that cite it, and the pasal of
    this law that changes it. A lead-in that opens no pasal of this law is not one."""
    body = flatten(bluebell, ("BODY",))
    found: dict[str, tuple[str, str, str]] = {}
    lead_ins = list(LEAD_IN.finditer(body))
    for lead, following in zip(lead_ins, [*lead_ins[1:], None]):
        end = min(lead.end() + REACH, following.start() if following else len(body))
        cited = CITE.match(body, lead.end())
        if not CHANGED.search(body, cited.end(), end) or CHAIN.search(lead[0]):
            continue
        own = OWN_PASAL.search(body[max(0, lead.start() - 1000):lead.start()])
        if own:
            found.setdefault(target_id(cited), (target_id(cited), re.sub(r"\s+", " ", cited[0]), own[1]))
    return list(found.values())


def opens(bluebell: str, pasal: str, cite: str) -> bool:
    """Whether the first heading "Pasal ``pasal``" of the stored text is the one that opens this
    law's changes to the law cited as ``cite`` ("Nomor 40 Tahun 2007"): the parser runs some of these
    headings into the text before them, and the amended law's own "Pasal 109" is quoted elsewhere."""
    lines = [line.strip() for line in bluebell.splitlines()]
    first = next((i for i, line in enumerate(lines) if line.startswith(f"ART {pasal} -")), None)
    return first is not None and cite in " ".join(lines[first:first + HEADING_LINES])


def relations(source: dict, bluebell: str, records: dict[str, dict]) -> list[dict]:
    """The amendments of an omnibus law as ``Relation`` dicts, none when it names fewer than two
    laws; ``clean`` when the target is a record held here that is not newer than ``source``."""
    found = [t for t in targets(bluebell) if t[0] != source["id"]]
    if len(found) < 2:
        return []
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
