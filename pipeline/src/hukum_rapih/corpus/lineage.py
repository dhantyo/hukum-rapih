"""A topic's lineage (``timeline`` in ``topik/<slug>.json``, decision 0065): its laws that have
a history, as lines of laws that replaced one another, each law with the changes to its text.

A law replaces another when its text revokes all of it (``Regulation.repeals``), unless it is a
law made only to revoke (its subject starts "Pencabutan") or a law that enacts a
Perppu (the Perppu did the revoking). Revoking a law that only changed another is no
replacement either. A law with no date cannot be placed, so it is left out of the timeline (it
is still in the topic's list).
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from .regulations import Regulation, Regulations
from .titles import tanggal

IN_FORCE = "berlaku"


def is_change(law: Regulation) -> bool:
    """A law that amends another or enacts a Perppu: a change to a text, not a line of its own."""
    return bool(law.relationships["amends"] or law.relationships["enacts"])


class Lines:
    """Who replaced whom and who repealed part of whom, over every published law."""

    def __init__(self, regulations: Regulations) -> None:
        self._regulations = regulations
        self._replaced: dict[str, list[str]] = {}
        self._partly_by: dict[str, list[str]] = defaultdict(list)
        self._wholly_by: dict[str, list[str]] = defaultdict(list)
        for law in regulations.all:
            for repeal in law.repeals:
                (self._wholly_by if repeal.whole else self._partly_by)[repeal.target].append(law.id)
            self._replaced[law.id] = self._replacements(law)

    def _replacements(self, law: Regulation) -> list[str]:
        if law.subject.casefold().startswith("pencabutan") or law.relationships["enacts"]:
            return []
        targets = (self._regulations.get(r.target) for r in law.repeals if r.whole)
        return [t.id for t in targets if t is not None and not is_change(t)]

    def replaced(self, law_id: str) -> list[str]:
        """The laws ``law_id`` replaced."""
        return self._replaced.get(law_id, [])

    def partly_repealed_by(self, law_id: str) -> list[str]:
        return self._partly_by.get(law_id, [])

    def wholly_repealed_by(self, law_id: str) -> list[str]:
        return self._wholly_by.get(law_id, [])


def topic_timeline(regulations: Regulations, lines: Lines, members: list[Regulation]
                   ) -> list[dict[str, Any]]:
    """The laws of a topic that are drawn, oldest first, each with its lane (0 the top one)."""
    return _Timeline(regulations, lines, members).entries()


class _Timeline:
    def __init__(self, regulations: Regulations, lines: Lines, members: list[Regulation]) -> None:
        self._regulations = regulations
        self._lines = lines
        heads = [m for m in members if not is_change(m) and m.tanggal_penetapan]
        self._laws = sorted(heads, key=lambda m: (m.tanggal_penetapan, m.id))
        ids = {law.id for law in self._laws}
        self._before = {law.id: [p for p in lines.replaced(law.id) if p in ids]
                        for law in self._laws}
        self._after: dict[str, list[str]] = defaultdict(list)
        for law_id, earlier in self._before.items():
            for p in earlier:
                self._after[p].append(law_id)
        self._revisions = {law.id: _revisions(regulations, lines, law) for law in self._laws}
        kept = self._with_history()
        self._laws = [law for law in self._laws if law.id in kept]

    def _with_history(self) -> set[str]:
        """The laws of every line that holds more than one law or a change to a text."""
        kept: set[str] = set()
        for law in self._laws:
            if law.id in kept:
                continue
            line = self._line_of(law.id)
            if len(line) > 1 or any(self._revisions[i] for i in line):
                kept.update(line)
        return kept

    def _line_of(self, law_id: str) -> set[str]:
        seen, todo = set(), [law_id]
        while todo:
            current = todo.pop()
            if current not in seen:
                seen.add(current)
                todo += self._before[current] + self._after[current]
        return seen

    def _lanes(self) -> dict[str, int]:
        """A law continues the lane of the law it replaced; one that replaced several takes the
        middle one of theirs; a lane another law already continues is not taken twice."""
        lane: dict[str, int] = {}
        holder: dict[int, str] = {}
        for law in self._laws:
            own = sorted(lane[p] for p in self._before[law.id] if holder[lane[p]] == p)
            lane[law.id] = own[len(own) // 2] if own else len(holder)
            holder[lane[law.id]] = law.id
        return lane

    def entries(self) -> list[dict[str, Any]]:
        lanes = self._lanes()
        return _live_lanes_first([self._entry(law, lanes[law.id]) for law in self._laws])

    def _entry(self, law: Regulation, lane: int) -> dict[str, Any]:
        """A replaced law is not drawn in force, whatever its status says: BPK still lists
        Perppu 37/1960 as "berlaku", which UU 11/1967 revokes in full (2026-12-19)."""
        enacted = _dated(self._regulations, law.relationships["enacted_by"])
        revisions = self._revisions[law.id] + (
            [] if enacted is None else _revisions(self._regulations, self._lines, enacted))
        replaced = bool(self._after[law.id])
        in_force = law.status == IN_FORCE and not replaced
        return {
            **_point(law), "title": law.subject or law.title, "lane": lane, "inForce": in_force,
            "replaces": [f"/{self._regulations.get(p).path}" for p in self._before[law.id]],
            "enactedAs": None if enacted is None else _point(enacted),
            "end": None if replaced or in_force else self._end(law),
            "revisions": sorted(revisions, key=lambda r: r["date"]),
        }

    def _end(self, law: Regulation) -> dict[str, Any] | None:
        """The law that revoked all of ``law``, when its text says so and it has a date."""
        by = _dated(self._regulations, self._lines.wholly_repealed_by(law.id))
        return None if by is None else _point(by)


def _live_lanes_first(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Lanes renumbered from the top: those with a law in force first, then by their latest
    law or change, newest first."""
    rank: dict[int, tuple[bool, str]] = {}
    for entry in entries:
        latest = max([entry["date"], *(r["date"] for r in entry["revisions"])])
        live, newest = rank.get(entry["lane"], (False, ""))
        rank[entry["lane"]] = (live or entry["inForce"], max(newest, latest))
    order = sorted(rank, key=lambda k: rank[k], reverse=True)
    return [{**entry, "lane": order.index(entry["lane"])} for entry in entries]


