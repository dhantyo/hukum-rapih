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
# a number before the verb ("I.", "A.", "I. A.", "Pertama:", "KESATU:") and "Dengan" are its head's
DECISION_RE = re.compile(
    r"^((?:(?:[IVX]+|[A-Z])\.\s*(?:[A-Z]\.\s*)?|(?:PERTAMA|Pertama|KESATU|Kesatu)\s*[:,]?\s*)?"
    rf"(?:(?:[Dd]engan|DENGAN)\s+)?(?:{alternatives(DECISION_HEADS)}))(?=[\s:]|$)\s*:?\s*")
FIRST_ENTRY_RE = re.compile(r"^(1|a)\.\s+")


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
        words = text[mark.end():end].strip()
        own = [link for link in links if link["text"] in words]
        links = [link for link in links if link not in own]
        p: Node = {"tag": "p", "children": [], "text": words, **({"links": own} if own else {})}
        items.append({"tag": "item", "children": [p], "num": f"{mark[1]}."})
    return [{"tag": "blockList", "children": items}]


def _decisions(nodes: list[Node]) -> list[Node]:
    """MEMUTUSKAN's paragraphs, each that opens with a decision as a point headed by it; a list
    after a point with no text of its own ("Mencabut:" over its entries) is the point's."""
    out: list[Node] = []
    for node in nodes:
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
