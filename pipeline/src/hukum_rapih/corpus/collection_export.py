"""``collections/<slug>/*.json``: the records of the collection pages
(``web/scripts/export-collections.ts``). A collection whose base law has a text gets one
merged record per version (``latest.json`` and ``<date>.json``) and, when its amendments can
be read pasal by pasal, ``perubahan.json`` and the ``comparisons/`` of its versions. Any other collection gets ``timeline.json``.
"""

from __future__ import annotations

import re
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from pathlib import Path
from typing import Any

from ..akn.build import to_akn_tree
from .koleksi import Koleksi, Member
from .laws import Laws
from .merge import Merged, merged_doc
from .reader_text import Document, read_document, reader_text_of, resolve_text_links
from .regulations import cite_id
from .timeline import status_of, timeline_record
from .version_comparison import write_comparisons
from .version_history import compare_data
from .versions import VersionRow, original_point
from .write import UNDEFINED, js_object, write_json

_SLUG = re.compile(r"[a-z0-9-]+")
_VERSION_NAME = re.compile(r"latest|[0-9]{4}-[0-9]{2}-[0-9]{2}")
_FACT_ROLES = ("pokok", "perubahan", "pendahulu", "lain")


def _fact_label(member: Member) -> str:
    if member.role == "pokok":
        return "Undang-undang pokok"
    if member.role == "perubahan":
        label = "Perubahan" if not member.order else f"Perubahan ke-{member.order}"
        return f"{label} (penetapan {cite_id(member.enacts)})" if member.enacts else label
    if member.role == "pendahulu" and member.of:
        return f"Perubahan {cite_id(member.of)}"
    return "Menggantikan" if member.role == "pendahulu" else "Terkait"


def _citation(laws: Laws, law_id: str) -> dict[str, Any]:
    href = laws.href(law_id)
    return {"label": cite_id(law_id), "href": UNDEFINED if href is None else href}


def _facts(laws: Laws, koleksi: Koleksi) -> list[dict[str, Any]]:
    members = laws.collections.members(koleksi)
    cited = {member.id: _citation(laws, member.id) for member in members}
    return [{"label": _fact_label(member), "value": cited[member.id]["label"],
             "href": cited[member.id]["href"]}
            for role in _FACT_ROLES for member in members if member.role == role]


def _version_row(row: VersionRow) -> dict[str, Any]:
    return {"label": row.label, "date": row.date,
            "href": UNDEFINED if row.href is None else row.href, "sub": row.sub,
            "missing": row.kind == "missing", "inForce": row.in_force}


def _merged_record(laws: Laws, koleksi: Koleksi, merged: Merged,
                   rows: list[VersionRow]) -> dict[str, Any]:
    base, point = merged.base, merged.point
    return {
        "date": point.get("date", UNDEFINED),
        "title": koleksi.name if koleksi.named else koleksi.base.subject or koleksi.base.title,
        "baseTitle": base.title,
        "status": status_of(base.status),
        "amended": laws.regulations.amendment_count(base),
        "base": {"label": cite_id(base.id), "href": f"/{base.path}"},
        "amendments": [_citation(laws, i) for i in point.get("after") or []],
        "facts": _facts(laws, koleksi),
        "versions": [_version_row(row) for row in rows],
        "incomplete": point.get("complete") is False or bool(merged.unreadable),
        "missing": point.get("missing_before") or 0,
        "unreadable": list(merged.unreadable),
        "unapplied": [
            {"header": entry.get("header", UNDEFINED),
             "instruction": entry.get("instruction", UNDEFINED),
             "by": _citation(laws, entry["by"])}
            for entry in point.get("not_applied") or [] if entry.get("affects_wording")],
        "notes": js_object(merged.notes.items()),
        "text": resolve_text_links(reader_text_of(merged.document), laws.regulations.page_of_work),
    }


def _version_records(laws: Laws, koleksi: Koleksi, original: Document) -> dict[str, dict]:
    """The merged record of every version we can write, by file name; a later point with the
    same date replaces an earlier one."""
    points = koleksi.base.history["points"] if koleksi.base.history else []
    rows = laws.rows_of(koleksi)
    if rows and not points:                         # never amended: its own text is the latest
        unamended = Merged(original, original_point(koleksi.base), {}, {}, koleksi.base)
        return {"latest": _merged_record(laws, koleksi, unamended, rows)}
    records: dict[str, dict] = {}
    for point in points:
        is_latest = point is points[-1]
        if point["kind"] != "gabungan" or (not is_latest and not point.get("date")):
            continue
        merged = merged_doc(laws, koleksi, point["id"], original)
        if merged is None:
            continue
        name = "latest" if is_latest else point["date"]
        if not _VERSION_NAME.fullmatch(name):
            raise ValueError(f"Invalid collection version: {name}")
        records[name] = _merged_record(laws, koleksi, merged, rows)
    return records


def _replaced_records(laws: Laws, koleksi: Koleksi) -> dict[str, dict]:
    """The merged record of every version of the laws the base replaced that has a page of its
    own (``versions._point_rows``), by date."""
    rows = laws.rows_of(koleksi)
    records: dict[str, dict] = {}
    originals: dict[str, Document] = {}
    for row in rows:
        law = row.law
        if law is None or law is koleksi.base or row.href is None or row.point["kind"] == "asli":
            continue
        if law.id not in originals:
            originals[law.id] = _read_original((law.folder / law.text_version["text"], law.akn))
        merged = merged_doc(laws, replace(koleksi, base=law), row.point["id"], originals[law.id])
        if merged is not None:
            records[row.point["date"]] = _merged_record(laws, koleksi, merged, rows)
    return records


def _read_original(job: tuple[Path, str]) -> Document:
    """The text of one base law (runs in a worker process)."""
    path, akn = job
    return read_document(to_akn_tree(path.read_text(encoding="utf-8"), akn))


def export_collection(laws: Laws, koleksi: Koleksi, original: Document | None,
                      directory: Path) -> None:
    """Write the records of one collection into ``directory``; ``original`` is the text of its
    base law, None when we have none."""
    records: dict[str, Any] = _replaced_records(laws, koleksi)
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
    jobs = [(k.base.folder / k.base.text_version["text"], k.base.akn)
            for k in collections if k.base.has_text]
    with ProcessPoolExecutor() as pool:
        originals = pool.map(_read_original, jobs)                 # in the order of ``collections``
        for koleksi in collections:
            original = next(originals) if koleksi.base.has_text else None
            export_collection(laws, koleksi, original, stage / "collections" / koleksi.slug)
    return f"Exported {len(collections)} collections"
