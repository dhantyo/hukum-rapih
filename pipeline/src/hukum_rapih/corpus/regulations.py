"""The law records as the website's code sees them (``web/src/lib/peraturan.ts``): display
title and subject, the status the site shows, relations with their defaults, the history of a
law's amendments. Records are read through ``load_record``.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from ..records import load_record
from ..relations import only_enacts
from .jstext import judul
from .titles import tanggal

# type -> (name, short name), as ``JENIS`` in peraturan.ts
JENIS = {
    "uu": ("Undang-Undang", "UU"),
    "perppu": ("Peraturan Pemerintah Pengganti Undang-Undang", "Perppu"),
    "pp": ("Peraturan Pemerintah", "PP"),
    "perpres": ("Peraturan Presiden", "Perpres"),
    "uud": ("Undang-Undang Dasar", "UUD"),
    "uud-perubahan": ("Perubahan Undang-Undang Dasar", "Perubahan UUD"),
}
# The types the site has pages for, as ``SITE_JENIS`` in ``web/src/lib/schemas.ts`` (decisions
# 0047, 0063 and 0076); Keppres 150/1959 is in data/ (decision 0027) but not shown.
SITE_TYPES = frozenset({"uu", "perppu", "pp", "perpres", "uud", "uud-perubahan"})
# The constitution its amendments amend: they are cited after it, "Perubahan Kedua UUD 1945".
UUD_CITE = "UUD 1945"
ORDINALS = ["", "pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh",
            "kedelapan", "kesembilan", "kesepuluh"]
STATUS_LABEL = {
    "berlaku": "Berlaku",
    "diubah": "Diubah",
    "dicabut": "Dicabut",
    "tidak_berlaku": "Tidak berlaku",
}
# the status a law shows once a dated MK ruling struck all of it, whatever BPK's says (decision 0079)
STRUCK = "tidak_berlaku"
# status key of a law -> the ``status`` search filter; a bill has "ruu" (see ``search_status``)
_SEARCH_STATUS = {"berlaku": "berlaku", "diubah": "diubah", "dicabut": "tidak_berlaku",
                  "tidak_berlaku": "tidak_berlaku"}

def ordinal(n: int) -> str:
    return ORDINALS[n] if 0 <= n < len(ORDINALS) else f"ke-{n}"


def _cite(kind: str, number: str | None, year: int | str) -> str:
    """"UU 11/2008"; the constitution has no number ("UUD 1945") and its amendments are cited by
    their order ("Perubahan Kedua UUD 1945"), as decision 0027 names them."""
    if kind == "uud":
        return f"UUD {year}"
    if kind == "uud-perubahan" and number and number.isdigit():
        return f"Perubahan {ordinal(int(number)).capitalize()} {UUD_CITE}"
    short = "UU Darurat" if kind == "uu-drt" else JENIS[kind][1] if kind in JENIS else kind.upper()
    return f"{short} {(number or '').upper()}/{year}"


def search_status(status: str | None, *, bill: bool = False) -> str | None:
    """The ``status`` filter of the full-text search for a law's catalog status key: a repealed
    law (``dicabut``) is ``tidak_berlaku`` like one that lapsed, a bill is ``ruu``, and a law
    with no known status has none. The key alone decides: a law with amendments is ``diubah``
    only when its key says so."""
    return "ruu" if bill else _SEARCH_STATUS.get(status or "")


SOURCE_NAMES = {"peraturan.bpk.go.id": "JDIH BPK", "peraturan.go.id": "peraturan.go.id"}
_NO_RELATIONS: dict[str, list] = {
    "amends": [], "amended_by": [], "revokes": [], "revoked_by": [], "enacts": [], "enacted_by": [],
}
_CITATION = re.compile(
    r"^\s*(?:UNDANG-UNDANG|PERATURAN\s+\S+)(?:\s+REPUBLIK\s+INDONESIA)?\s+NOMOR\s+\S+\s+TAHUN\s+"
    r"[0-9]{4}\s+TENTANG\s+", re.IGNORECASE)
# The constitution and its amendments are named, not numbered: their record's title is the
# printed one ("Perubahan Pertama Undang-Undang Dasar Negara Republik Indonesia Tahun 1945").
_TITLED = frozenset({"uud", "uud-perubahan"})
_DOC_DATE = re.compile(r"_[0-9]{4}-[0-9]{2}-[0-9]{2}$")
_CITE_ID = re.compile(r"([a-z-]+)_(?:([0-9a-z]+)_)?([0-9]{4})")
_LEADING_INT = re.compile(r"\s*[+-]?[0-9]+")


@dataclass(frozen=True)
class Regulation:
    id: str
    akn: str                        # the FRBR URI the Akoma Ntoso text is generated under
    type: str
    number: str | None             # None for the UUD 1945, which has no number
    year: int
    title: str                      # "Undang-Undang Nomor 11 Tahun 2008"
    subject: str                    # "" when the record has no ``tentang``
    subjek: tuple[str, ...]         # BPK's subjects, as printed: ("APBN",); the top topics
    status: str | None
    tanggal_penetapan: str | None
    tanggal_pengundangan: str | None
    tempat_penetapan: str | None
    pejabat_penetapan: str | None
    pemrakarsa: str | None
    source_url: str | None
    source_pdf_url: str | None
    pdf_quality: str | None
    parse_error: str | None
    versions: list[dict]
    relationships: dict[str, list]  # every key present, as ``rel`` in peraturan.ts
    history: dict | None
    folder: Path                    # where the record and its texts are
    archive_url: str | None
    repeals: tuple[Repeal, ...] = ()  # what its own text says it revokes (``relations``)
    # the laws it amends as an omnibus law, whose changes are not read: law id -> its own pasal
    # that changes it (decision 0083)
    unread_changes: dict[str, str] = field(default_factory=dict)
    struck: Ruling | None = None    # the dated MK ruling that the whole of it does not bind

    @property
    def omnibus(self) -> bool:
        """Whether it changes other laws from pasal of its own (Cipta Kerja), so that it is a law of
        its own beside being an amendment of each (decision 0084)."""
        amends = self.relationships["amends"]
        return bool(amends) and all(a.get("at") for a in amends)

    @property
    def path(self) -> str:
        """The law's site path without the leading slash: ``uu/4/2009/``, or ``uud/1945/`` for
        a regulation with no number."""
        number = "" if self.number is None else f"{self.number}/"
        return f"{self.type}/{number}{self.year}/"

    @property
    def short_cite(self) -> str:
        return _cite(self.type, self.number, self.year)

    @property
    def text_version(self) -> dict | None:
        """The version the reader shows: the first one with a text file."""
        return next((v for v in self.versions if v.get("text")), None)

    @property
    def has_text(self) -> bool:
        """Whether the text file of ``text_version`` exists."""
        version = self.text_version
        return version is not None and (self.folder / version["text"]).exists()


@dataclass(frozen=True)
class Ruling:
    """An MK ruling, read out on ``date``, that the whole law is no longer binding, and the laws
    it says apply again (``parts`` and ``date`` in ``uji_materi``, decision 0068)."""
    putusan: str
    url: str
    date: str
    revives: tuple[str, ...]

    def record(self) -> dict[str, Any]:
        """The ruling as the site shows it: its number, its PDF and the day it was read out."""
        return {"putusan": self.putusan, "url": self.url, "date": self.date,
                "dateLabel": tanggal(self.date)}


@dataclass(frozen=True)
class Repeal:
    """One law this law's text revokes; ``whole`` is False when it names only some pasal or
    some matter ("ketentuan yang mengatur mengenai …"), or says "sebagian"."""
    target: str
    whole: bool


@dataclass(frozen=True)
class HistoryEvent:
    date: str | None
    kind: str                       # diundangkan | diubah | dicabut | ditetapkan
    by: str | None = None           # the id of the law that did it
    changes: dict | None = None
    order: int | None = None        # diubah: which amendment of the law this is, when it says


def cite_id(law_id: str) -> str:
    """"uu_11_2008" -> "UU 11/2008", "perppu_2_2022" -> "Perppu 2/2022", "uud_1945" -> "UUD 1945"."""
    m = _CITE_ID.fullmatch(law_id)
    return _cite(m[1], m[2], m[3]) if m else law_id


def source_host(url: str | None) -> str | None:
    return urlsplit(url).hostname if url else None


def source_name(url: str | None) -> str | None:
    host = source_host(url)
    return SOURCE_NAMES.get(host, host) if host else None


def _archive_urls(data_dir: Path) -> dict[str, str]:
    """Archive links per regulation id, from the source manifests."""
    urls: dict[str, str] = {}
    for manifest in sorted((data_dir / "sources" / "manifests").glob("*")):
        for line in manifest.read_text(encoding="utf-8").split("\n"):
            if not line.strip():
                continue
            entry = json.loads(line)
            if entry.get("archive_url") and entry.get("doc_id"):
                urls[_DOC_DATE.sub("", str(entry["doc_id"]))] = entry["archive_url"]
    return urls


def _status(raw: str | None) -> str | None:
    # peraturan.go.id: "Tidak Berlaku Dicabut Oleh : Undang-Undang Nomor 40 Tahun 2007 ..."
    if re.search("dicabut", raw or "", re.IGNORECASE):
        return "dicabut"
    return "tidak_berlaku" if re.search("tidak berlaku", raw or "", re.IGNORECASE) else raw


def _from_record(rec: dict, folder: Path, archived: dict[str, str]) -> Regulation:
    name = JENIS[rec["type"]][0] if rec["type"] in JENIS else rec["type"].upper()
    number = None if rec["number"] is None else str(rec["number"])
    title = rec["title"] if rec["type"] in _TITLED else \
        f"{name} Nomor {str(number).upper()} Tahun {rec['year']}"
    struck = _struck(rec.get("uji_materi"))
    return Regulation(
        id=rec["id"], akn=rec["akn"], type=rec["type"], number=number, year=rec["year"],
        title=title,
        subject=_subject(rec["tentang"]),
        subjek=_subjects(rec.get("subjek")),
        status=STRUCK if struck else _status(rec["status"]),
        tanggal_penetapan=rec["tanggal_penetapan"],
        tanggal_pengundangan=rec.get("tanggal_pengundangan"), tempat_penetapan=rec["tempat_penetapan"],
        pejabat_penetapan=judul(rec["pejabat_penetapan"]) if rec["pejabat_penetapan"] else None,
        pemrakarsa=judul(rec["pemrakarsa"]) if rec["pemrakarsa"] else None,
        source_url=rec["source_url"], source_pdf_url=rec["source_pdf_url"],
        pdf_quality=rec.get("pdf_quality"), parse_error=rec.get("parse_error"),
        versions=rec["versions"],
        relationships={**_NO_RELATIONS, **(rec["relationships"] or {})},
        history=rec.get("history"), folder=folder, archive_url=archived.get(rec["id"]),
        repeals=_repeals(rec.get("relations")),
        unread_changes={rel["target"]: rel["at"].removeprefix("Pasal ")
                        for rel in rec.get("relations") or ()
                        if rel["type"] == "substitution" and rel["confidence"] == "clean"
                        and rel["target"] not in {a["id"] for a in rec["relationships"]["amends"]}},
        struck=struck,
    )


def _subject(tentang: str | None) -> str:
    """What a law is about, "" when BPK gives no words for it (UU 15/1950: "----------------------")."""
    subject = judul(_CITATION.sub("", tentang)) if tentang else ""
    return subject if any(c.isalnum() for c in subject) else ""


def _struck(rulings: list[dict] | None) -> Ruling | None:
    """The first dated ruling with a ``whole_law`` part: an undated one binds from no known day."""
    for ruling in rulings or ():
        kinds = [part["kind"] for part in ruling.get("parts") or ()]
        if "whole_law" in kinds and ruling.get("date"):
            return Ruling(ruling["putusan"], ruling["url"], ruling["date"], tuple(
                part["target"] for part in ruling["parts"] if part["kind"] == "revives"))
    return None


def _repeals(relations: list[dict] | None) -> tuple[Repeal, ...]:
    return tuple(
        Repeal(rel["target"], not (rel.get("pasal") or rel.get("scope")
                                   or rel.get("subtype") == "sebagian"))
        for rel in relations or () if rel["type"] == "repeal" and rel.get("target"))


def _subjects(subjek: str | None) -> tuple[str, ...]:
    """BPK joins a law's subjects with " - " ("PERS, POS, DAN PERIKLANAN - TELEKOMUNIKASI, …");
    a subject itself may hold a bare hyphen ("EKSPOR-IMPOR")."""
    return tuple(part.strip() for part in subjek.split(" - ")) if subjek else ()


def _leading_int(number: str) -> int:
    """``parseInt(number, 10) || 0``"""
    m = _LEADING_INT.match(number)
    return int(m[0]) if m else 0


def amends_entry(by: Regulation | None, target_id: str) -> dict[str, Any] | None:
    """The entry of ``by``'s ``amends`` list that names ``target_id``."""
    if by is None:
        return None
    return next((a for a in by.relationships["amends"] if a["id"] == target_id), None)


