"""``law-catalog.json`` and ``listings/``: what the search box, the home page and ``/peraturan/``
read (``web/src/server/records/listings.ts`` and ``web/src/lib/catalog-record.ts``).

Only what the release holds is listed: the catalog and the listings read the stage's ``laws/``
and ``drafts/`` folders, so they never point at a page that was not written.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from .drafts import load_ruus, versions
from .koleksi import Koleksi
from .laws import Laws
from .regulations import ORDINALS, SITE_TYPES, STATUS_LABEL, Regulation, Regulations, cite_id
from .titles import tanggal
from .write import write_json

RECENT_LAWS = 20
LATEST_LAWS = 8


# --- the catalog -------------------------------------------------------------------------

def _law_entry(laws: Laws, law: Regulation) -> dict[str, Any]:
    return {
        "id": law.id, "s": laws.short_name(law), "c": law.short_cite, "t": law.subject or law.title,
        "n": law.number or "", "y": law.year, "st": law.status,
        "m": [a["id"] for a in laws.regulations.listed_amends(law)],
        "k": laws.regulations.amendment_count(law), "u": f"/{law.path}",
    }


def _draft_entry(bill: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": f"ruu_{bill['slug']}", "s": bill.get("short_name"), "c": "RUU", "t": bill["title"],
        "n": "", "y": 0, "st": "ruu", "m": [], "k": 0, "u": f"/ruu/{bill['slug']}/",
    }


def _member_role(role: str, order: int | None) -> str:
    if role == "perubahan":
        number = order or 0
        word = ORDINALS[number] if 0 <= number < len(ORDINALS) else number
        return f"perubahan {word}"
    return "pokok" if role == "pokok" else "dicabut"


def _koleksi_entry(laws: Laws, koleksi: Koleksi) -> dict[str, Any]:
    return {
        "slug": koleksi.slug, "name": koleksi.name, "named": koleksi.named, "t": koleksi.title,
        "a": list(koleksi.aliases), "k": laws.regulations.amendment_count(koleksi.base),
        "u": f"/{koleksi.path}",
        "mem": [[m.id, _member_role(m.role, m.order)] for m in laws.collections.members(koleksi)],
    }


# --- the listings ------------------------------------------------------------------------

def _has_text(law: Regulation) -> bool:
    return any(v.get("text") for v in law.versions)


def law_row(laws: Laws, law: Regulation) -> dict[str, Any]:
    """One row of a list of laws (``/peraturan/``, a topic): ``LawRow`` in
    ``web/src/server/records/listings.ts``."""
    relations = law.relationships
    return {
        "u": f"/{law.path}", "title": law.subject or law.title, "short": laws.short_name(law),
        "cite": law.short_cite,
        "status": None if law.status is None else {
            "key": law.status, "label": STATUS_LABEL.get(law.status, law.status)},
        "date": None if law.tanggal_penetapan is None else tanggal(law.tanggal_penetapan),
        "changed": laws.regulations.amendment_count(law) if relations["amended_by"] else 0,
        "amends": [cite_id(a["id"]) for a in laws.regulations.listed_amends(law)],
        "hasText": _has_text(law),
    }


def _latest(laws: Laws, listed: list[Regulation]) -> list[dict[str, Any]]:
    """The laws last enacted, newest first; those of one day keep the order of ``listed``. A law
    whose date is unknown is left out. ``revokes`` is what the record says it repeals as a whole."""
    dated = sorted((law for law in listed if law.tanggal_penetapan),
                   key=lambda law: law.tanggal_penetapan or "", reverse=True)
    return [{**law_row(laws, law), "revokes": [cite_id(i) for i in law.relationships["revokes"]]}
            for law in dated[:LATEST_LAWS]]


def _overview(laws: Laws, listed: list[Regulation]) -> dict[str, Any]:
    """``recent`` opens ``/peraturan/``, by year and number; ``latest`` is the home page's, by date."""
    return {"recent": [law_row(laws, law) for law in listed[:RECENT_LAWS]],
            "latest": _latest(laws, listed)}


def _draft_row(bill: dict[str, Any]) -> dict[str, Any]:
    stages = bill["stages"]
    texts = versions(bill)
    short_name = bill.get("short_name")
    last = stages[-1] if stages else None
    return {
        "slug": bill["slug"], "name": bill["title"] if short_name is None else short_name,
        "title": bill["title"], "versions": len(texts),
        "last": None if last is None else {
            "stage": last["stage"], "note": last.get("note"), "date": tanggal(last["date"])},
        "changes": {"from": texts[0]["id"], "to": texts[-1]["id"]} if len(texts) > 1 else None,
    }


# --- the files ---------------------------------------------------------------------------

def _written_paths(regulations: Regulations, stage: Path) -> set[str]:
    """The site paths of the laws and drafts that ``stage`` holds."""
    laws = {f"/{law.path}" for law in regulations.all
            if (stage / "laws" / law.path / "index.json").is_file()}
    if not laws:
        raise ValueError("The release contains no exported law documents")
    return laws | {f"/ruu/{index.parent.name}/" for index in (stage / "drafts").glob("*/index.json")}


def export_catalog(laws: Laws, data_dir: Path, stage: Path) -> str:
    """Write ``law-catalog.json`` and ``listings/`` into ``stage``, after ``laws/`` and
    ``drafts/``. A release that lacks some law lists only the pages it has."""
    regulations = laws.regulations
    paths = _written_paths(regulations, stage)
    complete = all(f"/{law.path}" in paths for law in regulations.all if law.type in SITE_TYPES)
    bills = load_ruus(data_dir)

    catalog = [*(_law_entry(laws, law) for law in regulations.all), *map(_draft_entry, bills)]
    published = {
        "laws": [entry for entry in catalog
                 if entry["u"] in paths or (complete and entry["c"] != "RUU")],
        "koleksi": [_koleksi_entry(laws, k) for k in laws.collections.all] if complete else [],
    }
    write_json(stage / "law-catalog.json", published)

    listed = [law for law in regulations.all
              if law.type in SITE_TYPES and (complete or f"/{law.path}" in paths)]
    listings = stage / "listings"
    write_json(listings / "overview.json", _overview(laws, listed))
    write_json(listings / "drafts.json",
               [_draft_row(bill) for bill in bills if f"/ruu/{bill['slug']}/" in paths])
    return f"Listed {len(published['laws'])} laws, {len(published['koleksi'])} collections"
