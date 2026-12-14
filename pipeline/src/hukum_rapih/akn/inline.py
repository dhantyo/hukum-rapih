"""Wrap spans of a paragraph's plain text in inline Akoma Ntoso elements (decision 0037)."""

from __future__ import annotations

from dataclasses import dataclass, field

from lxml import etree


@dataclass(frozen=True)
class Span:
    start: int
    end: int
    tag: str
    attrs: dict[str, str] = field(default_factory=dict)


def wrap(p: etree._Element, spans: list[Span]) -> None:
    """Wrap each span (in order, not overlapping) of ``p``'s text in its element. A paragraph
    that already holds inline elements, or no span, is left as it is."""
    text = p.text or ""
    if len(p) or not spans:
        return
    p.text = text[:spans[0].start]
    for span, after in zip(spans, [*spans[1:], None], strict=True):
        el = etree.SubElement(p, etree.QName(p, span.tag).text, span.attrs)
        el.text = text[span.start:span.end]
        el.tail = text[span.end:after.start if after else len(text)]