class Regulations:
    """Every law record under ``data/peraturan``, newest first, with lookups by id."""

    def __init__(self, data_dir: Path, types: frozenset[str] | None = SITE_TYPES) -> None:
        """``types``: the record types to read; None reads all."""
        archived = _archive_urls(data_dir)
        found = []
        for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml"), key=_by_folders):
            folders = _by_folders(path)
            if path.stem == folders[2] and not folders[0].startswith(".") \
                    and not folders[1].startswith("."):
                rec = load_record(path)
                if types is None or rec["type"] in types:
                    found.append(_from_record(rec, path.parent, archived))
        self.all = sorted(found, key=lambda r: (-r.year, -_leading_int(r.number or "")))
        self._by_id = {r.id: r for r in self.all}
        self._by_work = {r.akn: r for r in self.all}

    def get(self, law_id: str) -> Regulation | None:
        return self._by_id.get(law_id)

    def text_law(self, law: Regulation) -> Regulation:
        """The regulation whose text the amendments of ``law`` change: the Perppu it only enacts
        (UU 1/2015: Perppu 1/2014), else itself (decision 0088)."""
        enacted = next(iter(law.relationships["enacts"]), None)
        perppu = self.get(enacted) if enacted else None
        return perppu if perppu and perppu.has_text and only_enacts(law.versions, perppu.versions) else law

    def omnibus_of(self, law: Regulation) -> Regulation | None:
        """The omnibus law that ``law`` is or enacts, if any (UU 6/2023: Perppu 2/2022)."""
        return next((other for other in (law, *map(self.get, law.relationships["enacts"]))
                     if other is not None and other.omnibus), None)

    def listed_amends(self, law: Regulation) -> list[dict]:
        """The ``amends`` a law's page and its row list: none for an omnibus law while the changes to
        some laws are not read, since the others would pass for all it amends (decision 0084)."""
        amends = law.relationships["amends"]
        source = self.omnibus_of(law) or law
        if not source.unread_changes:
            return amends
        return [a for a in amends if not a.get("at")] if source is law else []

    def page_of_work(self, akn: str) -> str | None:
        """Site page (``/uu/6/2011/``) of the regulation with this Akoma Ntoso Work, if it has one."""
        law = self._by_work.get(akn)
        return f"/{law.path}" if law and law.type in SITE_TYPES else None

    def path_of(self, law_id: str) -> str | None:
        """Site path for a regulation id, if we have its page."""
        law = self.get(law_id)
        return law.path if law else None

    def name_of(self, law_id: str) -> str:
        """"UU 11/2008 tentang Informasi dan Transaksi Elektronik"."""
        law = self.get(law_id)
        return f"{cite_id(law_id)} tentang {law.subject}" if law and law.subject else cite_id(law_id)

    def history(self, law: Regulation) -> list[HistoryEvent]:
        """Everything that happened to a regulation, oldest first: its enactment, each law that
        amended it (with the pasal it changed), revocation, and confirmation of a Perppu."""
        related = law.relationships
        events = [HistoryEvent(law.tanggal_penetapan, "diundangkan")]
        for by_id in related["amended_by"]:
            by = self.get(by_id)
            entry = amends_entry(by, law.id) or {}
            events.append(HistoryEvent(by.tanggal_penetapan if by else None, "diubah", by_id,
                                       entry.get("changes"), entry.get("order")))
        for key, kind in (("revoked_by", "dicabut"), ("enacted_by", "ditetapkan")):
            for by_id in related[key]:
                by = self.get(by_id)
                events.append(HistoryEvent(by.tanggal_penetapan if by else None, kind, by_id))
        return sorted(events, key=lambda e: e.date or "9999")

    def pasal_notes(self, law: Regulation) -> dict[str, list[str]]:
        """Per pasal number: the laws that changed it (for markers in the text)."""
        notes: dict[str, list[str]] = {}
        for event in self.history(law):
            if event.kind != "diubah" or not event.changes:
                continue
            for number in [*(event.changes.get("diubah") or []), *(event.changes.get("dihapus") or [])]:
                notes.setdefault(number, []).append(event.by)
        return notes

    def amendment_count(self, law: Regulation) -> int:
        """How many times a law was amended: the laws we know, or more when an amending law's
        title says so ("perubahan keempat" while we only know two)."""
        orders = []
        amended_by = law.relationships["amended_by"]
        for by_id in amended_by:
            by = self.get(by_id)
            # the law enacting a Perppu that amended it is no amendment of its own (history.py)
            if by and set(by.relationships["enacts"]) & set(amended_by):
                continue
            order = (amends_entry(by, law.id) or {}).get("order")
            orders.append(1 if order is None else order)
        return max(len(orders), *orders, 0)


def _by_folders(path: Path) -> tuple[str, ...]:
    return path.parts[-4:-1]

