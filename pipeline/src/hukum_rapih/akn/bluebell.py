"""Structural blocks (pdf/structure.py) -> Bluebell text.

Bluebell (https://laws.africa/bluebell/, by Laws.Africa) is a plain-text markup that maps 1:1
to Akoma Ntoso, the OASIS standard for legal documents. We store Bluebell text in git because
it diffs cleanly, and generate Akoma Ntoso XML from it at build time (akn/build.py).

Indonesian structure -> Akoma Ntoso:

    BAB -> chapter          Pasal -> article        ayat (1) -> paragraph
    Bagian -> part          huruf a. / angka 1. -> point (nested by level)
    Paragraf -> subpart     Penjelasan -> attachment (Umum / Pasal demi Pasal as parts)
    Menimbang / Mengingat -> preamble     signature block -> conclusions
    the wording an amending law quotes -> QUOTE (embeddedStructure), under the change's text
"""

from __future__ import annotations

import json
import re
from itertools import groupby

from ..pdf.structure import LAMPIRAN_NUMBER_RE, Block, Document
from .pembukaan import mark

# Words that start a Bluebell block when they open a line; text that happens to start with one
# must be escaped.
KEYWORDS = {
    "ALINEA", "ANNEXURE", "APPENDIX", "ART", "ARTICLE", "ATTACHMENT", "BLOCKLIST", "BODY",
    "BOOK", "BULLETS", "CHAP", "CHAPTER", "CLAUSE", "CONCLUSIONS", "CROSSHEADING", "DIVISION",
    "FOOTNOTE", "INDENT", "ITEM", "ITEMS", "LEVEL", "LIST", "LONGTITLE", "P", "PARA", "PARAGRAPH",
    "PART", "POINT", "PREAMBLE", "PREFACE", "PROVISO", "QUOTE", "RULE", "SCHEDULE", "SEC",
    "SECTION", "SUBCHAP", "SUBCHAPTER", "SUBCLAUSE", "SUBDIVISION", "SUBHEADING", "SUBLIST",
    "SUBPARA", "SUBPARAGRAPH", "SUBPART", "SUBRULE", "SUBSEC", "SUBSECTION", "SUBTITLE",
    "TABLE", "TC", "TH", "TITLE", "TOME", "TR", "TRANSITIONAL",
}
INDENT = "  "
RANK = {"Ayat": 0, "Huruf": 1, "Angka": 2}
# under an amending law's Pasal I, II …, 'Angka n' is the n-th change, above the ayat of the
# pasal it quotes (UU 13/2022: 'Angka 10' / 'Pasal 78' / 'Ayat (1)')
RANK_AMENDING = {"Angka": -1, "Ayat": 0, "Huruf": 1}


def escape(text: str) -> str:
    """Escape Bluebell inline markup (**bold**, //italics//, __underline__, {{...}}) and
    line-start keywords, leaving ordinary text such as 'dan/atau' untouched."""
    text = text.replace("\\", "\\\\")
    for pair in ("**", "//", "__", "{{"):
        text = text.replace(pair, "\\" + pair)
    # a keyword can carry a class or attributes: "P.Madu" (an island, Perpres 116/2024), "PART{…}"
    first = re.split(r"[\s.{]", text, maxsplit=1)[0]
    if first in KEYWORDS or text.startswith("*"):
        text = "\\" + text
    return text


def num(label: str) -> str:
    """Bluebell numbers end at whitespace-dash or end of line."""
    return label.replace(" - ", " \\- ")


class Writer:
    def __init__(self) -> None:
        self.out: list[str] = []
        self.depth = 0      # of the last paragraph written: a quote goes under it

    def line(self, depth: int, text: str = "") -> None:
        self.out.append(f"{INDENT * depth}{text}".rstrip())

    def para(self, depth: int, text: str) -> None:
        if text:
            self.line(depth, escape(text))
            self.line(depth)
            self.depth = depth

    def heading(self, depth: int, keyword: str, label: str, title: str = "") -> None:
        number = f" {num(label)}" if label else ""
        self.line(depth, f"{keyword}{number} -{(' ' + escape(title)) if title else ''}")


def _strip(label: str, prefix: str) -> str:
    return label[len(prefix):].strip() if label.startswith(prefix) else label


