"""The Pagefind index the question page (``/tanya/``) reads: one record per pasal of a law in force,
in its current wording.

The site's search index holds each law's own text, so it would find a pasal by wording that was
amended since. A pasal is quoted here as an answer, so repealed laws and amending laws (their
changes are in the merged text) are left out, and a pasal of a text that lacks a known change
carries the filter ``belum_lengkap``.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from pathlib import Path

from .pagefind_index import Record, write_index
from .rag import CurrentText, current_texts
from .search import article_records

ASK_INDEX = "ask"

_AMENDING_TITLE = re.compile(r"Perubahan\b", re.IGNORECASE)
_NO_STATUS_TYPES = ("/uud/",)      # the UUD's record has no status (decision 0063)


def _answers(law: CurrentText) -> bool:
    in_force = law.status == "berlaku" or law.page.startswith(_NO_STATUS_TYPES)
    return in_force and not _AMENDING_TITLE.match(law.title)


def ask_records(stage: Path) -> Iterator[Record]:
    for law in current_texts(stage):
        if not _answers(law):
            continue
        filters = {"jenis": [law.page.split("/")[1]]}
        if law.incomplete:
            filters["belum_lengkap"] = ["ya"]
        yield from article_records(law.page, law.title, law.text, filters)


def export_ask_index(stage: Path) -> str:
    """Write ``stage/ask``; returns the report line."""
    records = list(ask_records(stage))
    if not records:
        raise ValueError("The corpus has no pasal in force to answer from")
    write_index(records, stage / ASK_INDEX)
    return f"Indexed {len(records)} pasal in force for questions"
