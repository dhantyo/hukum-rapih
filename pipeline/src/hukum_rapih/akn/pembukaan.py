"""The parts of the Pembukaan, named in the stored Bluebell text (decision 0037, plan step 4).

``mark`` names each paragraph and list of a text's PREAMBLE with the part it belongs to, with
Bluebell's block attributes: ``P{name menimbang} …``, ``BLOCKLIST{name mengingat}``. A part opens
on a line of ``pdf/vocabulary.py`` (a Pembukaan head or an opening line); a paragraph or list that
opens none goes on with the part before it. The head line of a list ("Menimbang:") becomes the
list's introduction (of recitals and citations; a formula keeps its own). ``akn/build.py`` turns the named blocks into Akoma Ntoso's ``formula``,
``recitals`` and ``citations`` (``FORMULA``, ``RECITALS``, ``CITATIONS``).

``strip_mark`` gives a marked line back as it was, for the readers of the stored text.
"""

from __future__ import annotations

import re

from lxml import etree

from ..pdf.vocabulary import OPENING_LINES, PEMBUKAAN_HEADS, Wording
from .cites import link

# what each part becomes in Akoma Ntoso
FORMULA = frozenset({"frasa", "jabatan", "persetujuan", "keputusan"})
RECITALS = frozenset({"menimbang", "mendengar", "memperhatikan"})
CITATIONS = frozenset({"mengingat"})

MARK_RE = re.compile(r"^(\s*)(P|BLOCKLIST)\{name (\w+)\}(?: |$)")
INDENT = "  "


def strip_mark(line: str) -> str:
    """A marked line as it was before ``mark``: ``P{name x} text`` -> ``text``,
    ``BLOCKLIST{name x}`` -> ``BLOCKLIST``."""
    return MARK_RE.sub(lambda m: m[1] + ("BLOCKLIST" if m[2] == "BLOCKLIST" else ""), line, count=1)


def _opens(text: str, rows: tuple[Wording, ...]) -> str | None:
    unescaped = text.removeprefix("\\")
    return next((w.part for w in rows if re.match(rf"(?:{w.pattern})(?:\s|:|$)", unescaped)), None)


def _part_of(text: str, current: str | None) -> str | None:
    """The part a paragraph of the Pembukaan opens, or ``current`` that it goes on with. The
    President named after "Dengan Persetujuan Bersama DPR …" is the approval's, not a jabatan."""
    head = _opens(text, PEMBUKAAN_HEADS) or _opens(text, OPENING_LINES)
    if head is None or (head == "jabatan" and current == "persetujuan"):
        return current
    return head


def _units(lines: list[str]) -> list[list[str]]:
    """The PREAMBLE's blocks: a line at its first indent and the deeper or blank lines under it."""
    units: list[list[str]] = []
    for line in lines:
        if line.startswith(INDENT) and not line.startswith(INDENT * 2) or not units:
            units.append([line])
        else:
            units[-1].append(line)
    return units


def _is_list(unit: list[str]) -> bool:
    return unit[0].strip() == "BLOCKLIST"


def _named(unit: list[str], part: str | None, intro: list[str]) -> list[str]:
    """``unit`` with the name of its part; ``intro``: the head paragraph a list opens with."""
    if part is None:
        return unit
    if _is_list(unit):
        head = [f"{INDENT * 2}{line.strip()}" for line in intro if line.strip()]
        return [f"{INDENT}BLOCKLIST{{name {part}}}", *head, *([""] if head else []), *unit[1:]]
    return [f"{INDENT}P{{name {part}}} {unit[0].strip()}", *unit[1:]]


def _mark_units(units: list[list[str]]) -> list[str]:
    out: list[str] = []
    current: str | None = None
    k = 0
    while k < len(units):
        unit = units[k]
        if not unit[0].strip() or MARK_RE.match(unit[0]):
            out += unit
        elif _is_list(unit):
            out += _named(unit, current, [])
        else:
            current = _part_of(unit[0].strip(), current)
            heads_list = k + 1 < len(units) and _is_list(units[k + 1]) and current in RECITALS | CITATIONS
            out += _named(units[k + 1], current, unit) if heads_list else _named(unit, current, [])
            k += heads_list
        k += 1
    return out


