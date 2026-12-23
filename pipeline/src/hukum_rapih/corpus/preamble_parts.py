"""The Pembukaan's parts as the reader shows them: each part that opens with a head ("Menimbang:",
"MEMUTUSKAN:") is one node, its head as printed for a heading and its text under it; under
MEMUTUSKAN, each decision ("Menetapkan:", "Mencabut: 1. …; 2. …") is a point of its own, its head
for a heading and its text, or its numbered entries, under it (decision 0072).

The words stay as printed: a head and the colon after it leave the paragraph they opened, and a
run of numbered entries ("1. …; 2. …") is cut at each number, nothing else changes. A part with
no head (the formula "DENGAN RAHMAT …", the jabatan) stays its paragraphs.
"""

from __future__ import annotations

import re
from typing import Any

from ..pdf.vocabulary import DECISION_HEADS, PEMBUKAAN_HEADS, alternatives

Node = dict[str, Any]

HEAD_RE = re.compile(rf"^({alternatives(PEMBUKAAN_HEADS)})(?=[\s:]|$)\s*:?\s*")
VERB = rf"(?:(?:[Dd]engan|DENGAN)\s+)?(?:{alternatives(DECISION_HEADS)})(?=[\s:]|$)"
# a number before the verb ("I.", "A.", "I. A.", "Pertama:", "KESATU:") and "Dengan" are its head's
DECISION_RE = re.compile(
    r"^((?:(?:[IVX]+|[A-Z])\.\s*(?:[A-Z]\.\s*)?|(?:PERTAMA|Pertama|KESATU|Kesatu)\s*[:,]?\s*)?"
    rf"{VERB})\s*:?\s*")
FIRST_ENTRY_RE = re.compile(r"^(1|a)\.\s+")
ROMAN = ("I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X")


def _without_head(node: Node, rest: str) -> list[Node]:
    """``node`` with only the text after its head; nothing when the head was all of it."""
    return [{**node, "text": rest}] if rest else []


def _entry_marks(text: str) -> list[re.Match[str]]:
    """The marks of a run of numbered entries ("1. …; 2. …", "a. … b. …"), each the one after the
    last, from the first at the start; fewer than two is no run."""
    first = FIRST_ENTRY_RE.match(text)
    if first is None:
        return []
    marks = [first]
    mark = first[1]
    while True:
        mark = chr(ord(mark) + 1) if mark.isalpha() else str(int(mark) + 1)
        found = re.compile(rf"\s({re.escape(mark)})\.\s+").search(text, marks[-1].end())
        if found is None:
            return marks if len(marks) > 1 else []
        marks.append(found)


def _with_own_links(text: str, links: list[Node]) -> tuple[Node, list[Node]]:
    """A paragraph of ``text`` with the links that stand in its words, and the links left."""
    own = [link for link in links if link["text"] in text]
    rest = [link for link in links if link not in own]
    return {"tag": "p", "children": [], "text": text, **({"links": own} if own else {})}, rest


def _run_in_decisions(node: Node) -> list[Node]:
    """A paragraph opening with a Roman-numbered decision, cut before each next one run into its
    text ("I. Mencabut: … No. 126); II. Menetapkan: …", 2026-12-23: UU 1/1962)."""
    text = node["text"]
    numbered = re.match(r"([IVX]+)\.", text)
    if numbered is None or numbered[1] not in ROMAN:
        return [node]
    starts = [0]
    for numeral in ROMAN[ROMAN.index(numbered[1]) + 1:]:
        found = re.compile(rf"\s(?={numeral}\.\s*{VERB})").search(text, starts[-1] + 1)
        if found is None:
            break
        starts.append(found.end())
    if len(starts) == 1:
        return [node]
    links, out = list(node.get("links", [])), []
    for start, end in zip(starts, [*starts[1:], len(text)], strict=True):
        p, links = _with_own_links(text[start:end].strip(), links)
        out.append(p)
    return out


def _entries(node: Node) -> list[Node]:
    """A paragraph that is a run of numbered entries as a list of them, each with the links that
    stand in its words; any other paragraph as it is."""
    text = node["text"]
    marks = _entry_marks(text)
    if not marks:
        return [node]
    ends = [m.start() for m in marks[1:]] + [len(text)]
    links = list(node.get("links", []))
    items = []
    for mark, end in zip(marks, ends, strict=True):
        p, links = _with_own_links(text[mark.end():end].strip(), links)
        items.append({"tag": "item", "children": [p], "num": f"{mark[1]}."})
    return [{"tag": "blockList", "children": items}]


def _decisions(nodes: list[Node]) -> list[Node]:
    """MEMUTUSKAN's paragraphs, each that opens with a decision as a point headed by it; a list
    after a point with no text of its own ("Mencabut:" over its entries) is the point's."""
    out: list[Node] = []
    for node in [d for n in nodes for d in (_run_in_decisions(n) if n["tag"] == "p" else [n])]:
        found = DECISION_RE.match(node.get("text", "")) if node["tag"] == "p" else None
        if found is not None:
            body = [e for n in _without_head(node, node["text"][found.end():]) for e in _entries(n)]
            out.append({"tag": "block", "heading": found[1].strip(), "children": body})
        elif node["tag"] == "blockList" and out and out[-1]["tag"] == "block" and not out[-1]["children"]:
            out[-1]["children"].append(node)
        else:
            out.append(node)
    return out


def part(tag: str, name: str | None, eid: str | None, nodes: list[Node]) -> list[Node]:
    """A Pembukaan part (``tag`` its Akoma Ntoso element, ``name`` its part, ``nodes`` its
    paragraphs and lists) as one node headed by its head, or its nodes when it opens with none."""
    first = nodes[0] if nodes else None
    found = HEAD_RE.match(first.get("text", "")) if first is not None and first["tag"] == "p" else None
    if first is None or found is None:
        return nodes
    body = _without_head(first, first["text"][found.end():]) + nodes[1:]
    if name == "keputusan":
        body = _decisions(body)
    return [{"tag": tag, "children": body, **({"eId": eid} if eid else {}), "heading": found[1]}]
