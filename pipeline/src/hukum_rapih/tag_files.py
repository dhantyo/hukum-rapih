"""The tag files in ``data/topik/`` (decision 0064). A file is one of three shapes:

- a law's own tag (``law``): the law, its amendments and the name people use for them ("UU
  ITE"), the named collection of ``corpus/koleksi.py``;
- a topic (no ``law``): a group of laws (``laws``) under a name, below another topic
  (``parent``) or at the top;
- an everyday topic (``everyday``, decision 0106): the few main laws (``laws``) under a name people
  use, and the topics that hold them all (``subjects``), read by ``corpus/everyday.py``.

BPK's ``subjek`` gives the top topics without a file (``corpus/topik.py``).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .yamlio import load_yaml


@dataclass(frozen=True)
class TagFile:
    slug: str
    name: str
    parent: str | None
    aliases: tuple[str, ...]
    law: str | None              # a law's own tag: the law ("uu_11_2008"); None for a topic
    laws: tuple[str, ...]        # a topic: the laws it names, each with its family (none in an everyday one)
    title: str | None            # a law's own tag: the subject under its name
    members: tuple[str, ...]     # a law's own tag: laws to add that no relation links
    everyday: int | None         # an everyday topic: its place among them, from 1
    subjects: tuple[str, ...]    # an everyday topic: the slugs of the topics with every law about it


def read_tag_files(data_dir: Path) -> list[TagFile]:
    """Every file of ``data/topik/``, by file name."""
    folder = data_dir / "topik"
    return [_tag_file(path) for path in sorted(folder.glob("*.yaml"))] if folder.exists() else []


def _tag_file(path: Path) -> TagFile:
    raw = load_yaml(path.read_text(encoding="utf-8"))
    if "law" in raw and "laws" in raw:
        raise ValueError(f"{path.name}: a law's tag names one law (law), a topic its laws (laws)")
    return TagFile(
        slug=raw["slug"], name=raw["name"], parent=raw.get("parent"),
        aliases=tuple(raw.get("aliases") or ()), law=raw.get("law"),
        laws=tuple(raw.get("laws") or ()), title=raw.get("title"),
        members=tuple(raw.get("members") or ()),
        everyday=raw.get("everyday"), subjects=tuple(raw.get("subjects") or ()))
