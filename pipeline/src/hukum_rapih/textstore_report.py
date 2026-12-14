"""What the text store holds, for people to read (decision 0033): the progress page, which
``text-store.yml`` writes into the GitHub issue labelled ``text-store`` and each run's summary,
and one ``INDEX.md`` per type listing every stored file by year with its verdict."""

from __future__ import annotations

from collections import Counter
from pathlib import Path

from .textstore import StoredText, stored_texts

MARK = {"ok": "✅", "poor": "🟡", "bad": "🔴", "map": "🗺️", "failed": "⛔"}
AGAIN = {"failed": 0, "bad": 1, "poor": 2}   # the verdicts to read again, worst first
LEGEND = " · ".join(f"{mark} {verdict}" for verdict, mark in MARK.items())
SHOWN = 30      # files to read again listed on the progress page; an issue body holds 65,536 characters
BAR = 10


def _bar(done: int, total: int) -> str:
    filled = min(BAR, round(BAR * done / total)) if total else 0
    return "█" * filled + "░" * (BAR - filled) + (f" {done / total:.0%}" if total else "")


def _counts(texts: list[StoredText]) -> str:
    c = Counter(s.verdict for s in texts)
    return " · ".join(f"{mark} {c[verdict]:,}" for verdict, mark in MARK.items())


def _worst_first(texts: list[StoredText]) -> list[StoredText]:
    return sorted((s for s in texts if s.verdict in AGAIN),
                  key=lambda s: (AGAIN[s.verdict], s.quality.known if s.quality else 0, s.id))


def _file(s: StoredText, folder: str) -> str:
    """A file as a link to its text (to its ``.yaml`` when it has none), with its numbers."""
    if s.verdict == "failed":
        return f"{MARK[s.verdict]} [{s.id}]({folder}{s.tahun}/{s.id}.yaml) · not read"
    known = f" · {s.quality.known:.1%}" if s.quality else ""
    return f"{MARK[s.verdict]} [{s.id}]({folder}{s.tahun}/{s.id}.txt) · {s.pages} pages{known}"


def _again(texts: list[StoredText], folder: dict[str, str], limit: int | None) -> list[str]:
    worst = _worst_first(texts)
    lines = [f"- {_file(s, folder[s.jenis])}: {'; '.join(s.problems)[:160]}" for s in worst[:limit]]
    if limit is not None and len(worst) > limit:
        lines.append(f"- … and {len(worst) - limit:,} more, in each type's list")
    return lines


def progress(root: Path, mapped: dict[str, int], base: str) -> str:
    """The progress page for the types in ``mapped`` (type -> files to read); links
    start with ``base``, the store folder's URL."""
    texts = [s for s in stored_texts(root) if s.jenis in mapped]
    rows = []
    for j, total in mapped.items():
        got = [s for s in texts if s.jenis == j]
        rows.append(f"| [{j.upper()}]({base}/{j}/INDEX.md) | {_bar(len(got), total)} "
                    f"| {len(got):,} / {total:,} | {_counts(got)} |")
    again = _again(texts, {j: f"{base}/{j}/" for j in mapped}, SHOWN)
    intro = ("Every PDF that `frenicohansen/idn-dharmasastra-archive` keeps for these types, and our "
             "records' PDFs it lacks that the Hugging Face mirror holds, read once into "
             f"`data/sources/text` (decision 0033). {LEGEND}")
    return "\n".join([
        intro, "",
        "| Type | Progress | Read | Verdicts |", "|---|---|---:|---|", *rows, "",
        f"### To read again ({sum(s.verdict in AGAIN for s in texts):,})", "", *(again or ["None so far."]),
    ]) + "\n"


def index(root: Path, jenis: str, mapped: int) -> str:
    """``<jenis>/INDEX.md``: every stored file of the type, newest year first, the files to
    read again on top. Links are relative to the file."""
    texts = [s for s in stored_texts(root) if s.jenis == jenis]
    years: dict[str, list[StoredText]] = {}
    for s in texts:
        years.setdefault(s.tahun, []).append(s)
    by_year = []
    for tahun in sorted(years, key=lambda t: -int(t) if t.isdigit() else 0):
        by_year += [f"## {tahun} ({len(years[tahun])})", "",
                    *(f"- {_file(s, '')}" for s in sorted(years[tahun], key=_number)), ""]
    again = _again(texts, {jenis: ""}, None)
    return "\n".join([
        f"# {jenis.upper()}: stored texts", "",
        f"{len(texts):,} of {mapped:,} files read: {_counts(texts)}.",
        "Written by `text-store.yml` (decision 0033).", "",
        f"## To read again ({len(again)})", "", *(again or ["None."]), "", *by_year,
    ]).rstrip() + "\n"


def _number(s: StoredText) -> tuple[int, str]:
    """``pp_35_2021_2`` sorts by its number, 35, then by the rest."""
    parts = s.id.split("_")
    return (int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 0, s.id)
