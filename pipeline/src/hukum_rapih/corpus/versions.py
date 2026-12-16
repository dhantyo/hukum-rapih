"""The versions of a law family, from the base law's ``history`` (``history.py``, decision
0010): the text as enacted, then one merged version per amending law
(``web/src/lib/versions.ts``); before them, those of the laws it replaced on the same matter."""

from __future__ import annotations

from dataclasses import dataclass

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
    law: Regulation | None = None   # whose text: the base law, or a law it replaced


def point_href(koleksi: Koleksi, law: Regulation, point: dict, latest: dict | None) -> str:
    """URL of one point of ``law``: its original text is its law page; the latest merged
    version is the Koleksi page; older merged versions, and every merged version of a law the
    base replaced (``latest`` None), have a dated page under it."""
    if point["kind"] == "asli":
        return f"/{law.path}"
    if latest is not None and point["id"] == latest["id"]:
        return f"/{koleksi.path}"
    date = "null" if point["date"] is None else point["date"]        # as JavaScript prints null
    return f"/{koleksi.path}{date}/"


def _counts(counts: dict | None) -> str:
    if not counts:
        return ""
    parts = [(counts["diubah"], "diubah"), (counts["disisipkan"], "baru"),
             (counts["dihapus"], "dihapus")]
    return ", ".join(f"{n} {word}" for n, word in parts if n)


def _point_rows(koleksi: Koleksi, law: Regulation, latest: dict | None,
                taken: set[str]) -> list[VersionRow]:
    """The rows of one law's points, with its known but missing amendments as rows. ``latest``:
    the base's latest point, None for a replaced law; ``taken``: the dates that already have a
    page (a replaced law's merged version on such a date gets none)."""
    in_force = latest is not None and (law.status or "") not in ("dicabut", "tidak_berlaku")
    replaced = latest is None
    rows: list[VersionRow] = []
    missing_so_far = seen = 0
    for point in law.history["points"]:
        if point["kind"] == "gabungan":
            missing = point.get("missing_before") or 0
            for n in range(missing - missing_so_far):
                rows.append(VersionRow("missing", f"Perubahan {ordinal(seen + n + 1)}",
                                       "belum tersedia di sini", None, False, law=law))
            seen = max(seen + 1 + (missing - missing_so_far), point.get("order") or 0)
            missing_so_far = missing
        asli = point["kind"] == "asli"
        if asli:
            label, sub = "Teks asli", cite_id(law.id)
        else:
            label = f"Setelah {' dan '.join(cite_id(i) for i in point.get('after') or [])}"
            sub = " · ".join(filter(None, [
                cite_id(law.id) if replaced else "",
                f"perubahan {ordinal(point['order'])}" if point.get("order") else "",
                _counts(point.get("counts")),
                "belum lengkap" if point.get("complete") is False else ""]))
        linked = asli or (law.has_text and not (replaced and point["date"] in taken))
        rows.append(VersionRow(
            "point", label, sub, point["date"], in_force and point is law.history["points"][-1],
            point, point_href(koleksi, law, point, latest) if linked else None, law))
        if linked and not asli:
            taken.add(point["date"])
    return rows


def original_point(law: Regulation) -> dict:
    """The one point of a law never amended: its text as enacted."""
    return {"id": law.id, "kind": "asli", "date": law.tanggal_penetapan}


def _replaced_rows(koleksi: Koleksi, law: Regulation, taken: set[str]) -> list[VersionRow]:
    if law.history:
        return _point_rows(koleksi, law, None, taken)
    point = original_point(law)
    return [VersionRow("point", "Teks asli", cite_id(law.id), law.tanggal_penetapan, False,
                       point, point_href(koleksi, law, point, None), law)]


def _unamended_base_row(koleksi: Koleksi) -> VersionRow:
    """A base never amended: its text as enacted is the latest version, the Koleksi page."""
    base = koleksi.base
    return VersionRow("point", "Teks asli", f"{cite_id(base.id)} · belum pernah diubah",
                      base.tanggal_penetapan, (base.status or "") not in ("dicabut", "tidak_berlaku"),
                      original_point(base), f"/{koleksi.path}", base)


def version_rows(koleksi: Koleksi, lineage: list[Regulation]) -> list[VersionRow]:
    """The rows of the "Versi" list, oldest first: the laws the base replaced (``lineage``,
    oldest first), then the base's own versions. Merged versions can only be built from the
    text of the law they merge into. None when there is only one version."""
    history = koleksi.base.history
    if history and len(history["points"]) > 1:
        taken = {point["date"] for point in history["points"][1:-1]}
        own = _point_rows(koleksi, koleksi.base, history["points"][-1], set())
    elif lineage:
        taken, own = set(), [_unamended_base_row(koleksi)]
    else:
        return []
    return [*(row for law in lineage for row in _replaced_rows(koleksi, law, taken)), *own]
