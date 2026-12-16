"""Collections ("koleksi"): a law, the laws that amend it and the laws it replaced, under the
name people use for them ("UU ITE") (``web/src/lib/koleksi.ts``). Named ones come from
``data/koleksi/*.yaml``; every other amended law gets an unnamed collection titled after its
subject. Members are derived from the relationships in the law records.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from ..yamlio import load_yaml
from .jstext import locale_key, slugify
from .regulations import Regulation, Regulations, amends_entry, cite_id

ORDINALS = ["", "pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh",
             "kedelapan", "kesembilan", "kesepuluh"]

Role = Literal["pokok", "perubahan", "pendahulu"]

# Words of a subject that frame it, not what it is about: "Pokok-Pokok Pemerintahan di Daerah"
# and "Pemerintahan Daerah" are about the same matter
FRAMING = frozenset({"aturan", "dan", "di", "ketentuan", "mengenai", "pokok", "tentang", "yang"})
LAW_ACTS = frozenset({"pencabutan", "penetapan", "penghapusan", "perubahan"})


def ordinal(n: int) -> str:
    return ORDINALS[n] if 0 <= n < len(ORDINALS) else f"ke-{n}"


@dataclass(frozen=True)
class Koleksi:
    slug: str
    name: str                # "UU ITE"; for unnamed ones the subject
    named: bool              # has a common short name (a file in data/koleksi)
    base: Regulation
    title: str = ""          # "Informasi dan Transaksi Elektronik"
    aliases: tuple[str, ...] = ()

    @property
    def path(self) -> str:
        return f"koleksi/{self.slug}/"


@dataclass(frozen=True)
class Member:
    id: str
    law: Regulation | None   # None: named in the relations but not in data/
    role: Role
    order: int | None = None  # for amendments: 1 = pertama ...
    of: str | None = None     # a replaced law's amendment: the law it amended
    enacts: str | None = None  # an amendment that makes this Perppu (also an amendment) a law


def subject_words(subject: str) -> frozenset[str]:
    """What a subject is about, as words: "Daerah-Daerah" is "daerah", framing words left out."""
    words = {part for word in re.findall(r"[a-z]+(?:-[a-z]+)*", subject.lower())
             for part in word.split("-")}
    return frozenset(words - FRAMING)


@dataclass(frozen=True)
class TimelineEvent:
    kind: str                # pendahulu | pokok | perubahan | dicabut | ditetapkan-dari | tidak-tersedia
    law: Regulation | None = None
    order: int = 0
    what: str = ""           # tidak-tersedia: what is missing
    id: str | None = None
    why: str = ""


def _not_imported(law_id: str) -> str:
    if law_id.startswith("perppu_"):
        return "Perppu belum kami impor; baru undang-undang yang tersedia."
    if law_id.startswith("uu-drt_"):
        return "Undang-undang darurat belum kami impor."
    return "Disebut dalam data sumber, tetapi belum ada di koleksi kami."


class Collections:
    """Every collection, named ones first, and the collection each law belongs to."""

    def __init__(self, data_dir: Path, regulations: Regulations) -> None:
        self.regulations = regulations
        self._extra_members: dict[str, list[str]] = {}
        named = self._named(data_dir / "koleksi")
        taken = {k.base.id for k in named}
        self._earlier = {law.id: earlier.id for law in regulations.all
                         if not law.relationships["amends"]
                         and (earlier := self._replaced(law)) and earlier.id not in taken}
        # the newest law on a matter heads its collection when it or a law it replaced was
        # amended (2026-12-16: UU 28/2014 on Hak Cipta, never amended, after UU 6/1982)
        heads = [law for law in regulations.all if law.id in taken or (
            not law.relationships["amends"]
            and any(each.relationships["amended_by"] for each in [*self.lineage(law), law]))]
        replaced = {earlier.id for law in heads for earlier in self.lineage(law)}
        slugs = {k.slug for k in named}
        unnamed = []
        for law in heads:
            if law.id in taken or law.id in replaced:
                continue
            slug = slugify(law.subject or law.id) or law.id
            if slug in slugs:
                slug = f"{slug}-{law.year}"
            slugs.add(slug)
            unnamed.append(Koleksi(slug, law.subject or law.title, False, law, law.subject))
        self.all = [*named, *sorted(unnamed, key=lambda k: locale_key(k.name))]
        self._of: dict[str, Koleksi] = {}
        for koleksi in self.all:
            for member in self.members(koleksi):
                self._of.setdefault(member.id, koleksi)

    def _named(self, folder: Path) -> list[Koleksi]:
        found = []
        for path in sorted(folder.glob("*.yaml")) if folder.exists() else []:
            data = load_yaml(path.read_text(encoding="utf-8"))
            base = self.regulations.get(data["base"])
            if base is None:
                continue
            found.append(Koleksi(data["slug"], data["name"], True, base,
                                 base.subject if data.get("title") is None else data["title"],
                                 tuple(data.get("aliases") or ())))
            self._extra_members[data["slug"]] = data.get("members") or []
        return sorted(found, key=lambda k: locale_key(k.name))

    def _replaced(self, law: Regulation) -> Regulation | None:
        """The one law ``law`` replaced on the same matter: of the laws it revoked, the only one
        whose subject holds all the words of its own or whose words its own all hold (2026-12-16:
        UU 8/2019 on Haji dan Umrah replaced UU 13/2008 on Haji), or of several, the only one
        with the same words. An omnibus law that replaced several on its matter (UU 17/2023 on Kesehatan
        Jiwa, Tenaga Kesehatan …) has none."""
        own = subject_words(law.subject)
        # a law about another law ("Pencabutan Undang-Undang …") is on no matter of its own
        broader = own.isdisjoint(LAW_ACTS)
        found = [earlier for i in law.relationships["revokes"]
                 if (earlier := self.regulations.get(i)) and own
                 and (own <= (theirs := subject_words(earlier.subject))
                      or (broader and theirs and theirs <= own))]
        if len(found) > 1:
            found = [earlier for earlier in found if subject_words(earlier.subject) == own]
        return found[0] if len(found) == 1 else None

    def lineage(self, law: Regulation) -> list[Regulation]:
        """The laws ``law`` replaced one after another on the same matter, oldest first
        (2026-12-15: UU 23/2014 on Pemerintahan Daerah back to UU 22/1948)."""
        out: list[Regulation] = []
        at = self._earlier.get(law.id)
        while at and at != law.id and all(earlier.id != at for earlier in out):
            earlier = self.regulations.get(at)
            out.append(earlier)
            at = self._earlier.get(at)
        return out[::-1]

    def of(self, law_id: str) -> Koleksi | None:
        """The collection a law belongs to (as base, amendment or replaced law)."""
        return self._of.get(law_id)

    def members(self, koleksi: Koleksi) -> list[Member]:
        """The laws in a collection: replaced laws first, then the base law and its amendments
        by date."""
        regs = self.regulations
        relations = koleksi.base.relationships

        def date(law_id: str) -> str:
            law = regs.get(law_id)
            return (law.tanggal_penetapan or str(law.year)) if law else ""

        lineage = self.lineage(koleksi.base)
        predecessors = sorted(dict.fromkeys([*(law.id for law in lineage), *relations["revokes"],
                                             *self._extra_members.get(koleksi.slug, [])]), key=date)
        earlier = [Member(i, regs.get(i), "pendahulu") for i in predecessors]
        earlier += [Member(i, regs.get(i), "pendahulu", of=law.id)
                    for law in lineage for i in law.relationships["amended_by"]]
        amendments: list[Member] = []
        number = 0
        for law_id in relations["amended_by"]:
            law = regs.get(law_id)
            # the law enacting a Perppu that amended the base shares its number (history.py)
            enacted = next((m for m in amendments if law and m.id in law.relationships["enacts"]),
                           None)
            if enacted:
                amendments.append(Member(law_id, law, "perubahan", enacted.order,
                                         enacts=enacted.id))
                continue
            order = (amends_entry(law, koleksi.base.id) or {}).get("order")
            number = order if order is not None else number + 1
            amendments.append(Member(law_id, law, "perubahan", number))
        return [*sorted(earlier, key=lambda m: date(m.id)),
                Member(koleksi.base.id, koleksi.base, "pokok"), *amendments]

    def timeline(self, koleksi: Koleksi) -> list[TimelineEvent]:
        """Everything that happened to the collection, oldest first, with what we lack marked."""
        regs, base = self.regulations, koleksi.base
        out: list[TimelineEvent] = []
        members = self.members(koleksi)
        for m in (m for m in members if m.role == "pendahulu" and m.of is None):
            out.append(TimelineEvent("pendahulu", m.law) if m.law else TimelineEvent(
                "tidak-tersedia", what="Undang-undang yang digantikan", id=m.id,
                why=_not_imported(m.id)))
        for law_id in base.relationships["enacts"]:
            law = regs.get(law_id)
            out.append(TimelineEvent("ditetapkan-dari", law) if law else TimelineEvent(
                "tidak-tersedia", what="Perppu yang ditetapkan menjadi undang-undang ini",
                id=law_id, why=_not_imported(law_id)))
        out.append(TimelineEvent("pokok", base))
        seen = 0
        for m in (m for m in members if m.role == "perubahan"):
            if m.enacts:
                out.append(TimelineEvent("perubahan", m.law, m.order) if m.law else TimelineEvent(
                    "tidak-tersedia", what=f"Penetapan perubahan {ordinal(m.order)}", id=m.id,
                    why=_not_imported(m.id)))
                continue
            order = m.order if m.order is not None else seen + 1
            for n in range(seen + 1, order):
                out.append(TimelineEvent(
                    "tidak-tersedia", what=f"Perubahan {ordinal(n)}",
                    why=f"Judul {cite_id(m.id)} menyebut dirinya perubahan {ordinal(order)}, jadi "
                        "ada perubahan sebelumnya yang belum tercatat di sini. Biasanya melalui "
                        "undang-undang yang mengubah banyak undang-undang sekaligus, seperti UU "
                        "Cipta Kerja."))
            seen = max(seen + 1, order)
            out.append(TimelineEvent("perubahan", m.law, order) if m.law else TimelineEvent(
                "tidak-tersedia", what=f"Perubahan {ordinal(order)}", id=m.id,
                why=_not_imported(m.id)))
        for law_id in base.relationships["revoked_by"]:
            law = regs.get(law_id)
            out.append(TimelineEvent("dicabut", law) if law else TimelineEvent(
                "tidak-tersedia", what="Undang-undang yang mencabut", id=law_id,
                why=_not_imported(law_id)))
        return out

    def role_label(self, koleksi: Koleksi, law_id: str) -> str:
        """A law's place in its collection, for the box on its own page."""
        if koleksi.base.id == law_id:
            return "Undang-undang pokok"
        member = next((m for m in self.members(koleksi) if m.id == law_id), None)
        if member and member.role == "perubahan":
            return f"Perubahan {ordinal(member.order if member.order is not None else 1)}"
        return "Digantikan" if member and member.role == "pendahulu" else "Terkait"
