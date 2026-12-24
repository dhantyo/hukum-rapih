"""The versions of a law family, from the base law's ``history`` (``history.py``, decision
0010): the text as enacted, then one merged version per amending law
(``web/src/lib/versions.ts``). Only the base law's own versions: a law the base replaced is a
different work, shown as a relation and not as a row (decision 0058)."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .koleksi import Koleksi, ordinal
from .regulations import cite_id

_DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")


def has_page(point: dict, latest: dict) -> bool:
    """Whether a point gets a page of its own: the original, the latest, or an older merged
    version dated to the day. The UUD 1945's first two amendments are dated by year only
    (decision 0027), and a year is no address."""
    return point["kind"] == "asli" or point["id"] == latest["id"] or bool(
        point.get("date") and _DAY.fullmatch(point["date"]))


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
    Koleksi page; older merged versions have a dated page under it. Only for a point that
    ``has_page``."""
    if point["kind"] == "asli":
        return f"/{koleksi.base.path}"
    if point["id"] == latest["id"]:
        return f"/{koleksi.path}"
    return f"/{koleksi.path}{point['date']}/"


def ruling_names(point: dict) -> str:
    """"Putusan MK 1/PUU-XII/2014 dan 2/PUU-XII/2014", the rulings of a ``putusan`` point."""
    return f"Putusan MK {' dan '.join(point['putusan'])}"


def _counts(counts: dict | None) -> str:
    if not counts:
        return ""
    parts = [(counts["diubah"], "diubah"), (counts["disisipkan"], "baru"),
             (counts["dihapus"], "dihapus")]
    return ", ".join(f"{n} {word}" for n, word in parts if n)


def version_rows(koleksi: Koleksi) -> list[VersionRow]:
    """The rows of the "Versi" list, oldest first: the base's own versions, with known but
    missing amendments as rows."""
    base = koleksi.base
    history = base.history
    if not history or len(history["points"]) < 2:
        return []
    latest = history["points"][-1]
    in_force = (base.status or "") not in ("dicabut", "tidak_berlaku")
    rows: list[VersionRow] = []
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
        elif point["kind"] == "putusan":
            label = f"Setelah {ruling_names(point)}"
            sub = f"membatalkan {' dan '.join(cite_id(i) for i in point['undoes'])}"
        else:
            label = f"Setelah {' dan '.join(cite_id(i) for i in point.get('after') or [])}"
            sub = " · ".join(filter(None, [
                f"perubahan {ordinal(point['order'])}" if point.get("order") else "",
                _counts(point.get("counts")),
                "belum lengkap" if point.get("complete") is False else ""]))
        rows.append(VersionRow(
            "point", label, sub, point["date"], is_latest and in_force, point,
            point_href(koleksi, point, latest)
            if (asli or base.has_text) and has_page(point, latest) else None,
            [base.id] if asli else list(point.get("after") or [point["id"]])))
    return rows