def _dated(regulations: Regulations, ids: list[str]) -> Regulation | None:
    """The first of ``ids`` that is published with a date."""
    for law_id in ids:
        law = regulations.get(law_id)
        if law is not None and law.tanggal_penetapan:
            return law
    return None


def _point(law: Regulation) -> dict[str, Any]:
    return {"u": f"/{law.path}", "cite": law.short_cite, "date": law.tanggal_penetapan,
            "dateLabel": tanggal(law.tanggal_penetapan)}


def _revisions(regulations: Regulations, lines: Lines, law: Regulation) -> list[dict[str, Any]]:
    """Each change to ``law``'s text once: an amendment, a Perppu with the UU that enacted it
    (one row), or a repeal of some of it."""
    return _amendments(regulations, law) + [
        {**_point(other), "kind": "sebagian", "enacted": None}
        for other in map(regulations.get, lines.partly_repealed_by(law.id))
        if other is not None and other.tanggal_penetapan]


def _amendments(regulations: Regulations, law: Regulation) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    used: set[str] = set()
    changes = [c for c in map(regulations.get, law.relationships["amended_by"])
               if c is not None and c.tanggal_penetapan]
    for change in sorted(changes, key=lambda c: c.tanggal_penetapan):
        if change.id in used:
            continue
        perppu, enacting = _perppu_pair(change)
        used.update(law_id for law_id in (perppu, enacting) if law_id)
        first = regulations.get(perppu) if perppu else change
        if first is None or not first.tanggal_penetapan:
            continue
        later = _dated(regulations, [enacting] if enacting and enacting != first.id else [])
        rows.append({**_point(first), "kind": "perubahan" if later is None else "perppu",
                     "enacted": None if later is None else _point(later)})
    return rows


def _perppu_pair(change: Regulation) -> tuple[str | None, str | None]:
    """A Perppu and the UU that enacted it, from either side; ``(None, None)`` for a law that
    is neither."""
    if change.relationships["enacted_by"]:
        return change.id, change.relationships["enacted_by"][0]
    if change.relationships["enacts"]:
        return change.relationships["enacts"][0], change.id
    return None, None
