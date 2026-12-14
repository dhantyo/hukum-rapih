"""The Judul's parts marked in the preface: ``docType``, ``docNumber`` and ``docTitle``
(decision 0037, plan step 4).

"UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 12 TAHUN 2011 TENTANG PEMBENTUKAN …" gives the type
("UNDANG-UNDANG"), the number with its year ("NOMOR 12 TAHUN 2011") and the name after
"TENTANG". The words around them stay text: "REPUBLIK INDONESIA", "(PERPU)", and a page header
read into the title. A title the pattern does not fit (the UUD 1945, a year missing) is left
unmarked. The stored Bluebell stays as printed; the marks are made at build.
"""

from __future__ import annotations

import re

from lxml import etree

from .cites import KINDS
from .inline import Span, wrap

TITLE_RE = re.compile(
    "(?P<type>" + "|".join(printed for _, printed in KINDS) + r")\b.*?"
    r"(?P<number>\b(?:NOMOR|NO\.?)\s*\d+[A-Z]?\s*,?\s+TAHUN\s+\d{4})\b.*?"
    r"\bTENTANG\s+(?P<title>\S.*)$",
    re.IGNORECASE | re.DOTALL)


def spans(title: str) -> list[Span]:
    m = TITLE_RE.search(title)
    if not m:
        return []
    return [Span(m.start(part), m.end(part), tag)
            for part, tag in (("type", "docType"), ("number", "docNumber"), ("title", "docTitle"))]


def mark_title(xml: etree._Element) -> None:
    """Mark the type, number and name in the preface's first paragraph."""
    for p in xml.iterfind(".//{*}preface/{*}p"):
        wrap(p, spans((p.text or "").rstrip()))
        return
