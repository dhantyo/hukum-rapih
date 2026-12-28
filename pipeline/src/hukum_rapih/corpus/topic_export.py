"""``topik/<slug>.json`` for every topic and ``topik/index.json`` for the top ones (decision
0064) and the everyday ones (decision 0106): ``server/records/topik.ts`` in ``web/``."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from .catalog import law_row
from .everyday import EverydayTopic
from .koleksi import Koleksi
from .laws import Laws
from .lineage import Lines, topic_timeline
from .topik import Topic, topic_href
from .write import write_json

_SLUG = re.compile(r"[a-z0-9-]+")


def export_topics(laws: Laws, stage: Path) -> str:
    topics = laws.topics
    lines = Lines(laws.regulations)
    for topic in (*topics.all, *laws.everyday):
        if not _SLUG.fullmatch(topic.slug):
            raise ValueError(f"Invalid topic slug: {topic.slug}")
    for topic in topics.all:
        write_json(stage / "topik" / f"{topic.slug}.json", _topic_record(laws, lines, topic))
    for everyday in laws.everyday:
        write_json(stage / "topik" / f"{everyday.slug}.json", _everyday_record(laws, everyday))
    write_json(stage / "topik" / "index.json",
               {"everyday": [_everyday_entry(t) for t in laws.everyday],
                "topics": [_topic_entry(laws, t) for t in topics.all if t.parent is None]})
    return f"Exported {len(topics.all)} topics and {len(laws.everyday)} everyday topics"


def _topic_entry(laws: Laws, topic: Topic) -> dict[str, Any]:
    return {"name": topic.name, "href": topic_href(topic.slug), "count": len(laws.topics.laws(topic))}


def _everyday_entry(topic: EverydayTopic) -> dict[str, Any]:
    return {"name": topic.name, "href": topic_href(topic.slug), "count": len(topic.laws),
            "aliases": list(topic.aliases)}


def _everyday_record(laws: Laws, topic: EverydayTopic) -> dict[str, Any]:
    """The record of a topic with its laws in the order chosen, without a timeline."""
    return {
        "slug": topic.slug, "name": topic.name, "fromBpk": False, "path": [], "children": [],
        "subjects": [_topic_entry(laws, t) for t in topic.subjects],
        "laws": [law_row(laws, law) for law in topic.laws],
    }


def _collection_entry(laws: Laws, koleksi: Koleksi) -> dict[str, Any]:
    """A law's own tag under a topic links the law's page: it has no page of its own."""
    return {"name": koleksi.name, "href": f"/{koleksi.base.path}",
            "count": len(laws.topics.collection_laws(koleksi))}


def _topic_record(laws: Laws, lines: Lines, topic: Topic) -> dict[str, Any]:
    topics = laws.topics
    members = topics.laws(topic)
    return {
        "slug": topic.slug, "name": topic.name, "fromBpk": topic.from_bpk,
        "path": [{"name": t.name, "href": topic_href(t.slug)} for t in topics.path(topic)],
        "children": [*(_topic_entry(laws, t) for t in topics.children(topic)),
                     *(_collection_entry(laws, k) for k in topics.collections_under(topic))],
        "timeline": topic_timeline(laws.regulations, lines, members),
        "laws": [law_row(laws, law) for law in members],
    }