def to_bluebell(doc: Document) -> str:
    w = Writer()
    # Lampiran (annexes) are written as attachments after everything else, wherever they stood;
    # notes about the copy last, as a Catatan attachment (plan section 4)
    blocks, lampiran, notes = [], [], []
    for b in doc.blocks:
        if b.kind == "catatan":
            notes.append(b)
        elif b.kind == "lampiran":
            lampiran.append([b])
        elif b.kind in {"lampiran_text", "lampiran_table"} and lampiran:
            lampiran[-1].append(b)
        else:
            blocks.append(b)
    body_start = next((k for k, b in enumerate(blocks)
                       if b.kind in {"bab", "pasal", "bagian", "paragraf"}), len(blocks))
    _front(w, blocks[:body_start])

    w.line(0, "BODY")
    rest = blocks[body_start:]
    end = next((k for k, b in enumerate(rest) if b.kind == "penjelasan"), len(rest))
    penjelasan = rest[end:]
    closing = [b for b in rest[:end] if b.kind == "closing"]
    _structure(w, [b for b in rest[:end] if b.kind != "closing"], 1)

    if closing:
        w.line(0, "CONCLUSIONS")
        for b in closing:
            w.para(1, re.sub(r"\s*RANCANGAN\W*$", "", b.text))
    if penjelasan:
        _penjelasan(w, penjelasan)
    for group in lampiran:
        w.line(0, f"ATTACHMENT {escape(attachment_name(group[0].label))}")
        w.line(1, f"PART - {escape(group[0].label)}")
        for b in group[1:]:
            LAMPIRAN_WRITERS[b.kind](w, b)
    if notes:
        w.line(0, "ATTACHMENT Catatan")
        for b in notes:
            w.para(1, b.text)
    return mark("\n".join(w.out).rstrip() + "\n")


def _span_attributes(span: dict | None) -> str:
    named = {"rowspan": span["rows"], "colspan": span["cols"]} if span else {}
    shown = "|".join(f"{name} {n}" for name, n in named.items() if n > 1)
    return f"{{{shown}}}" if shown else ""


def _table(w: Writer, b: Block) -> None:
    """A Lampiran table (S44): its header rows as TH cells, the rest TC, a cell's lines each a
    paragraph; an empty cell stays empty, a cell over several rows or columns says so."""
    table = json.loads(b.text)
    spans = {(s["row"], s["col"]): s for s in table.get("spans", [])}
    covered = {(s["row"] + r, s["col"] + c) for s in spans.values() for r in range(s["rows"])
               for c in range(s["cols"])} - spans.keys()
    w.line(2, "TABLE")
    for k, row in enumerate(table["rows"]):
        w.line(3, "TR")
        for col, cell in enumerate(row):
            if (k, col) in covered:
                continue
            w.line(4, ("TH" if k < table["header"] else "TC") + _span_attributes(spans.get((k, col))))
            for text in cell.split("\n"):
                w.para(5, text)
    w.line(2)


LAMPIRAN_WRITERS = {"lampiran_text": lambda w, b: w.para(2, b.text), "lampiran_table": _table}


def attachment_name(label: str) -> str:
    """A Lampiran's short name from its printed heading: "Lampiran" and its number as printed
    ("LAMPIRAN II" is "Lampiran II", "LAMPIRAN. 1" "Lampiran 1"); a longer heading ("LAMPIRAN
    UNDANG-UNDANG 1950 No. 12") is the PART under it."""
    number = LAMPIRAN_NUMBER_RE.match(label)
    return f"Lampiran {number[1]}" if number else "Lampiran"


