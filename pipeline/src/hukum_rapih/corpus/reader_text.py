"""The text of a law as the reader shows it: the Akoma Ntoso tree cut down to the parts the
page renders, plus the short pasal anchors (``web/src/lib/lawdoc.ts``, ``article-anchors.ts``,
``web/scripts/reader-text.ts``).

The tree comes from the lxml element ``akn.build.to_akn_tree`` makes from the stored Bluebell
text; an element parsed back from the generated XML gives the same tree.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from itertools import groupby
from typing import Any

from lxml import etree

from .jstext import collapse
from .numbered_paragraphs import numbered_lists
from .preamble_parts import part as preamble_part
from .write import js_object

# the elements the reader keeps; any other child (FRBR metadata, lists of notes) is dropped
_CONTAINERS = frozenset([
    "chapter", "part", "subpart", "article", "paragraph", "point", "item", "blockList", "intro",
    "content", "wrapUp", "mainBody", "body", "preface", "preamble", "conclusions", "p",
    "table", "tr", "th", "td",
])
_NOT_KEY = re.compile(r"[^0-9a-z]+")

Node = dict[str, Any]


def _tag(element: etree._Element) -> str | None:
    """The element's name without its namespace; None for a comment or processing instruction."""
    return etree.QName(element).localname if isinstance(element.tag, str) else None


def _children(element: etree._Element) -> Iterator[tuple[str, etree._Element]]:
    for child in element:
        name = _tag(child)
        if name is not None:
            yield name, child


def _text(element: etree._Element) -> str:
    return collapse("".join(element.itertext()))


def _node(element: etree._Element) -> Node:
    node: Node = {"tag": _tag(element), "children": []}
    if element.get("eId"):
        node["eId"] = element.get("eId")
    if node["tag"] in ("th", "td"):       # a cell over several rows or columns (rule S44)
        node |= {name: int(n) for name in ("rowspan", "colspan") if (n := element.get(name))}
    if node["tag"] == "p":
        node["text"] = _text(element)
        links = [{"text": _text(ref), "href": ref.get("href")} for ref in element.iterfind("{*}ref")]
        if links:
            node["links"] = links
        return node
    for name, child in _children(element):
        if name == "num":
            node["num"] = _text(child)
        elif name == "heading":
            node["heading"] = _text(child)
        elif name in _CONTAINERS:
            node["children"].append(_node(child))
        elif name == "block" and child.get("name") == "quote":
            node["children"].append(_quote(child))
    return node


def _quote(block: etree._Element) -> Node:
    """The wording an amending law quotes (Bluebell's QUOTE, rule S42): its own structure, shown
    under the change that brings it."""
    return {"tag": "quote", "children": [_node(child) for _, structure in _children(block)
                                         for name, child in _children(structure) if name in _CONTAINERS]}


def _part(root: etree._Element, name: str) -> list[Node]:
    element = next((child for tag, child in _children(root) if tag == name), None)
    if element is None:
        return []
    return [n for tag, child in _children(element) for n in _flat(tag, child)] if name == "preamble" \
        else _node(element)["children"]


def _flat(tag: str, element: etree._Element) -> list[Node]:
    """A preamble block as the reader shows it (akn/pembukaan.py): a part headed by its head with
    its text under it (``preamble_part``); its text is a formula's paragraphs, or recitals'
    and citations' list of numbered entries, or the paragraphs of entries without a number."""
    if tag == "formula":
        out = [_node(block) for name, block in _children(element) if name in _CONTAINERS]
        return preamble_part(tag, element.get("name"), element.get("eId"), out)
    if tag not in ("recitals", "citations"):
        return [_node(element)] if tag in _CONTAINERS else []
    out = [_node(p) for name, intro in _children(element) if name == "intro"
           for inner, p in _children(intro) if inner == "p"]
    entries = [child for name, child in _children(element) if name in ("recital", "citation")]
    for numbered, run in groupby(entries, key=lambda e: e.find("{*}num") is not None):
        if numbered:
            out.append({"tag": "blockList", "children": [{**_node(e), "tag": "item"} for e in run]})
        else:
            out += [_node(p) for e in run for name, p in _children(e) if name == "p"]
    return preamble_part(tag, element.get("class"), element.get("eId"), out)


