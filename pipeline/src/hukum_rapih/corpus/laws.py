"""``laws/<type>/<number>/<year>/index.json``: one record per law for the reader page
(``web/scripts/export-laws.ts``).
"""

from __future__ import annotations

import os
import re
import shutil
import tempfile
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .. import omnibus
from ..akn.build import to_akn_tree
from ..pictures import read_manifests
from .everyday import read_everyday_topics
from .koleksi import Collections, Koleksi, ordinal
from .lampiran import PICTURES_PATH, lampiran_pages, named_lampiran
from .reader_text import Lampiran, pasal_key, read_lampiran, reader_text, resolve_text_links
from .regulations import (
    SITE_TYPES,
    STATUS_LABEL,
    Regulation,
    Regulations,
    Ruling,
    amends_entry,
    cite_id,
    source_name,
)
from .search import SearchRecords
from .titles import law_heading
from .topik import Topics, topic_href
from .versions import VersionRow, version_rows
from .write import UNDEFINED, js_object, write_json

# ``/uu/4/2009/``, or ``/uud/1945/`` for a regulation with no number (decision 0063)
LAW_PATH = re.compile(rf"/(?:{'|'.join(sorted(SITE_TYPES))})/(?:[0-9]+/)?[0-9]{{4}}/")
_ORDINALS = ["", "", "Kedua", "Ketiga", "Keempat", "Kelima", "Keenam", "Ketujuh", "Kedelapan",
             "Kesembilan", "Kesepuluh"]


def _undefined_if_none(value: Any) -> Any:
    return UNDEFINED if value is None else value


def _tree_text(job: tuple[Path, str]) -> tuple[dict[str, Any], list[Lampiran]]:
    """The reader text and the Lampiran of one stored Bluebell text (runs in a worker process)."""
    path, akn = job
    bluebell = path.read_text(encoding="utf-8")
    tree = to_akn_tree(bluebell, akn)
    return reader_text(tree), read_lampiran(tree) or named_lampiran(bluebell)


@dataclass(frozen=True)
class Amendment:
    """An amendment of a law that we can read pasal by pasal."""

    by: str                         # the id of the amending law
    date: str | None
    order: int
    gap: int                        # amendments before this one that we do not have
    data: dict                      # its instructions, as ``omnibus.split_for`` returns them


