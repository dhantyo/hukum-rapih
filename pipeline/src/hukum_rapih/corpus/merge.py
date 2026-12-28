"""The merged text of a law family at one point in time (decision 0010): the base law's text as
enacted, with each amending law's pasal changes applied in order, up to that point
(``web/src/lib/merge.ts``). What could not be applied stays visible: an unreadable new wording
keeps the previous text and is marked.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, replace
from itertools import groupby
from operator import itemgetter

from ..amendments import PART_PASAL, Line, merged_lines, pasal_order
from ..history import undone_by
from .koleksi import Koleksi
from .laws import Laws
from .pasal import collect_pasal
from .reader_text import Document, Node
from .regulations import cite_id
from .write import UNDEFINED

_LAST_ART_ID = re.compile(r"art_[^_]+\Z")


@dataclass(frozen=True)
class Merged:
    document: Document
    point: dict
    notes: dict[str, list[dict]]    # per pasal number, "BAB XA" or part, oldest first: who changed it and how
    unreadable: dict[str, None]     # pasal whose latest change could not be read (an ordered set)


def _before(a: str, b: str) -> bool:
    """Whether pasal ``a`` comes before pasal ``b`` (27 before 27A before 28)."""
    return pasal_order(a) < pasal_order(b)


def lines_to_nodes(lines: list[dict]) -> list[Node]:
    """A pasal's new wording (lines with their numbers and depth) as Akoma Ntoso-like nodes."""
    root: Node = {"tag": "content", "children": []}
    stack = [(root, -1)]
    for line in lines:
        paragraph: Node = {"tag": "p", "text": line["text"], "children": []}
        while len(stack) > 1 and stack[-1][1] >= line["indent"]:
            stack.pop()
        if line["num"]:
            tag = "paragraph" if line["indent"] == 0 and line["num"].startswith("(") else "point"
            node: Node = {"tag": tag, "num": line["num"],
                          "children": [paragraph] if line["text"] else []}
            stack[-1][0]["children"].append(node)
            stack.append((node, line["indent"]))
        else:
            stack[-1][0]["children"].append(paragraph)
    return root["children"]


def _clone(node: Node) -> Node:
    return {**node, "children": [_clone(child) for child in node["children"]]}


def _articles(nodes: list[Node], found: list[tuple[Node, list[Node]]]) -> list[tuple[Node, list[Node]]]:
    """Every article in a tree with its parent's child list, in reading order."""
    for node in nodes:
        if node["tag"] == "article":
            found.append((node, nodes))
        else:
            _articles(node["children"], found)
    return found


def _wording(laws: Laws, change: dict, target: str) -> dict | None:
    """The new wording of the pasal of ``target`` that ``change`` made, as its amending law prints it."""
    if change.get("instruction") is None:
        return None
    data = laws.amending_law(change["by"], target)
    instruction = next((i for i in data["instructions"] if i["n"] == change["instruction"]), None) \
        if data else None
    return next((p for p in instruction["pasal"] if p["num"] == change["pasal"]), None) \
        if instruction else None


def _insert_article(body: list[Node], everything: list[tuple[Node, list[Node]]],
                    pasal: str, children: list[Node]) -> None:
    """A new pasal goes after the last pasal that comes before it (27A after 27), in that BAB."""
    previous = next((a for a in reversed(everything)
                     if a[0].get("num") and _before(a[0]["num"], pasal)), None)
    renamed = f"art_{pasal}"
    previous_id = previous[0].get("eId") if previous else None
    e_id = _LAST_ART_ID.sub(lambda _: renamed, previous_id, count=1) if previous_id else renamed
    node: Node = {"tag": "article", "num": pasal, "eId": e_id, "children": children}
    if previous:
        siblings = previous[1]
        siblings.insert(next(i for i, s in enumerate(siblings) if s is previous[0]) + 1, node)
    else:
        body.append(node)


def _part_article(body: list[Node], numeral: str, part: str) -> Node:
    """The pasal ``numeral`` of the UUD's ``part`` ("Aturan Tambahan"), put in last when the part has none:
    what stood there without a pasal, the two ayat of 1945, is then replaced."""
    chapter = next((n for n in body if n["tag"] == "chapter" and n.get("num") is None
                    and (n.get("heading") or "").title() == part), None)
    if chapter is None:
        chapter = {"tag": "chapter", "eId": f"chp_{part.split()[1].lower()}", "heading": part.upper(), "children": []}
        body.append(chapter)
    articles = [n for n in chapter["children"] if n["tag"] == "article"]
    found = next((a for a in articles if a.get("num") == numeral), None)
    if found is None:
        found = {"tag": "article", "num": numeral, "eId": f"{chapter.get('eId')}__art_{numeral}", "children": []}
        chapter["children"] = [*articles, found]
    return found


