"""``collections/<slug>/*.json``: the records of the collection pages
(``web/scripts/export-collections.ts``). A collection whose base law has a text gets one
merged record per version (``latest.json`` and ``<date>.json``) and, when its amendments can
be read pasal by pasal, ``perubahan.json`` and the ``comparisons/`` of its versions. Any other collection gets ``timeline.json``.
"""

from __future__ import annotations

import re
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

from ..akn.build import to_akn_tree
from ..history import undone_by
from .koleksi import Koleksi
from .laws import Laws
from .merge import Merged, merged_doc
from .reader_text import Document, read_document, reader_text_of, resolve_text_links
from .regulations import Regulation, cite_id
from .timeline import status_of, timeline_record
from .version_comparison import write_comparisons
from .version_history import compare_data
from .versions import VersionRow, has_page
from .write import UNDEFINED, js_object, write_json

_SLUG = re.compile(r"[a-z0-9-]+")
_VERSION_NAME = re.compile(r"latest|[0-9]{4}-[0-9]{2}-[0-9]{2}")


def _citation(laws: Laws, law_id: str, target: str) -> dict[str, Any]:
    """An amending law of ``target``, linked to where it makes its changes."""
    href = laws.change_href(law_id, target)
    return {"label": cite_id(law_id), "href": UNDEFINED if href is None else href}


def _amending(laws: Laws, koleksi: Koleksi) -> list[dict[str, Any]]:
    """The amending laws of the base, oldest first, each as the strip names it."""
    return [_citation(laws, member.id, koleksi.base.id) for member in laws.collections.members(koleksi)
            if member.role == "perubahan"]


def _unapplied(laws: Laws, base: Regulation, point: dict) -> list[dict[str, Any]]:
    """The amending laws up to ``point`` with an instruction the merged text lacks, each once, oldest
    first; ``whole`` when none of its changes is in the text. Those undone by then do not count."""
    points = base.history["points"]
    so_far = points[1:points.index(point) + 1]
    applied = {change["by"] for change in base.history["changes"]}
    lacking = dict.fromkeys(entry["by"] for p in so_far for entry in p.get("not_applied") or []
                            if entry["affects_wording"])
    return [{**_citation(laws, by, base.id), "whole": by not in applied}
            for by in lacking if by not in undone_by(so_far)]


def _version_row(row: VersionRow) -> dict[str, Any]:
    return {"label": row.label, "date": row.date,
            "href": UNDEFINED if row.href is None else row.href, "sub": row.sub,
            "missing": row.kind == "missing", "inForce": row.in_force, "ids": row.ids}


def _merged_record(laws: Laws, koleksi: Koleksi, merged: Merged,
                   rows: list[VersionRow]) -> dict[str, Any]:
    base, point = koleksi.base, merged.point
    source = laws.regulations.text_law(base)
    return {
        "date": point.get("date", UNDEFINED),
        "title": koleksi.name if koleksi.named else base.subject or base.title,
        "baseTitle": base.title,
        "status": status_of(base.status),
        "amended": laws.regulations.amendment_count(base),
        "base": {"label": cite_id(base.id), "href": f"/{base.path}"},
        # whose Penjelasan stands under the text, when the base only enacts a Perppu
        "textOf": UNDEFINED if source.id == base.id else cite_id(source.id),
        "amendments": [_citation(laws, i, base.id) for i in point.get("after") or []],
        "amendedBy": _amending(laws, koleksi),
        "versions": [_version_row(row) for row in rows],
        "incomplete": point.get("complete") is False or bool(merged.unreadable),
        "missing": point.get("missing_before") or 0,
        "unreadable": list(merged.unreadable),
        "unapplied": _unapplied(laws, base, point),
        "notes": js_object(merged.notes.items()),
        "unread": laws.unread_changes(
            base, None if point is base.history["points"][-1] else point["date"]) or UNDEFINED,
        "text": resolve_text_links(reader_text_of(merged.document), laws.regulations.page_of_work),
    }


def _version_records(laws: Laws, koleksi: Koleksi, original: Document) -> dict[str, dict]:
    """The merged record of every version we can write, by file name; a later point with the
    same date replaces an earlier one."""
    points = koleksi.base.history["points"] if koleksi.base.history else []
    rows = laws.rows_of(koleksi)
    records: dict[str, dict] = {}
    for point in points:
        is_latest = point is points[-1]
        if point["kind"] == "asli" or not has_page(point, points[-1]):
            continue
        merged = merged_doc(laws, koleksi, point["id"], original)
        if merged is None:
            continue
        name = "latest" if is_latest else point["date"]
        if not _VERSION_NAME.fullmatch(name):
            raise ValueError(f"Invalid collection version: {name}")
        records[name] = _merged_record(laws, koleksi, merged, rows)
    return records


def _read_original(job: tuple[Path, str]) -> Document:
    """The text of one base law (runs in a worker process)."""
    path, akn = job
    return read_document(to_akn_tree(path.read_text(encoding="utf-8"), akn))


def export_collection(laws: Laws, koleksi: Koleksi, original: Document | None,
                      directory: Path) -> None:
    """Write the records of one collection into ``directory``; ``original`` is the text of its
    base law, None when we have none."""
    records: dict[str, Any] = {}
    if original is not None:
        if laws.has_amendment_steps(koleksi.base):
            records["perubahan"] = compare_data(laws, koleksi.base, original)
            write_comparisons(directory / "comparisons", records["perubahan"])
        records.update(_version_records(laws, koleksi, original))
    if "latest" not in records:
        records["timeline"] = timeline_record(laws, koleksi, original)
    for name, record in records.items():
        write_json(directory / f"{name}.json", record, newline=False)


def export_collections(laws: Laws, stage: Path) -> str:
    """Write ``collections/<slug>/*.json`` for every collection into ``stage``; the base laws'
    texts are read in worker processes."""
    collections = laws.collections.all
    for koleksi in collections:
        if not _SLUG.fullmatch(koleksi.slug):
            raise ValueError(f"Invalid collection slug: {koleksi.slug}")
    sources = [laws.regulations.text_law(k.base) for k in collections if k.base.has_text]
    jobs = [(source.folder / source.text_version["text"], source.akn) for source in sources]
    with ProcessPoolExecutor() as pool:
        originals = pool.map(_read_original, jobs)                 # in the order of ``collections``
        for koleksi in collections:
            original = next(originals) if koleksi.base.has_text else None
            export_collection(laws, koleksi, original, stage / "collections" / koleksi.slug)
    return f"Exported {len(collections)} collections"