class Laws:
    """What the reader record of a law needs to know about the other laws."""

    def __init__(self, data_dir: Path, types: frozenset[str] | None = SITE_TYPES) -> None:
        self.regulations = Regulations(data_dir, types)
        self.collections = Collections(data_dir, self.regulations)
        self.topics = Topics(data_dir, self.regulations, self.collections)
        self.everyday = read_everyday_topics(data_dir, self.regulations, self.topics)
        self._pictures_root = data_dir / "sources" / "pictures"
        self._amending: dict[tuple[str, str], dict | None] = {}
        self._rows: dict[str, list] = {}
        self._omnibus = [law for law in self.regulations.all if law.unread_changes]
        self._texts: dict[str, str] = {}

    def pictures(self, law: Regulation) -> dict[str, list[dict]]:
        """The kept pictures of a law's Lampiran (decision 0024), by the Lampiran's name."""
        found: dict[str, list[dict]] = {}
        for listed in read_manifests(self._pictures_root, law.type, str(law.year), law.id):
            for picture in listed.pictures:
                found.setdefault(picture.lampiran, []).append(
                    {"src": f"{PICTURES_PATH}{picture.image}", "page": picture.page,
                     "width": picture.width, "height": picture.height})
        return found

    # -- links and names -------------------------------------------------------------------

    def href(self, law_id: str) -> str | None:
        path = self.regulations.path_of(law_id)
        return None if path is None else f"/{path}"

    def _linked(self, law_id: str) -> dict[str, Any]:
        return {"label": self.regulations.name_of(law_id), "href": _undefined_if_none(self.href(law_id))}

    # -- amendments ------------------------------------------------------------------------

    def amending_law(self, law_id: str, target: str) -> dict | None:
        """The instructions an amending law gives for ``target``, split by ``omnibus.split_for``."""
        if (law_id, target) not in self._amending:
            law = self.regulations.get(law_id)
            self._amending[law_id, target] = law and omnibus.split_for(
                {"id": law.id, "relationships": law.relationships, "versions": law.versions},
                law.folder, target, self._text_of)
        return self._amending[law_id, target]

    def change_href(self, by: str, target: str) -> str | None:
        """Where ``by`` changes ``target``: its page, at the pasal of an omnibus law that does."""
        law, href = self.regulations.get(by), self.href(by)
        at = (amends_entry(law, target) or {}).get("at")
        return href if at is None else self._pasal_href(law, at.removeprefix("Pasal "), target)

    def _text_of(self, law_id: str) -> str:
        """The stored Bluebell text of a law, "" when we have none."""
        if law_id not in self._texts:
            law = self.regulations.get(law_id)
            self._texts[law_id] = (law.folder / law.text_version["text"]).read_text() \
                if law and law.has_text else ""
        return self._texts[law_id]

    def _pasal_href(self, source: Regulation, pasal: str, target: str) -> str | None:
        """The pasal of an omnibus law that changes ``target``, or the law where the heading of that
        pasal is not one we can link."""
        href, law = self.href(source.id), self.regulations.get(target)
        opens = omnibus.opens(self._text_of(source.id), pasal, f"{law.number} Tahun {law.year}")
        return f"{href}#pasal-{pasal_key(pasal)}" if href and opens else href

    def has_amendment_steps(self, law: Regulation) -> bool:
        """Whether a law has amendments we can show pasal by pasal."""
        return any(self.amending_law(i, law.id) for i in law.relationships["amended_by"])

    def readable_amendments(self, law: Regulation) -> list[Amendment]:
        """Every amendment of ``law`` whose instructions we could read, oldest first
        (``amendmentSteps`` in ``web/src/lib/amendments.ts``)."""
        found = []
        seen = 0                                     # amendments counted so far, read or not
        for event in self.regulations.history(law):
            if event.kind != "diubah" or not event.by:
                continue
            order = seen + 1 if event.order is None else event.order
            gap = max(0, order - seen - 1)
            seen = max(seen + 1, order)
            if data := self.amending_law(event.by, law.id):
                found.append(Amendment(event.by, event.date, order, gap, data))
        return found

    def made_version(self, base: Regulation, law: Regulation) -> str | None:
        """The id of the version of ``base`` that ``law`` made, as ``version_history.compare_data``
        names its versions: the law itself when it amends ``base``, else the amending law it
        enacts (2026-12-16: UU 2/2015 made version ``perppu_2_2014`` of UU 23/2014). None when
        no readable version is its."""
        named = {amendment.by for amendment in self.readable_amendments(base)}
        return next((i for i in (law.id, *law.relationships["enacts"]) if i in named), None)

    def compared_anchors(self, law: Regulation) -> set[str]:
        """The anchors ("uu_3_2020-pasal-4") of every pasal an amendment of ``law`` changes."""
        return {f"{amendment.by}-pasal-{p['num']}"
                for amendment in self.readable_amendments(law)
                for instruction in amendment.data["instructions"] for p in instruction["pasal"]}

    def short_name(self, law: Regulation) -> str | None:
        """"UU ITE" for the base law of a named collection, "Perubahan Kedua UU ITE" for an
        amending law."""
        koleksi = self.collections.of(law.id)
        if koleksi is None or not koleksi.named:
            return None
        if koleksi.base.id == law.id:
            return koleksi.name
        entry = next((a for a in law.relationships["amends"] if a["id"] == koleksi.base.id), None)
        if entry is None:
            return None
        order = entry.get("order")
        if order and order > 1:
            word = _ORDINALS[order] if order < len(_ORDINALS) else order
            return f"Perubahan {word} {koleksi.name}"
        return f"Perubahan {koleksi.name}"

    # -- the pieces of a record --------------------------------------------------------------

    def rows_of(self, koleksi: Koleksi) -> list:
        if koleksi.slug not in self._rows:
            self._rows[koleksi.slug] = version_rows(koleksi)
        return self._rows[koleksi.slug]

    def unread_changes(self, law: Regulation, until: str | None = None) -> list[dict[str, Any]]:
        """The omnibus laws in force that amend ``law`` with changes its text here does not hold
        (decision 0083), oldest first, each with the pasal that makes them; with ``until``, only
        those made by that day. A repealed one (UU 11/2020) is left to the law that replaced it."""
        found = [source for source in self._omnibus if law.id in source.unread_changes
                 and source.status not in ("dicabut", "tidak_berlaku")
                 and (until is None or (source.tanggal_penetapan or "") <= until)]
        return [self._unread_change(source, law)
                for source in sorted(found, key=lambda s: s.tanggal_penetapan or "")]

    def _unread_change(self, source: Regulation, law: Regulation) -> dict[str, Any]:
        pasal = source.unread_changes[law.id]
        href = self._pasal_href(source, pasal, law.id)
        enacted = next(iter(source.relationships["enacted_by"]), None)
        return {"label": cite_id(source.id), "subject": source.subject, "pasal": pasal,
                "enactedBy": UNDEFINED if enacted is None else cite_id(enacted),
                "href": _undefined_if_none(href)}

    def _revokers(self, law: Regulation) -> list[dict]:
        regs = self.regulations
        undone = self._revival(law)
        return [{**self._linked(i), "date": (regs.get(i).tanggal_penetapan if regs.get(i) else None)}
                for i in law.relationships["revoked_by"] if undone is None or i != undone[0]]

    def _revived(self, law: Regulation) -> Any:
        """The ruling a law applies again by, while no later law revoked it again: UU 15/1985,
        revived in 2004 and revoked by UU 30/2009, says only the latter."""
        revival = self._revival(law)
        if revival is None or len(law.relationships["revoked_by"]) > 1:
            return UNDEFINED
        return revival[1].record()

    def _revival(self, law: Regulation) -> tuple[str, Ruling] | None:
        """The law that revoked this one and the MK ruling that struck it down and says this one
        applies again (decision 0079): that revocation is undone (UU 25/1992 by ruling
        28/PUU-XI/2013 on UU 17/2012)."""
        for i in law.relationships["revoked_by"]:
            revoker = self.regulations.get(i)
            if revoker and revoker.struck and law.id in revoker.struck.revives:
                return i, revoker.struck
        return None

    def _relations(self, law: Regulation) -> list[dict]:
        related = law.relationships
        rows = [("mengubah", a["id"], _change_count(a.get("changes")), True) for a in self.regulations.listed_amends(law)]
        rows += [("mencabut", i, 0, False) for i in related["revokes"]]
        rows += [("menetapkan menjadi undang-undang", i, 0, False) for i in related["enacts"]]
        rows += [("ditetapkan menjadi undang-undang dengan", i, 0, False)
                 for i in related["enacted_by"]]
        return [{"verb": verb, "count": count, "history": history, **self._linked(i)}
                for verb, i, count, history in rows]

    def _notes(self, law: Regulation, comparable: bool, anchors: set[str]) -> dict[str, list]:
        return js_object(
            (number, [{"label": cite_id(i), "href": _undefined_if_none(self.change_href(i, law.id)),
                       "by": i if comparable and f"{i}-pasal-{number}" in anchors else UNDEFINED}
                      for i in ids])
            for number, ids in self.regulations.pasal_notes(law).items())

    def _steps(self, law: Regulation, koleksi: Koleksi) -> list[dict]:
        steps = []
        for event in self.collections.timeline(koleksi):
            if event.kind == "dicabut":
                continue
            if event.kind == "tidak-tersedia":
                label = cite_id(event.id) if event.id else re.sub(r"^Perubahan ", "perubahan ", event.what)
                steps.append({"kind": "missing", "label": label,
                              "title": f"{event.what}: belum tersedia"})
            else:
                steps.append({"kind": event.kind, "label": cite_id(event.law.id),
                              "here": event.law.id == law.id,
                              "href": _undefined_if_none(self.href(event.law.id)),
                              "order": ordinal(event.order) if event.kind == "perubahan" else UNDEFINED})
        return steps

    def _family(self, law: Regulation, koleksi: Koleksi, has_text: bool) -> dict:
        is_base = koleksi.base.id == law.id
        rows = self.rows_of(koleksi)
        # the row of this law's own text: its first point as the base, else its own id
        current = law.history["points"][0]["id"] if is_base and law.history else law.id
        latest = rows[-1] if rows else None
        # the comparison of the base law that ends in the version this law made, when it has one
        made_id = (None if is_base or not koleksi.base.has_text
                   else self.made_version(koleksi.base, law))

        def compare_id(row: VersionRow) -> Any:
            """The comparison's id of the version a row stands for: the base's on the first row
            (the original), the law's own version on the row it made."""
            if made_id is None or row.point is None:
                return UNDEFINED
            if row.point["kind"] == "asli":
                return koleksi.base.id
            return made_id if law.id in (row.point.get("after") or []) else UNDEFINED

        return {
            "slug": koleksi.slug, "name": koleksi.name, "named": koleksi.named, "isBase": is_base,
            "role": self.collections.role_label(koleksi, law.id),
            "versions": [{
                "kind": row.kind, "label": row.label, "sub": row.sub, "date": row.date,
                "href": _undefined_if_none(row.href), "inForce": row.in_force,
                "here": row.point is not None and row.point["id"] == current,
                "made": row.point is not None and not is_base
                and law.id in (row.point.get("after") or []),
                "compareId": compare_id(row),
            } for row in rows],
            "latestHref": latest.href if is_base and latest and latest.href else UNDEFINED,
            "comparable": has_text and is_base and self.has_amendment_steps(law),
            "steps": self._steps(law, koleksi),
        }

    def reader_law(self, law: Regulation, text: dict[str, Any] | None,
                   lampiran: list[str]) -> dict[str, Any]:
        """The record of one law; ``text`` is its reader text, None when it has none;
        ``lampiran`` the names of its Lampiran, each on a page of its own."""
        regs = self.regulations
        has_text = text is not None
        koleksi = self.collections.of(law.id)
        family = self._family(law, koleksi, has_text) if koleksi else None
        compared = self.compared_anchors(law)
        return {
            "path": f"/{law.path}", "title": law.title, "subject": law.subject,
            "shortName": _undefined_if_none(self.short_name(law)), "cite": law.short_cite,
            "year": law.year, "status": law.status,
            "statusLabel": STATUS_LABEL.get(law.status or "", law.status),
            "date": law.tanggal_penetapan, "place": law.tempat_penetapan,
            "promulgated": _undefined_if_none(law.tanggal_pengundangan),
            "official": law.pejabat_penetapan, "initiator": law.pemrakarsa,
            "pasalCount": next((v["pasal_count"] for v in law.versions
                                if (v.get("pasal_count") or 0) > 0), UNDEFINED),
            "amendmentCount": regs.amendment_count(law),
            "source": law.source_url, "sourceName": source_name(law.source_url),
            "pdf": law.source_pdf_url, "archive": _undefined_if_none(law.archive_url),
            "text": text, "missingText": UNDEFINED if has_text else _missing_text(law),
            "lampiran": lampiran or UNDEFINED,
            "revokedBy": self._revokers(law),
            "struck": UNDEFINED if law.struck is None else law.struck.record(),
            "revived": self._revived(law),
            # said on the newest text only: here when no merged version follows it
            "unread": (not (koleksi and has_text and koleksi.base.id == law.id
                            and len(self.rows_of(koleksi)) > 1)
                       and self.unread_changes(law)) or UNDEFINED,
            "relations": self._relations(law),
            "notes": self._notes(law, bool(family and family["comparable"]), compared),
            "family": _undefined_if_none(family),
            "topik": [{"name": t.name, "href": topic_href(t.slug)} for t in self.topics.of(law.id)],
        }


