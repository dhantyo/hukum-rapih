"""A law's Lampiran on pages of their own, apart from the law's reader text: a treaty or a budget
runs to MBs, so a long Lampiran is cut into pages of about ``PAGE_BYTES``.

    laws/<jenis>/<n>/<year>/lampiran/<k>/index.json   the first page of the k-th Lampiran (from 1)
    laws/<jenis>/<n>/<year>/lampiran/<k>/<p>/index.json its p-th page, from 2
"""

from __future__ import annotations

import json
import re
from itertools import takewhile
from typing import Any

from .reader_text import Lampiran, Node
from .write import UNDEFINED

# 2026-12-14, dev server: UU 12/2011's Lampiran II (465 KB of HTML) renders in 0.7 s; UU 60/2024's
# one Lampiran (9.8 MB of JSON) did not render at all
PAGE_BYTES = 400_000

# "dimuat dalam Lampiran Undang-undang ini", "tercantum dalam lampiran dan merupakan bagian yang tidak
# terpisahkan dari Undang-Undang ini"; 2026-12-14: 219 UU and Perppu say so and their text holds no
# Lampiran, most of them budgets of the 1950s whose tables were not read
# 2026-12-25: so do some 600 PP and Perpres, among them those whose map sheets no text can show
NAMES_ITS_LAMPIRAN = re.compile(
    r"(?i)\blampiran(?:-lampiran)?\b[^.;]{0,60}?"
    r"\b(?:undang-undang|peraturan (?:pemerintah(?: pengganti undang-undang)?|presiden))\s+ini\b")
UNREAD = Lampiran("Lampiran", [], missing=True)
PICTURES_PATH = "/gambar/"          # the site serves R2's ``pictures/<image>`` here


def _size(node: Node) -> int:
    return len(json.dumps(node, ensure_ascii=False))


def _pieces(node: Node) -> list[Node]:
    """``node`` whole, or when it is too long, copies of it that each hold a run of its children;
    a table's heading rows head each copy (2026-12-16: UU 1/2021's tariff schedule runs to 371
    printed pages of 18 columns)."""
    if not node["children"] or _size(node) <= PAGE_BYTES:
        return [node]
    head = list(takewhile(_is_head_row, node["children"])) if node["tag"] == "table" else []
    runs = split(node["children"][len(head):])
    return [{**node, "children": [*head, *run]} for run in runs]


def _is_head_row(row: Node) -> bool:
    return all(cell["tag"] == "th" for cell in row["children"])


def split(nodes: list[Node]) -> list[list[Node]]:
    """``nodes`` in pages of at most ``PAGE_BYTES`` each, but for a node with no children that is
    longer on its own; a long node goes on over several pages, its heading on each."""
    pages: list[list[Node]] = [[]]
    size = 0
    for piece in (p for node in nodes for p in _pieces(node)):
        piece_size = _size(piece)
        if pages[-1] and size + piece_size > PAGE_BYTES:
            pages.append([])
            size = 0
        pages[-1].append(piece)
        size += piece_size
    return pages


def named_lampiran(bluebell: str) -> list[Lampiran]:
    """``[UNREAD]`` when the body of the Bluebell text ``bluebell`` names a Lampiran of the law's own,
    for a law whose text holds none: its page then says so and points to the PDF."""
    body = bluebell.split("\nATTACHMENT", 1)[0]
    return [UNREAD] if NAMES_ITS_LAMPIRAN.search(" ".join(body.split())) else []


def lampiran_pages(path: str, record: dict[str, Any], lampiran: list[Lampiran],
                   pictures: dict[str, list[dict]]) -> dict[str, dict]:
    """Every page of a law's Lampiran, by its file under the law's folder ``path``. ``record`` holds
    the law's fields each page shows (cite, year, subject, pdf); ``pictures`` the kept pictures
    by Lampiran name, shown on its first page; one whose Lampiran the text names otherwise is
    shown on the first Lampiran."""
    names = [part.name for part in lampiran]
    elsewhere = [p for name, listed in pictures.items() if name not in names for p in listed]
    files = {}
    for number, part in enumerate(lampiran, start=1):
        pages = split(part.nodes)
        for page, nodes in enumerate(pages, start=1):
            folder = f"lampiran/{number}/" + (f"{page}/" if page > 1 else "")
            files[f"{folder}index.json"] = {**record, "path": path, "number": number, "page": page,
                                            "pages": len(pages), "names": names, "nodes": nodes,
                                            "missing": part.missing,
                                            "pictures": [*pictures.get(part.name, []),
                                                         *(elsewhere if number == 1 else [])]
                                            if page == 1 else UNDEFINED}
    return files
