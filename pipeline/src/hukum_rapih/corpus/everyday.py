"""Everyday topics (decision 0106): the files of ``data/topik/`` with ``everyday``, their place on
the site. Each is a short list of laws chosen by hand under a name people use, beside the BPK
subjects that hold every law about it.

They stand apart from ``Topics``: a law's family does not join, and a law's page does not list them.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from ..tag_files import TagFile, read_tag_files
from .regulations import Regulation, Regulations, search_status
from .topik import Topic, Topics


@dataclass(frozen=True)
class EverydayTopic:
    slug: str
    name: str
    aliases: tuple[str, ...]          # other words that find it in the search
    laws: tuple[Regulation, ...]      # in the order of the file: the main law first
    subjects: tuple[Topic, ...]       # BPK's subjects with every law about it


def read_everyday_topics(
    data_dir: Path, regulations: Regulations, topics: Topics
) -> list[EverydayTopic]:
    """Every everyday topic, in the order its file gives."""
    tags = [tag for tag in read_tag_files(data_dir) if tag.everyday is not None]
    return [_topic(tag, regulations, topics)
            for tag in sorted(tags, key=lambda tag: (tag.everyday, tag.slug))]


def _topic(tag: TagFile, regulations: Regulations, topics: Topics) -> EverydayTopic:
    if topics.get(tag.slug) is not None:
        raise ValueError(f"Topic {tag.slug}: the slug of a BPK subject or another topic")
    if not tag.laws or not tag.subjects:
        raise ValueError(f"Topic {tag.slug}: an everyday topic names its laws and its subjects")
    return EverydayTopic(
        tag.slug, tag.name, tag.aliases,
        tuple(_known(tag.slug, law_id, regulations.get(law_id)) for law_id in tag.laws),
        tuple(_known(tag.slug, slug, topics.get(slug)) for slug in tag.subjects))


def _known[Named](topic: str, name: str, found: Named | None) -> Named:
    if found is None:
        raise ValueError(f"Topic {topic}: no {name}")
    return found


def lapsed_law_warnings(topics: list[EverydayTopic]) -> list[str]:
    """One GitHub Actions warning for each chosen law that is no longer in force: nothing takes a
    law off a list or adds the one that replaced it, so a person must."""
    return [f"::warning::data/topik/{topic.slug}.yaml lists {law.id}, no longer in force"
            for topic in topics for law in topic.laws
            if search_status(law.status) == "tidak_berlaku"]
