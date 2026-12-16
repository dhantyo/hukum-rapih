"""The versions of a law family, from the base law's ``history`` (``history.py``, decision
0010): the text as enacted, then one merged version per amending law
(``web/src/lib/versions.ts``). Before them, one row for each law the base replaced, linking to
that law's own page (decision 0058): a law's versions are its own."""

from __future__ import annotations

from dataclasses import dataclass, field

from .koleksi import Koleksi, ordinal
from .regulations import Regulation, cite_id


@dataclass(frozen=True)
class VersionRow:
    kind: str                       # point | missing
    label: str                      # "Teks asli", "Setelah UU 3/2020", "Perubahan kedua"
    sub: str                        # "perubahan pertama · 76 diubah, 52 baru, 20 dihapus"
    date: str | None
    in_force: bool                  # the latest point of a law in force
    point: dict | None = None       # the history point of a ``point`` row
    href: str | None = None
    ids: list[str] = field(default_factory=list)   # the laws the row stands for; none when missing


def point_href(koleksi: Koleksi, point: dict, latest: dict) -> str:
    """URL of one point: the original text is the law page; the latest merged version is the
    Koleksi page; older merged versions have a dated page under it."""
    if point["kind"] == "asli":
        return f"/{koleksi.base.path}"
    if point["id"] == latest["id"]:
        return f"/{koleksi.path}"
    date = "null" if point["date"] is None else point["date"]        # as JavaScript prints null
    return f"/{koleksi.path}{date}/"


def _counts(counts: dict | None) -> str:
    if not counts:
        return ""
    parts = [(counts["diubah"], "diubah"), (counts["disisipkan"], "baru"),
             (counts["dihapus"], "dihapus")]
    return ", ".join(f"{n} {word}" for n, word in parts if n)


def _replaced_row(law: Regulation) -> VersionRow:
    """The row of a law the base replaced: it points at that law's own address, and has no
    versions of its own here and nothing to compare."""
    point = {"id": law.id, "kind": "asli", "date": law.tanggal_penetapan}
    return VersionRow("point", cite_id(law.id), "digantikan", law.tanggal_penetapan, False,
                      point, f"/{law.path}", [law.id])


def version_rows(koleksi: Koleksi, lineage: list[Regulation]) -> list[VersionRow]:
    """The rows of the "Versi" list, oldest first, with known but missing amendments as rows:
    the laws the base replaced (``lineage``, oldest first), then the base's own versions."""
    base = koleksi.base
    history = base.history
    if not history or len(history["points"]) < 2:
        return []
    latest = history["points"][-1]
    in_force = (base.status or "") not in ("dicabut", "tidak_berlaku")
    rows: list[VersionRow] = [_replaced_row(law) for law in lineage]
    missing_so_far = seen = 0
    for point in history["points"]:
        if point["kind"] == "gabungan":
            missing = point.get("missing_before") or 0
            for n in range(missing - missing_so_far):
                rows.append(VersionRow("missing", f"Perubahan {ordinal(seen + n + 1)}",
                                       "belum tersedia di sini", None, False))
            seen = max(seen + 1 + (missing - missing_so_far), point.get("order") or 0)
            missing_so_far = missing
        is_latest = point["id"] == latest["id"]
        asli = point["kind"] == "asli"
        if asli:
            label, sub = "Teks asli", cite_id(base.id)
        else:
            label = f"Setelah {' dan '.join(cite_id(i) for i in point.get('after') or [])}"
            sub = " · ".join(filter(None, [
                f"perubahan {ordinal(point['order'])}" if point.get("order") else "",
                _counts(point.get("counts")),
                "belum lengkap" if point.get("complete") is False else ""]))
        rows.append(VersionRow(
            "point", label, sub, point["date"], is_latest and in_force, point,
            point_href(koleksi, point, latest) if asli or base.has_text else None,
            [base.id] if asli else list(point.get("after") or [])))
    return rows