def _renumber(body: list[Node], notes: dict[str, list[dict]], pasal: str, renumbered: dict[str, str]) -> str:
    """Give ``pasal``, or some of its ayat, another number; the number the pasal has then."""
    everything = _articles(body, [])
    found = next((a[0] for a in everything if a[0].get("num") == pasal), None)
    if found is None:
        return pasal
    if pasal not in renumbered:
        for ayat in found["children"]:
            if ayat.get("num") in renumbered:
                ayat["num"] = renumbered[ayat["num"]]
        return pasal
    new = renumbered[pasal]
    found["num"], found["eId"] = new, _LAST_ART_ID.sub(f"art_{new}", found["eId"])
    notes[new] = notes.pop(pasal, [])
    return new


def _with_heading(body: list[Node], bab: dict) -> str:
    """Give ``body`` the heading of a BAB an amendment prints, and say what that did. A new BAB takes the
    pasal from its first one to the end of the BAB they stood in; one that ends leaves its pasal to the
    BAB before it (Perubahan Keempat puts Pasal 16 in Bab III)."""
    chapters = [n for n in body if n["tag"] == "chapter"]
    chapter = next((n for n in chapters if n.get("num") == bab["num"]), None)
    if chapter is not None and bab["first"] is None:
        _move(chapter["children"], chapters[chapters.index(chapter) - 1])
        chapter["children"] = []
        return "dihapus"
    if chapter is not None:
        chapter["heading"] = bab["title"]
        return "diubah"
    home, at = next((c, i) for c in chapters for i, n in enumerate(c["children"]) if n.get("num") == bab["first"])
    new: Node = {"tag": "chapter", "num": bab["num"], "eId": f"chp_{bab['num']}", "heading": bab["title"],
                 "children": []}
    _move(home["children"][at:], new)
    del home["children"][at:]
    body.insert(next(i for i, n in enumerate(body) if n is home) + 1, new)
    return "disisipkan"


def _move(articles: list[Node], chapter: Node) -> None:
    chapter["children"] = [*chapter["children"],
                           *({**a, "eId": f"{chapter['eId']}__art_{a.get('num')}"} for a in articles)]


def _headings(laws: Laws, by: str, target: str) -> list[dict]:
    data = laws.amending_law(by, target)
    return [bab for instruction in data["instructions"] for bab in instruction["bab"]] if data else []


def _note(laws: Laws, koleksi: Koleksi, by: str, kind: str) -> dict:
    href = laws.change_href(by, koleksi.base.id)
    return {"kind": kind, "label": cite_id(by), "href": UNDEFINED if href is None else href}


def merged_doc(laws: Laws, koleksi: Koleksi, point_id: str, original: Document) -> Merged | None:
    """The merged text of ``koleksi`` at history point ``point_id``, without the changes an MK
    ruling up to that point undid (decision 0082); None for the text as enacted."""
    history = koleksi.base.history
    points = history["points"] if history else []
    up_to = next((i for i, point in enumerate(points) if point["id"] == point_id), -1)
    if up_to < 1:
        return None
    body = [_clone(node) for node in original.body]
    notes: dict[str, list[dict]] = {}
    unreadable: dict[str, None] = {}
    included = {point["id"] for point in points[1:up_to + 1]}
    undone = undone_by(points[:up_to + 1])
    applied = (c for c in history["changes"] if c["point"] in included and c["by"] not in undone)
    for by, changes in groupby(applied, key=itemgetter("by")):
        for change in changes:
            pasal = change["pasal"]
            everything = _articles(body, [])
            part = PART_PASAL.fullmatch(pasal)
            found = _part_article(body, part[1], part[2]) if part else \
                next((a[0] for a in everything if a[0].get("num") == pasal), None)
            wording = _wording(laws, change, koleksi.base.id)
            if change["type"] == "dinomori":
                kind = "dinomori"
                pasal = _renumber(body, notes, pasal, wording["renumbered"])
            elif change["type"] == "dihapus":
                kind = "dihapus"
                if found:
                    found["children"] = []
            elif change["wording"] != "read" or not (wording and wording["lines"]):
                kind = "unreadable"
            else:
                lines = [Line(**line) for line in wording["lines"]]
                if found and wording["ayat"]:           # some ayat only: the others stay
                    old = [Line(x.num, x.text, x.indent) for x in collect_pasal([found])[0].lines]
                    lines = merged_lines(old, lines, wording["ayat"])
                children = lines_to_nodes([asdict(line) for line in lines])
                kind = "disisipkan" if change["type"] == "disisipkan" or not found else "diubah"
                if found:
                    found["children"] = children
                else:
                    _insert_article(body, everything, pasal, children)
            if kind == "unreadable":
                unreadable[pasal] = None
            elif not (wording or {}).get("ayat"):    # new wording of some ayat leaves the rest unread
                unreadable.pop(pasal, None)
            if part and kind != "dihapus":      # its pasal count from I as the other part's do: one note, on the part
                notes[part[2].upper()] = [_note(laws, koleksi, by, "diubah")]
            else:
                notes.setdefault(part[1] if part else pasal, []).append(
                    {**_note(laws, koleksi, by, kind), "by": UNDEFINED if part else by})
        for bab in _headings(laws, by, koleksi.base.id):
            kind = _with_heading(body, bab)
            notes.setdefault(f"BAB {bab['num']}", []).append(_note(laws, koleksi, by, kind))
    return Merged(replace(original, body=body), points[up_to], notes, unreadable)
