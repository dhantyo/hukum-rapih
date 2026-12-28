"""Topics (``topik``, decision 0064): named groups of laws, nested by ``parent``. The top
topics are BPK's subjects (``subjek`` in the records), as printed; a file of ``data/topik/``
without a ``law`` adds a topic of its own. A law's own tag (``corpus/koleksi.py``) is the lowest
level: it sits under the topic its file names as ``parent``.

A law is in the topics that name it and counts as in every topic above them. A topic file that
names a law brings in its family: the law it amends or that amends it.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from ..tag_files import read_tag_files
from .jstext import locale_key, slugify
from .koleksi import Collections, Koleksi
from .regulations import Regulation, Regulations


def topic_href(slug: str) -> str:
    """A topic's page: ``/topik/pertambangan-migas-mineral-dan-energi/``."""
    return f"/topik/{slug}/"


@dataclass(frozen=True)
class Topic:
    slug: str
    name: str                # BPK's subject as printed ("PERTAMBANGAN MIGAS, MINERAL DAN ENERGI")
    parent: str | None
    from_bpk: bool           # a subject of BPK's, not a file in data/topik


class Topics:
    """Every topic, the laws in each and the topics of each law."""

    def __init__(self, data_dir: Path, regulations: Regulations, collections: Collections) -> None:
        self._regulations = regulations
        self._collections = collections
        self._by_slug: dict[str, Topic] = {}
        self._named: dict[str, list[str]] = {}
        self._add_subjects()
        self._add_files(data_dir)
        self.all = sorted(self._by_slug.values(), key=lambda t: locale_key(t.name))
        self._check_parents()
        self._of = self._topics_of_laws()

    def _add_subjects(self) -> None:
        for law in self._regulations.all:
            for name in law.subjek:
                slug = slugify(name)
                self._by_slug.setdefault(slug, Topic(slug, name, None, True))
                self._named.setdefault(slug, []).append(law.id)

    def _add_files(self, data_dir: Path) -> None:
        for tag in read_tag_files(data_dir):
            if tag.law is not None or tag.everyday is not None:
                continue
            if tag.slug in self._by_slug:
                raise ValueError(f"Topic {tag.slug}: the slug of a BPK subject or another topic")
            self._by_slug[tag.slug] = Topic(tag.slug, tag.name, tag.parent, False)
            self._named[tag.slug] = [i for law_id in tag.laws for i in self._family(law_id)]

    def _topics_of_laws(self) -> dict[str, list[Topic]]:
        """Every topic that names a law, and the topic each law's own tag sits under."""
        of: dict[str, list[Topic]] = {}
        for topic in self.all:
            for law_id in dict.fromkeys(self._named[topic.slug]):
                of.setdefault(law_id, []).append(topic)
        for koleksi in self._collections.all:
            if koleksi.parent is not None:
                for law_id in self.collection_laws(koleksi):
                    of.setdefault(law_id, []).append(self._by_slug[koleksi.parent])
        return of

    def _family(self, law_id: str) -> list[str]:
        koleksi = self._collections.of(law_id)
        return [law_id] if koleksi is None else self.collection_laws(koleksi)

    def _check_parents(self) -> None:
        parents = {t.slug: t.parent for t in self.all if t.parent is not None}
        named = {k.slug: k.parent for k in self._collections.all if k.parent is not None}
        for slug, parent in {**parents, **named}.items():
            if parent not in self._by_slug:
                raise ValueError(f"Tag {slug}: no topic {parent}")
        for slug in parents:
            seen = {slug}
            while (slug := parents.get(slug)) is not None:
                if slug in seen:
                    raise ValueError(f"Topic {slug} is its own parent")
                seen.add(slug)

    def get(self, slug: str) -> Topic | None:
        return self._by_slug.get(slug)

    def path(self, topic: Topic) -> list[Topic]:
        """The topics above ``topic``, the top one first."""
        above: list[Topic] = []
        while topic.parent is not None:
            topic = self._by_slug[topic.parent]
            above.insert(0, topic)
        return above

    def children(self, topic: Topic) -> list[Topic]:
        return [t for t in self.all if t.parent == topic.slug]

    def collections_under(self, topic: Topic) -> list[Koleksi]:
        """The laws' own tags directly under ``topic``, by name."""
        return sorted((k for k in self._collections.all if k.parent == topic.slug),
                      key=lambda k: locale_key(k.name))

    def collection_laws(self, koleksi: Koleksi) -> list[str]:
        """A law's own tag: the law and its amendments, without the laws it replaced."""
        return [m.id for m in self._collections.members(koleksi)
                if m.role != "pendahulu" and m.law is not None]

    def laws(self, topic: Topic) -> list[Regulation]:
        """Every law in ``topic`` and the topics and tags under it, newest first as in
        ``Regulations.all``."""
        ids = set(self._named[topic.slug])
        for koleksi in self.collections_under(topic):
            ids.update(self.collection_laws(koleksi))
        for child in self.children(topic):
            ids.update(law.id for law in self.laws(child))
        return [law for law in self._regulations.all if law.id in ids]

    def of(self, law_id: str) -> list[Topic]:
        """The narrowest topics a law is in, by name: a topic above another of them is left
        out, since the law counts as in it already."""
        topics = list(dict.fromkeys(self._of.get(law_id, [])))
        above = {t.slug for topic in topics for t in self.path(topic)}
        return sorted((t for t in topics if t.slug not in above), key=lambda t: locale_key(t.name))