def _penjelasan(root: etree._Element) -> list[Node]:
    for attachment in root.iter("{*}attachment"):
        if any(tag == "heading" and _text(child) == "Penjelasan" for tag, child in _children(attachment)):
            main_body = next(attachment.iter("{*}mainBody"), None)
            return numbered_lists(_node(main_body)["children"]) if main_body is not None else []
    return []


def _lampiran(root: etree._Element) -> list[Lampiran]:
    """Each Lampiran attachment (heading "Lampiran", "Lampiran II" …), in printed order."""
    found = []
    for attachment in root.iter("{*}attachment"):
        name = next((_text(child) for tag, child in _children(attachment) if tag == "heading"), "")
        main_body = next(attachment.iter("{*}mainBody"), None)
        if name.startswith("Lampiran") and main_body is not None:
            found.append(Lampiran(name, _node(main_body)["children"]))
    return found


def pasal_key(num: str) -> str:
    """Key used in pasal anchors: "27" -> "27", "45A" -> "45a"."""
    return _NOT_KEY.sub("", num.lower())


def article_aliases(body: list[Node]) -> dict[str, str]:
    """eId of every article -> its short anchor ("pasal-45a"); a repeated number keeps the
    first article's anchor only. A pasal an amending law quotes is the amended law's: no anchor."""
    aliases: dict[str, str] = {}
    taken: set[str] = set()

    def visit(node: Node) -> None:
        if node["tag"] == "article" and node.get("num") and node.get("eId"):
            alias = f"pasal-{pasal_key(node['num'])}"
            if alias not in taken:
                taken.add(alias)
                aliases[node["eId"]] = alias
        for child in node["children"]:
            if child["tag"] != "quote":
                visit(child)

    for node in body:
        visit(node)
    return aliases


@dataclass(frozen=True)
class Lampiran:
    """One Lampiran of a law, shown on a page of its own (a treaty or a budget runs to MBs)."""

    name: str
    nodes: list[Node]
    missing: bool = False           # the law names it, but its text does not hold it


@dataclass(frozen=True)
class Document:
    """The parts of a law the reader shows, as trees of nodes (``LawDoc`` in lawdoc.ts)."""

    preface: list[Node]
    preamble: list[Node]
    body: list[Node]
    conclusions: list[Node]
    penjelasan: list[Node]


def read_document(document: etree._Element) -> Document:
    """The parts of a law, from the ``akomaNtoso`` element."""
    root = next(child for _, child in _children(document))          # <act> / <bill>
    return Document(_part(root, "preface"), _part(root, "preamble"), _part(root, "body"),
                    _part(root, "conclusions"), _penjelasan(root))


PARTS = ("preface", "preamble", "body", "conclusions", "penjelasan")


def reader_text_of(document: Document) -> dict[str, Any]:
    """The ``text`` of a law's reader record."""
    return {
        "preface": document.preface,
        "preamble": document.preamble,
        "body": document.body,
        "conclusions": document.conclusions,
        "penjelasan": document.penjelasan,
        "anchors": js_object(article_aliases(document.body).items()),
    }


def read_lampiran(document: etree._Element) -> list[Lampiran]:
    """The Lampiran of a law, from the ``akomaNtoso`` element."""
    return _lampiran(next(child for _, child in _children(document)))


def reader_text(document: etree._Element) -> dict[str, Any]:
    """The ``text`` of a law's reader record, from the ``akomaNtoso`` element."""
    return reader_text_of(read_document(document))


def resolve_text_links(text: dict[str, Any], site_path: Callable[[str], str | None]) -> dict[str, Any]:
    """``resolve_links`` over every part of a reader text; returns the text."""
    for part in PARTS:
        resolve_links(text[part], site_path)
    return text


def resolve_links(nodes: list[Node], site_path: Callable[[str], str | None]) -> None:
    """Point each paragraph's links (an Akoma Ntoso Work, ``#pasal-5`` optional) at the site's
    page for it; a link to a regulation without a page is dropped, its words stay text."""
    for node in nodes:
        if "links" in node:
            kept = []
            for link in node["links"]:
                work, _, anchor = link["href"].partition("#")
                if (path := site_path(work)) is not None:
                    kept.append({**link, "href": path + (f"#{anchor}" if anchor else "")})
            if kept:
                node["links"] = kept
            else:
                del node["links"]
        resolve_links(node["children"], site_path)