def mark(text: str) -> str:
    """``text`` with its PREAMBLE's parts named; a text already marked is returned as it is."""
    lines = text.split("\n")
    start = next((k for k, ln in enumerate(lines) if ln == "PREAMBLE"), None)
    if start is None:
        return text
    end = next((k for k in range(start + 1, len(lines)) if lines[k][:1].isalpha()), len(lines))
    marked = _mark_units(_units(lines[start + 1:end]))
    return "\n".join([*lines[:start + 1], *marked, *lines[end:]])


# --------------------------------------------------------------------------- the Akoma Ntoso tree

# container, its child, and the short forms of their eIds (Akoma Ntoso naming convention)
_SHAPE = {
    **{part: ("formula", None, "formula", None) for part in FORMULA},
    **{part: ("recitals", "recital", "recs", "rec") for part in RECITALS},
    **{part: ("citations", "citation", "cits", "cit") for part in CITATIONS},
}


def _el(like: etree._Element, tag: str, **attrs: str) -> etree._Element:
    return etree.Element(etree.QName(like, tag).text, attrs)


def _entries(element: etree._Element) -> list[tuple[str, list[etree._Element]]]:
    """A named block's entries as (number, block elements): a list's items, or the paragraph
    itself, unnumbered."""
    if etree.QName(element).localname == "p":
        return [("", [element])]
    return [(item.findtext("{*}num") or "", [c for c in item if etree.QName(c).localname != "num"])
            for item in element.iterfind("{*}item")]


def _intro(element: etree._Element) -> str | None:
    found = element.find("{*}listIntroduction")
    return "".join(found.itertext()) if found is not None else None


def _unique(eid: str, used: set[str]) -> str:
    """The entry's id, with a count after it when its number came before: a sublist the parser
    runs into the list numbers from 1 again (2026-12-24: PP 6/1967's Mengingat 5, a minister's
    decisions 1. to 8.)."""
    found, n = eid, 1
    while found in used:
        n += 1
        found = f"{eid}_{n}"
    used.add(found)
    return found


def _container(part: str, blocks: list[etree._Element], n: int) -> etree._Element:
    tag, child_tag, short, child_short = _SHAPE[part]
    first = blocks[0]
    eid = f"preamble__{short}_{n}"
    # the schema allows ``name`` on a formula only; recitals and citations carry it as class
    box = _el(first, tag, **{"name" if tag == "formula" else "class": part, "eId": eid})
    if tag == "formula":
        for p in blocks:
            p.attrib.pop("name", None)
            box.append(p)
        return box
    if (intro := _intro(first)) is not None:
        wrap = etree.SubElement(box, etree.QName(first, "intro").text, eId=f"{eid}__intro_1")
        etree.SubElement(wrap, etree.QName(first, "p").text).text = intro
    k, used = 0, set()
    for block in blocks:
        for num, content in _entries(block):
            k += 1
            entry_id = _unique(f"{eid}__{child_short}_{num.rstrip('.') or k}", used)
            entry = etree.SubElement(box, etree.QName(first, child_tag).text, eId=entry_id)
            if num:
                etree.SubElement(entry, etree.QName(first, "num").text).text = num
            for c in content:
                c.attrib.pop("name", None)
                entry.append(c)
                for p in c.iter("{*}p"):
                    link(p)
    return box


def shape(xml: etree._Element) -> None:
    """Turn the named blocks of the preamble into ``formula``, ``recitals`` and ``citations``;
    a run of blocks of one part is one container. Unnamed blocks stay as they are."""
    preamble = next(xml.iter("{*}preamble"), None)
    if preamble is None:
        return
    blocks = list(preamble)
    for child in blocks:
        preamble.remove(child)
    counts: dict[str, int] = {}
    for part, run in _runs(blocks):
        if part is None:
            preamble.extend(run)
            continue
        tag = _SHAPE[part][0]
        counts[tag] = counts.get(tag, 0) + 1
        preamble.append(_container(part, run, counts[tag]))


def _runs(blocks: list[etree._Element]) -> list[tuple[str | None, list[etree._Element]]]:
    """Blocks of one part in a row, a new run at each list with its own head: UU 26/2009 prints
    "Menimbang:" twice, each over its list."""
    runs: list[tuple[str | None, list[etree._Element]]] = []
    for block in blocks:
        part = block.get("name") if block.get("name") in _SHAPE else None
        if runs and runs[-1][0] == part and _intro(block) is None:
            runs[-1][1].append(block)
        else:
            runs.append((part, [block]))
    return runs