def _structure(w: Writer, blocks: list[Block], base: int, inside: bool = False) -> None:
    """Headings, pasal, ayat, items and text from depth ``base``. A run of the wording an
    amending law quotes goes in a QUOTE under the paragraph before it, written the same way
    (``inside`` the quote, a block not quoted would end it)."""
    depth = {"bab": base, "bagian": base, "paragraf": base, "pasal": base}
    level = base      # depth of the current container's children
    pasal_depth = base
    ayat_depth: int | None = None
    in_pasal = False     # a list or text between a heading and the first Pasal is plain text
    for other, run in groupby(blocks, key=lambda b: b.quoted != inside):
        if other:
            under = w.depth
            w.line(under, "QUOTE")
            _structure(w, list(run), under + 1, not inside)
            continue
        for b in run:
            if b.kind == "bab":
                depth = {"bab": base, "bagian": base + 1, "paragraf": base + 1, "pasal": base + 1}
                w.heading(base, "CHAPTER", _strip(b.label, "BAB"), b.text)
                w.line(0)
                in_pasal, ayat_depth, level = False, None, base + 1
            elif b.kind == "bagian":
                d = depth["bagian"]
                depth["paragraf"] = depth["pasal"] = d + 1
                w.heading(d, "PART", _strip(b.label, "Bagian"), b.text)
                w.line(0)
                in_pasal, ayat_depth, level = False, None, d + 1
            elif b.kind == "paragraf":
                d = depth["paragraf"]
                depth["pasal"] = d + 1
                w.heading(d, "SUBPART", _strip(b.label, "Paragraf"), b.text)
                w.line(0)
                in_pasal, ayat_depth, level = False, None, d + 1
            elif b.kind == "pasal":
                pasal_depth = depth["pasal"]
                w.heading(pasal_depth, "ART", _strip(b.label, "Pasal"), b.text)
                level, ayat_depth, in_pasal = pasal_depth + 1, None, True
            elif not in_pasal:
                w.para(level, f"{b.label} {b.text}".strip() if b.kind != "text" else b.text)
            elif b.kind == "ayat":
                ayat_depth = pasal_depth + 1
                w.line(ayat_depth, f"PARA {b.label}")
                w.para(ayat_depth + 1, b.text)
                level = ayat_depth + 1
            elif b.kind == "item":
                d = (ayat_depth + 1 if ayat_depth is not None else pasal_depth + 1) + b.level - 1
                w.line(d, f"POINT {b.label}")
                w.para(d + 1, b.text)
            elif b.kind == "text":
                w.para(level if ayat_depth is None else ayat_depth + 1, b.text)


def _front(w: Writer, blocks: list[Block]) -> None:
    title = [b for b in blocks if b.kind == "title"]
    if title:
        w.line(0, "PREFACE")
        for b in title:
            w.para(1, b.text)
    rest = [b for b in blocks if b.kind != "title"]
    if not rest:
        return
    w.line(0, "PREAMBLE")
    in_list = False
    for b in rest:
        if b.kind == "item":
            if not in_list:
                w.line(1, "BLOCKLIST")
                in_list = True
            w.line(2, f"ITEM {b.label}")
            w.para(3, b.text)
            continue
        in_list = False
        if b.kind == "preamble":
            w.para(1, f"{b.label}:{(' ' + b.text) if b.text else ''}" if b.label else b.text)
        else:
            w.para(1, b.text)


def _rank(label: str, ranks: dict[str, int]) -> int:
    """'(2)' printed without 'Ayat' is an ayat label too."""
    return ranks["Ayat" if label.startswith("(") else label.split(" ", 1)[0]]


def _penjelasan(w: Writer, blocks: list[Block]) -> None:
    w.line(0, "ATTACHMENT Penjelasan")
    head = blocks[0]
    level, open_labels, ranks = 1, [], RANK
    lists = 0       # nesting of the open list, 0: none
    if head.text:
        w.line(1, "PART - PENJELASAN")
        w.para(2, head.text)
        level = 2   # paragraphs before any part or pasal belong to the heading's part
    for b in blocks[1:]:
        if b.kind == "item":
            # a list in the explanation's prose: a block list (content, so paragraphs and more
            # lists may follow it in any order), a nested one inside its item
            d = level + 2 * (b.level - 1)
            if b.level > lists:
                w.line(d, "BLOCKLIST")
            lists = b.level
            w.line(d + 1, f"ITEM {num(b.label)}")
            w.para(d + 2, b.text)
            continue
        lists = 0
        if b.kind == "umum":
            w.line(1, "PART I - UMUM")
            level = 2
        elif b.kind == "pasal_demi_pasal":
            w.line(1, "PART II - PASAL DEMI PASAL")
            level = 2
        elif b.kind == "p_pasal":
            w.heading(2, "ART", _strip(b.label, "Pasal"))
            level, open_labels = 3, []
            ranks = RANK_AMENDING if re.fullmatch(r"[IVXLC]+", _strip(b.label, "Pasal").strip()) else RANK
        elif b.kind == "p_label":
            # 'Ayat (1)' > 'Huruf a' > 'Angka 3': explanation headings within a Pasal, nested
            # under the closest open heading of a higher rank.
            rank = _rank(b.label, ranks)
            while open_labels and open_labels[-1] >= rank:
                open_labels.pop()
            d = 3 + len(open_labels)
            open_labels.append(rank)
            w.line(d, f"PARA {num(b.label)}")
            w.para(d + 1, b.text)
            level = d + 1
        elif b.kind == "closing":
            w.para(1, b.text)
        else:
            w.para(level, b.text)
