"""Passages for semantic retrieval, derived from the exported law records."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any, NamedTuple

from .search import text_records

MAX_CHARS = 1400
OVERLAP_CHARS = 120


def _chunks(text: str) -> list[str]:
    chunks = []
    start = 0

    while start < len(text):
        end = min(start + MAX_CHARS, len(text))
        if end < len(text):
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


class CurrentText(NamedTuple):
    """The newest text the corpus has of one law. ``incomplete`` says that a known change is
    missing from it."""

    page: str
    text: dict[str, Any]
    title: str
    citation: str
    law_title: str
    effective_date: str | None
    status: str | None
    incomplete: bool


def current_texts(stage: Path) -> Iterator[CurrentText]:
    """Every law of the stage once: its merged text where there is one, else its own."""
    merged_records = [
        json.loads(path.read_text(encoding="utf-8"))
        for path in sorted((stage / "collections").glob("*/latest.json"))
    ]
    merged_paths = {_page(record["base"]["href"]) for record in merged_records}

    for path in sorted((stage / "laws").glob("*/*/*/index.json")):
        law = json.loads(path.read_text(encoding="utf-8"))
        page = _page(law["path"])
        if page in merged_paths or law["text"] is None:
            continue
        yield CurrentText(
            page=page,
            text=law["text"],
            title=law["subject"] or law["title"],
            citation=law["cite"],
            law_title=law["title"],
            effective_date=law["date"],
            status=law["status"],
            incomplete=bool(law.get("unread") or law.get("amendmentCount")),
        )

    for record in merged_records:
        status = record["status"]
        yield CurrentText(
            page=_page(record["base"]["href"]),
            text=record["text"],
            title=record["title"],
            citation=record["base"]["label"],
            law_title=record["baseTitle"],
            effective_date=record.get("date"),
            status=status["key"] if status is not None else None,
            incomplete=record["incomplete"] or bool(record.get("unread")),
        )


def _passages(law: CurrentText) -> list[dict[str, Any]]:
    passages = []

    for record in text_records(law.page, law.title, law.text, {}):
        for position, content in enumerate(_chunks(record.content)):
            identity = "\0".join((record.url, record.label, str(position), content))
            passage: dict[str, Any] = {
                "id": hashlib.sha256(identity.encode("utf-8")).hexdigest(),
                "text": content,
                "href": record.url,
                "title": law.law_title,
                "label": record.label,
                "citation": law.citation,
                "incomplete": law.incomplete,
            }
            if law.effective_date is not None:
                passage["effective_date"] = law.effective_date
            if law.status is not None:
                passage["status"] = law.status
            passages.append(passage)

    return passages


def _write_passages(stream, passages: list[dict[str, Any]]) -> int:
    for passage in passages:
        stream.write(json.dumps(passage, ensure_ascii=False, separators=(",", ":")))
        stream.write("\n")
    return len(passages)


def export_rag_chunks(stage: Path) -> str:
    """Write reader-sized passages from standalone and latest consolidated law texts."""
    output = stage / "rag" / "chunks.jsonl"
    output.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with output.open("x", encoding="utf-8", newline="\n") as stream:
        for law in current_texts(stage):
            count += _write_passages(stream, _passages(law))

    if count == 0:
        raise ValueError("The corpus has no law passages for RAG")

    return f"Exported {count} RAG passages"
