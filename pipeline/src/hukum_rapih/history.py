"""The versions of an amended law and every change made to it (decision 0010).

Written into the amended law's record as ``history`` (the law is the "work"; each version of
its text is a "point in time"), the same model as Fedlex's JOLux (Work / Consolidation /
LegalResourceImpact) and Laws.Africa's points in time:

    history:
      points:                         # every version of the text, oldest first
      - id: uu_4_2009_2009-01-12      # docs/NAMING.md: <work>_<date it took effect>
        kind: asli                    # the law as enacted: a stored text version
        date: '2009-01-12'
        date_basis: tanggal_penetapan
        text: uu_4_2009_2009-01-12.txt
      - id: uu_4_2009_2020-06-10
        kind: gabungan                # merged by us: the text before + this amendment
        date: '2020-06-10'
        date_basis: tanggal_penetapan
        after: [uu_3_2020]            # the amending law(s) this point adds
        order: 1                      # "perubahan pertama" (from the amending law's title)
        counts: {diubah: 76, disisipkan: 52, dihapus: 20}
        missing_before: 0             # amendments before this point that we do not have
        unreadable: []                # pasal whose new wording could not be read, so far
        not_applied: [...]            # instructions not split into pasal changes (headings,
                                      # Penjelasan, or not readable: those make it incomplete)
        complete: true                # every pasal's wording is known at this point
      - id: uu_24_2003_2014-02-13
        kind: putusan                 # MK struck an amending law down and says this law applies
        date: '2014-02-13'            # again as before it (decision 0082); the day it was read out
        date_basis: putusan
        putusan: [1/PUU-XII/2014]
        undoes: [perppu_1_2013, uu_4_2014]   # their changes count no more from here on; also on
                                             # the point of an omnibus law that replaced another
        missing_before: 0             # and the fields above, as they stand without them
      changes:                        # every change to a pasal, oldest first
      - pasal: '4'
        type: diubah                  # diubah | disisipkan | dihapus | dinomori (another number)
        by: uu_3_2020
        instruction: 2                # its number in Pasal I of the amending law
        point: uu_4_2009_2020-06-10
        wording: read                 # read | unreadable | none (deleted or renumbered)

Only regulations that have been amended get a ``history``. Recomputed from the stored texts on
every run (idempotent). The merged texts themselves are not stored: the website builds them from
the original text and the amending laws' instructions (pipeline/src/hukum_rapih/amendments.py).
"""

from __future__ import annotations

import re
from pathlib import Path

from . import amendments, omnibus
from .records import load_record, save_record
from .relations import _pasal_numbers, text_law

DATE_FIELDS = ("tanggal_berlaku", "tanggal_pengundangan", "tanggal_penetapan")


# "Undang-Undang ini mulai berlaku pada tanggal diundangkan."
ON_PROMULGATION = re.compile(r"mulai\s+berlaku\s+(?:pada|sejak)\s+(?:hari\s+dan\s+)?tanggal\s+diundangkan",
                             re.IGNORECASE)


def took_effect(rec: dict, text: str = "") -> tuple[str | None, str | None]:
    """When a regulation took effect, as precisely as the record knows, and which field said so. A
    later ``tanggal_berlaku`` than the promulgation is BPK's typing error where ``text``, the
    regulation's own, says it took effect then (2026-12-24: UU 51/2009, "2017-10-29"); an earlier
    one is a law with retroactive force."""
    berlaku, diundangkan = (str(rec.get(f) or "") for f in DATE_FIELDS[:2])
    if diundangkan and berlaku > diundangkan \
            and ON_PROMULGATION.search(text.split("ATTACHMENT Penjelasan")[0]):
        return diundangkan, "tanggal_pengundangan"
    for f in DATE_FIELDS:
        if rec.get(f):
            return str(rec[f]), f
    return (str(rec["year"]), "year") if rec.get("year") else (None, None)


def _undoings(rec: dict, recs: dict[str, dict]) -> list[dict]:
    """The MK rulings that struck down a law amending this one and say this one applies again, one
    per day, oldest first, each with the amending laws it undoes: the struck law, and the Perppu it
    enacted ("beserta lampirannya"). Only dated ones: an undated one binds from no known day."""
    by_ids = rec["relationships"]["amended_by"]
    found: dict[str, dict] = {}
    for by in by_ids:
        amending = recs.get(by) or {}
        for ruling in amending.get("uji_materi") or []:
            parts = {(part["kind"], part["target"]) for part in ruling.get("parts") or []}
            if not ruling.get("date") or not {("whole_law", by), ("revives", rec["id"])} <= parts:
                continue
            day = found.setdefault(ruling["date"], {"date": ruling["date"], "putusan": [], "undoes": set()})
            day["putusan"].append(ruling["putusan"])
            day["undoes"] |= {by, *(amending["relationships"].get("enacts") or [])}
    return [{**day, "putusan": sorted(day["putusan"]),
             "undoes": [by for by in by_ids if by in day["undoes"]]}
            for _, day in sorted(found.items())]


