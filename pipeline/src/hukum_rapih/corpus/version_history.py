"""Every pasal an amended law's amendments changed, version by version: the data of
``/koleksi/<slug>/perubahan.json`` (``versionHistory`` and ``compareData`` in
``web/src/lib/amendments.ts``). The word diffs the website computes from the same steps are
not part of this data.
"""

from __future__ import annotations

from functools import reduce
from typing import Any

from ..amendments import Line, in_part, merged_lines, pasal_order
from .laws import Amendment, Laws
from .pasal import collect_pasal
from .reader_text import Document
from .regulations import Regulation, cite_id
from .versions import ruling_names

# a pasal in one version: its lines as [number, text, indent], "d" (deleted) or "u" (its new
# wording is not readable)
Slot = list[list] | str


def _line(num: str | None, text: str, indent: int) -> list:
    return [num, text, indent]


def _amended(state: dict[str, Slot], amendment: Amendment) -> dict[str, Slot]:
    """How each pasal reads once ``amendment`` is applied to ``state``."""
    state = dict(state)
    for p in _touched(amendment):
        if p["kind"] == "dinomori":
            _renumber(state, p)
        elif p["kind"] == "dihapus":
            state[p["num"]] = "d"
        elif p["text"]:
            new = [Line(line["num"], line["text"], line["indent"]) for line in p["lines"]]
            before = state.get(p["num"])
            if p["ayat"] and isinstance(before, list):     # some ayat only
                new = merged_lines([Line(*line) for line in before], new, p["ayat"])
            state[p["num"]] = [_line(line.num, line.text, line.indent) for line in new]
        else:
            state[p["num"]] = "u"
    return state


def _renumber(state: dict[str, Slot], p: dict) -> None:
    slot = state.get(p["num"])
    if p["num"] in p["renumbered"]:
        state[p["renumbered"][p["num"]]] = state.pop(p["num"], "u")
    elif isinstance(slot, list):
        state[p["num"]] = [_line(p["renumbered"].get(num, num), text, indent) for num, text, indent in slot]


def _numbers(p: dict) -> list[str]:
    """The pasal a change touches: its own number, and the new one it gets."""
    return [p["num"], *(p["renumbered"].values() if p["num"] in p["renumbered"] else [])]


def _touched(amendment: Amendment) -> list[dict]:
    return [p for instruction in amendment.data["instructions"] for p in instruction["pasal"]]


def compare_data(laws: Laws, base: Regulation, original: Document) -> dict[str, Any]:
    """The versions of ``base`` (as enacted, then one per readable amendment and per MK ruling that
    undid some) and, per pasal one of them touched, how it reads in the original and after each
    version that changed it."""
    versions = [{"id": base.id, "label": f"Teks asli ({base.year})", "cite": cite_id(base.id),
                 "date": base.tanggal_penetapan, "gap": 0}]
    states: list[dict[str, Slot]] = [
        {in_part(p.num, p.chapter): [_line(line.num, line.text, line.indent) for line in p.lines]
         for p in collect_pasal(original.body)}]
    changed_in: dict[str, list[int]] = {}

    def add(version: dict[str, Any], state: dict[str, Slot], touched: list[dict]) -> None:
        for num in dict.fromkeys(num for p in touched for num in _numbers(p)):
            changed_in.setdefault(num, []).append(len(versions))
        versions.append(version)
        states.append(state)

    applied: list[Amendment] = []

    def without(undoes: list[str]) -> tuple[dict[str, Slot], list[dict]]:
        """The text without the changes of ``undoes``, and the pasal those touched."""
        nonlocal applied
        undone = [a for a in applied if a.by in undoes]
        applied = [a for a in applied if a.by not in undoes]
        return reduce(_amended, applied, states[0]), [p for a in undone for p in _touched(a)]

    def undo(point: dict) -> None:
        name = ruling_names(point)
        add({"id": point["id"], "label": name, "cite": name, "date": point["date"], "gap": 0},
            *without(point["undoes"]))

    points = (base.history or {}).get("points", [])
    rulings = [p for p in points if p["kind"] == "putusan"]
    replaces = {by: p["undoes"] for p in points if p["kind"] == "gabungan" and p.get("undoes")
                for by in p["after"]}
    for amendment in laws.readable_amendments(base):
        while rulings and amendment.date and rulings[0]["date"] < amendment.date:
            undo(rulings.pop(0))
        state, restored = without(replaces[amendment.by]) if amendment.by in replaces else (states[-1], [])
        applied.append(amendment)
        add({"id": amendment.by, "label": cite_id(amendment.by), "cite": cite_id(amendment.by),
             "date": amendment.date, "gap": amendment.gap},
            _amended(state, amendment), [*_touched(amendment), *restored])
    for point in rulings:
        undo(point)
    return {
        "versions": versions,
        "pasal": [[num, [[k, states[k].get(num)] for k in [0, *changed_in[num]]]]
                  for num in sorted(changed_in, key=pasal_order)],
    }
