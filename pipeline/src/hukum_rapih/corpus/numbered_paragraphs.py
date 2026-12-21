"""The Penjelasan's numbered paragraphs as the reader shows them: a run of paragraphs printed "1. …",
"2. …" in order is a list, each number hung before its paragraph and the paragraphs and lists up to
the next number under it (decision 0073).

The parser starts a paragraph at a number after a sentence end (rule S22) but does not read a list
there, as a list starts only after a colon (rule S36). The words stay as printed: only the number
leaves its paragraph for the item's number. A run starts at "1." and goes on only with the next
number; another number, or anything but a paragraph or a list (a pasal, a heading, a table),
ends it, and a run of one stays its paragraphs.
"""

from __future__ import annotations

import re
from typing import Any

Node = dict[str, Any]

NUMBER_RE = re.compile(r"^(\d+)\.\s+(?=\S)")
# what a numbered paragraph's item holds besides it; anything else ends the run
ITEM_PARTS = ("p", "blockList")


def _number(node: Node) -> re.Match[str] | None:
    return NUMBER_RE.match(node.get("text", "")) if node["tag"] == "p" else None


def _items(run: list[tuple[re.Match[str], list[Node]]]) -> list[Node]:
    """A run of numbered paragraphs, each with what follows it, as a list; a run of one as it was."""
    if len(run) < 2:
        return [node for _, item in run for node in item]
    items = [{"tag": "item", "num": f"{number[1]}.",
              "children": [{**first, "text": first["text"][number.end():]}, *rest]}
             for number, (first, *rest) in run]
    return [{"tag": "blockList", "children": items}]


def numbered_lists(nodes: list[Node]) -> list[Node]:
    """``nodes`` with each run of numbered paragraphs as a list, at every depth."""
    out: list[Node] = []
    run: list[tuple[re.Match[str], list[Node]]] = []
    for node in nodes:
        node = {**node, "children": numbered_lists(node["children"])} if node["children"] else node
        number = _number(node)
        if number is not None and int(number[1]) == 1:
            out += _items(run)
            run = [(number, [node])]
        elif number is not None and int(number[1]) == len(run) + 1:
            run.append((number, [node]))
        elif run and number is None and node["tag"] in ITEM_PARTS:
            run[-1][1].append(node)
        else:
            out += _items(run)
            run = []
            out.append(node)
    return out + _items(run)