def undone_by(points: list[dict]) -> set[str]:
    """The amending laws whose changes ended at one of ``points``: struck down by an MK ruling, or
    replaced by a new omnibus law."""
    return {by for point in points for by in point.get("undoes") or ()}


def _still_unreadable(changes: list[dict], before: list[str]) -> list[str]:
    """The pasal whose latest wording among ``changes`` could not be read, and those in ``before``
    (unreadable so far) that one of ``changes`` made so: a later change of one ayat only does not
    make a pasal readable, and a change does not say it was one."""
    latest = {change["pasal"]: change["wording"] for change in changes}
    made = {change["pasal"] for change in changes if change["wording"] == "unreadable"}
    return [pasal for pasal, wording in latest.items()
            if wording == "unreadable" or (pasal in made and pasal in before)]


def _text(rec: dict, folder: Path) -> str:
    for v in reversed(rec.get("versions") or []):
        if v.get("text") and (folder / v["text"]).exists():
            return (folder / v["text"]).read_text()
    return ""


def history_of(rec: dict, recs: dict[str, dict], folders: dict[str, Path]) -> dict | None:
    """The ``history`` block for one regulation, or None when it has not been amended."""
    by_ids = (rec.get("relationships") or {}).get("amended_by") or []
    if not by_ids:
        return None
    original = next((v for v in rec.get("versions") or [] if v.get("text")), None)
    date, basis = took_effect(rec)
    first = {"id": original["id"] if original else f"{rec['id']}_{date}", "kind": "asli",
             "date": date, "date_basis": basis}
    if original:
        first["text"] = original["text"]
    points: list[dict] = [first]
    changes: list[dict] = []
    seen = missing = 0
    unreadable: list[str] = []
    # the pasal the text has so far: where an instruction "changes or adds", one it does not have
    # yet is inserted (``amendments.CHANGES_OR_ADDS``)
    source = text_law(rec, recs)
    enacted_pasal = _pasal_numbers(source, folders[source["id"]]) if original else set()

    def text_of(law: str) -> str:
        return _text(recs[law], folders[law]) if law in recs else ""

    has = set(enacted_pasal)
    blind: set[str] = set()                      # the amending laws whose changes we cannot read

    def drop_undone() -> None:
        """The state without the changes that ended at one of the points so far."""
        nonlocal has, unreadable, blind
        undone = undone_by(points)
        kept = [change for change in changes if change["by"] not in undone]
        has = enacted_pasal | {change["pasal"] for change in kept}
        unreadable, blind = _still_unreadable(kept, unreadable), blind - undone

    def undo(ruling: dict) -> None:
        points.append(point := {"id": f"{rec['id']}_{ruling['date']}", "kind": "putusan",
                                "date": ruling["date"], "date_basis": "putusan",
                                "putusan": ruling["putusan"], "undoes": ruling["undoes"]})
        drop_undone()
        point.update(missing_before=missing, unreadable=sorted(unreadable, key=amendments.pasal_order),
                     complete=missing == 0 and not unreadable and original is not None and not blind)

    undoings = _undoings(rec, recs)
    for by in by_ids:
        amending = recs.get(by)
        relationships = (amending or {}).get("relationships") or {}
        entry = next((a for a in relationships.get("amends") or [] if a.get("id") == rec["id"]), None)
        text = _text(amending, folders[by]) if amending else ""
        found = omnibus.instructions_for(text, entry or {"id": rec["id"]}, text_of) if text else []
        # A law that makes a Perppu which amended this law a law ("Penetapan Peraturan Pemerintah
        # Pengganti Undang-Undang Nomor 1 Tahun 2016 ... menjadi Undang-Undang") adds no change
        # of its own: the Perppu's are merged at the Perppu's point. It joins that point and
        # takes no number of its own (2026-12-15: UU 2/2015 was "perubahan kedua" of UU
        # 23/2014, as was UU 9/2015, the real second one).
        enacts = not found and any(e in by_ids for e in relationships.get("enacts") or [])
        enacted = next((p for p in points if enacts
                        and set(p.get("after") or []) & set(relationships["enacts"])), None)
        if enacted:
            enacted["after"].append(by)
            continue
        order = (entry or {}).get("order") or seen + 1
        missing += max(0, order - seen - 1)
        seen = max(seen + 1, order)
        when, when_basis = took_effect(amending, text) if amending else (None, None)
        while undoings and when and undoings[0]["date"] < when:
            undo(undoings.pop(0))
        point_id = f"{rec['id']}_{when}"
        if points[-1]["id"] == point_id and points[-1]["kind"] == "gabungan":
            point = points[-1]                       # same day: one point (Laws.Africa does too)
            point["after"].append(by)
        else:
            point = {"id": point_id, "kind": "gabungan", "date": when, "date_basis": when_basis,
                     "after": [by], "order": order,
                     "counts": {"diubah": 0, "disisipkan": 0, "dihapus": 0},
                     "missing_before": missing, "unreadable": [], "not_applied": [], "complete": True}
            points.append(point)
        if replaced := omnibus.replaced_by(amending, by_ids, rec["id"], recs):
            point["undoes"] = replaced
            drop_undone()
        blind_here = False                       # this amendment changes pasal we could not apply
        if found:
            for ins in found:
                if not ins.pasal and not ins.headings:
                    point["not_applied"].append({"by": by, "instruction": ins.n,
                                                 "header": ins.header[:160],
                                                 "affects_wording": ins.affects_wording})
                    blind_here = blind_here or ins.affects_wording
                either = bool(has) and amendments.CHANGES_OR_ADDS.search(ins.header)
                for p in ins.pasal:
                    if p.kind == "dinomori":               # its wording stays, so it is not counted
                        has.add(p.renumbered.get(p.num, p.num))
                        changes.append({"pasal": p.num, "type": p.kind, "by": by, "instruction": ins.n,
                                        "point": point["id"], "wording": "none"})
                        continue
                    kind = "disisipkan" if either and p.kind == "diubah" and p.num not in has else p.kind
                    has.add(p.num)
                    wording = "none" if kind == "dihapus" else "read" if p.text else "unreadable"
                    changes.append({"pasal": p.num, "type": kind, "by": by,
                                    "instruction": ins.n, "point": point["id"], "wording": wording})
                    point["counts"][kind] += 1
                    if wording == "unreadable" and p.num not in unreadable:
                        unreadable.append(p.num)
                    elif wording != "unreadable" and p.num in unreadable and not p.ayat:
                        unreadable.remove(p.num)       # a later amendment replaced it
        elif not enacts:
            # no readable instructions: what the title / relations know, without wording
            for kind, nums in ((entry or {}).get("changes") or {}).items():
                for num in nums:
                    changes.append({"pasal": num, "type": kind, "by": by, "instruction": None,
                                    "point": point["id"],
                                    "wording": "none" if kind == "dihapus" else "unreadable"})
                    point["counts"][kind] += 1
                    if kind != "dihapus" and num not in unreadable:
                        unreadable.append(num)
            blind.add(by)
            point["not_applied"].append({"by": by, "instruction": None,
                                         "header": "teks perubahan belum dapat dibaca",
                                         "affects_wording": True})
        point["missing_before"] = missing
        point["unreadable"] = sorted(unreadable, key=amendments.pasal_order)
        if blind_here or not (found or enacts):
            blind.add(by)
        point["complete"] = (missing == 0 and not unreadable and original is not None
                             and not blind)
    for ruling in undoings:
        undo(ruling)
    return {"points": points, "changes": changes}


def build(data_dir: Path) -> dict[str, int]:
    """Recompute ``history`` for every regulation record; returns counts."""
    paths = {p.stem: p for p in (data_dir / "peraturan").glob("*/*/*/*.yaml")}
    recs = {k: load_record(p) for k, p in paths.items()}
    folders = {k: p.parent for k, p in paths.items()}
    stats = {"with_history": 0, "points": 0, "changes": 0, "complete_latest": 0, "updated": 0}
    for k, rec in recs.items():
        h = history_of(rec, recs, folders)
        if h:
            stats["with_history"] += 1
            stats["points"] += len(h["points"])
            stats["changes"] += len(h["changes"])
            stats["complete_latest"] += int(h["points"][-1].get("complete", False))
        if rec.get("history") != h:
            if h is None:
                rec.pop("history", None)
            else:
                rec["history"] = h
            save_record(paths[k], rec)
            stats["updated"] += 1
    return stats
