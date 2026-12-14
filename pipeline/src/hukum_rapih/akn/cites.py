"""The regulations and pasal a Pembukaan entry cites, as Akoma Ntoso ``ref`` (decision 0037).

``refs`` finds, in the text of a Mengingat or Menimbang entry, each regulation named with its
number and year ("Undang-Undang Nomor 6 Tahun 2011", "Undang-undang No. 74 tahun 1957",
"Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2022"), the constitution ("Undang-Undang
Dasar Negara Republik Indonesia Tahun 1945", "Undang-undang Dasar Sementara") and each "Pasal 20"
in the same clause before it. A regulation links to its Work's FRBR URI, a pasal to the URI and
the reader's anchor (``#pasal-20``). The stored Bluebell stays as printed (decision 0021); the
links are made at build.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from lxml import etree

from ..relations import UUDS

# The law part follows relations.CITE (which reads titles, UU and Perppu only) and adds the
# kinds a Mengingat cites. A regex is enough here: an entry links the law and each "Pasal N",
# not the ayat and huruf the planned references layer reads (docs/ARCHITECTURE.md).

# the constitution's Work, as data/peraturan/uud/1945/uud_1945/uud_1945.yaml has it
UUD_AKN = "/akn/id/act/1945/uud"
_UU = r"Undang[\s-]*[Uu]ndang"
# kind -> how it is printed; the longer names first, so "Peraturan Pemerintah Pengganti …" is no PP
KINDS = (
    ("perppu", rf"Peraturan\s+Pemerintah\s+Pengganti\s+{_UU}"),
    ("uu-drt", rf"{_UU}\s+Darurat"),
    ("pp", r"Peraturan\s+Pemerintah"),
    ("perpres", r"Peraturan\s+Presiden"),
    ("keppres", r"Keputusan\s+Presiden"),
    ("uu", rf"{_UU}(?!\s+Dasar)"),
)
LAW_RE = re.compile(
    "(?:" + "|".join(f"(?P<{kind.replace('-', '_')}>{printed})" for kind, printed in KINDS) + ")"
    r"(?:\s+Republik\s+Indonesia)?\s+(?:Nomor|No\.?)\s*(?P<num>\d+[A-Z]?)(?P<drt>\s*Drt\.?)?\s*,?\s+[Tt]ahun\s+(?P<year>\d{4})\b"
    rf"|(?P<uud>{_UU}\s+Dasar(?:\s+Negara\s+Republik\s+Indonesia)?(?:\s+[Tt]ahun)?\s+(?:19)?45)\b"
    rf"|(?P<uuds>{_UU}\s+Dasar\s+Sementara)",
    re.IGNORECASE)
PASAL_RE = re.compile(r"\b[Pp]asal\s+(\d+[A-Z]?)\b")


@dataclass(frozen=True)
class Ref:
    start: int
    end: int
    href: str


def _work(m: re.Match) -> str:
    if m["uud"]:
        return UUD_AKN
    if m["uuds"]:
        kind, number, year = UUDS.split("_")
        return f"/akn/id/act/{kind}/{year}/{number}"
    # "Undang-undang Nomor 1 Drt Tahun 1951" names a UU Darurat after its number
    kind = "uu-drt" if m["drt"] else next(kind for kind, _ in KINDS if m[kind.replace("-", "_")])
    return f"/akn/id/act/{kind}/{m['year']}/{m['num']}"


def refs(text: str) -> list[Ref]:
    """The references in ``text``, in order. A pasal counts only in the clause before its
    regulation: after the last ";" since the regulation before. The UUDS's pasal are not linked:
    its text is UU 7/1950's Lampiran, whose own pasal the anchors name."""
    out: list[Ref] = []
    since = 0
    for m in LAW_RE.finditer(text):
        work = _work(m)
        clause = max(since, text.rfind(";", since, m.start()) + 1)
        if not m["uuds"]:
            out += [Ref(p.start(), p.end(), f"{work}#pasal-{p[1].lower()}")
                    for p in PASAL_RE.finditer(text, clause, m.start())]
        out.append(Ref(m.start(), m.end(), work))
        since = m.end()
    return out


def link(p: etree._Element) -> None:
    """Wrap each reference in a paragraph of plain text in a ``ref``; a paragraph that already
    holds inline elements is left as it is."""
    text = p.text or ""
    if len(p) or not (found := refs(text)):
        return
    p.text = text[:found[0].start]
    for ref, after in zip(found, [*found[1:], None], strict=True):
        el = etree.SubElement(p, etree.QName(p, "ref").text, href=ref.href)
        el.text = text[ref.start:ref.end]
        el.tail = text[ref.end:after.start if after else len(text)]
