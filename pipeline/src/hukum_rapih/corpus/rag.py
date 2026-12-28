"""Passages for semantic retrieval, derived from the exported law records."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any

from .search import text_records

MAX_CHARS = 1400
OVERLAP_CHARS = 120
# the space before a new ayat: "… rupiah). (4) Setiap Orang", not the reference "ayat (4) huruf a"
_AYAT_START = re.compile(r"(?<=[.;]) (?=\(\d+[a-z]?\) )")


def _last_ayat_start(text: str, start: int, end: int) -> int | None:
    starts = [match.start() for match in _AYAT_START.finditer(text, start, end)]
    return starts[-1] if starts else None


def _chunks(text: str) -> list[str]:
    """``text`` in pieces of at most ``MAX_CHARS``. A piece ends where an ayat ends when it can, so
    a rule stays with its amounts; one cut inside an ayat overlaps the next."""
    chunks = []
    start = 0

    while start < len(text):
        end = min(start + MAX_CHARS, len(text))
        if end < len(text):
            ayat = _last_ayat_start(text, start + MAX_CHARS // 2, end)
            if ayat is not None:
                chunks.append(text[start:ayat])
                start = ayat + 1
                continue

            boundary = text.rfind(" ", start + MAX_CHARS // 2, end)
            if boundary > start:
                end = boundary

        chunks.append(text[start:end])
        if end == len(text):
            break

        start = max(start + 1, end - OVERLAP_CHARS)
        while start < end and not text[start].isspace():
            start += 1

    return chunks


def _page(path: str) -> str:
    return f"{path.rstrip('/')}/"


def _law_name(title: str, subject: str | None) -> str:
    """The law's full name with what it is about, when the record gives that."""
    return title if not subject or subject == title else f"{title} ({subject})"


def _passages(
    *,
    page: str,
    text: dict[str, Any],
    subject: str | None,
    citation: str,
    law_title: str,
    effective_date: str | None,
    status: str | None,
    incomplete: bool,
) -> list[dict[str, Any]]:
    passages = []

    for record in text_records(page, law_title, text, {}):
        for position, content in enumerate(_chunks(record.content)):
            identity = "\0".join((record.url, record.label, str(position), content))
            passage: dict[str, Any] = {
                "id": hashlib.sha256(identity.encode("utf-8")).hexdigest(),
                "text": content,
                "law": page,
                "href": record.url,
                "title": _law_name(law_title, subject),
                "label": record.label,
                "citation": citation,
                "incomplete": incomplete,
            }
            if effective_date is not None:
                passage["effective_date"] = effective_date
            if status is not None:
                passage["status"] = status
            passages.append(passage)

    return passages


def _write_passages(stream, passages: list[dict[str, Any]]) -> int:
    for passage in passages:
        stream.write(json.dumps(passage, ensure_ascii=False, separators=(",", ":")))
        stream.write("\n")
    return len(passages)


def export_rag_chunks(stage: Path) -> str:
    """Write reader-sized passages from standalone and latest consolidated law texts."""
    law_files = sorted((stage / "laws").glob("*/*/*/index.json"))
    merged_files = sorted((stage / "collections").glob("*/latest.json"))
    merged_paths = {
        _page(json.loads(path.read_text(encoding="utf-8"))["base"]["href"])
        for path in merged_files
    }

    output = stage / "rag" / "chunks.jsonl"
    output.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with output.open("x", encoding="utf-8", newline="\n") as stream:
        for path in law_files:
            law = json.loads(path.read_text(encoding="utf-8"))
            page = _page(law["path"])
            if page in merged_paths or law["text"] is None:
                continue
            count += _write_passages(
                stream,
                _passages(
                    page=page,
                    text=law["text"],
                    subject=law["subject"],
                    citation=law["cite"],
                    law_title=law["title"],
                    effective_date=law["date"],
                    status=law["status"],
                    incomplete=False,
                ),
            )

        for path in merged_files:
            record = json.loads(path.read_text(encoding="utf-8"))
            status = record["status"]
            count += _write_passages(
                stream,
                _passages(
                    page=_page(record["base"]["href"]),
                    text=record["text"],
                    subject=record["title"],
                    citation=record["base"]["label"],
                    law_title=record["baseTitle"],
                    effective_date=record.get("date"),
                    status=status["key"] if status is not None else None,
                    incomplete=record["incomplete"],
                ),
            )

    if count == 0:
        raise ValueError("The corpus has no law passages for RAG")

    return f"Exported {count} RAG passages"