def _change_count(changes: dict | None) -> int:
    return sum(len((changes or {}).get(kind) or []) for kind in ("diubah", "disisipkan", "dihapus"))


def _missing_text(law: Regulation) -> str:
    if law.pdf_quality:
        return "ocr"
    return "unparsed" if law.parse_error else "pending"


def export_laws(laws_data: Laws, stage: Path, search: SearchRecords) -> str:
    """Write ``laws/**/index.json`` for every law of a ``SITE_TYPES`` type into ``stage``, and
    add the texts to ``search``; one law's reader text is built from its Bluebell text in a
    worker process."""
    laws = [law for law in laws_data.regulations.all if law.type in SITE_TYPES]
    if not laws:
        raise ValueError("The corpus contains no laws")
    for law in laws:
        if law.text_version and not law.has_text:
            raise ValueError(f"The text file is missing for {law.id}")
    jobs = [(law.folder / law.text_version["text"], law.akn) for law in laws if law.text_version]

    stage.mkdir(parents=True, exist_ok=True)
    scratch = Path(tempfile.mkdtemp(prefix=".laws-", dir=stage))
    try:
        with ProcessPoolExecutor() as pool:
            texts = pool.map(_tree_text, jobs, chunksize=4)          # in the order of ``laws``
            for law in laws:
                if not LAW_PATH.fullmatch(f"/{law.path}"):
                    raise ValueError(f"Invalid law path: {law.path}")
                text, lampiran = next(texts) if law.text_version else (None, [])
                if text is not None:
                    resolve_text_links(text, laws_data.regulations.page_of_work)
                write_json(scratch / law.path / "index.json",
                           laws_data.reader_law(law, text, [part.name for part in lampiran]))
                shown = {"cite": law.short_cite, "year": law.year, "subject": law.subject,
                         "pdf": _undefined_if_none(law.source_pdf_url)}
                pictures = laws_data.pictures(law)
                for file, page in lampiran_pages(f"/{law.path}", shown, lampiran, pictures).items():
                    write_json(scratch / law.path / file, page)
                if text is not None:
                    search.add_law(f"/{law.path}", law_heading(law.subject, law.title), text,
                                   law.type, law.year, law.status)
        os.rename(scratch, stage / "laws")
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    return f"Exported {len(laws)} laws"
