"""Which BAB, Bagian and Paragraf headings of the amending laws found a place in the merged texts.

    uv run python scripts/merged_headings.py [<law id>...]

Prints each heading that found none (``corpus/merge_headings.py``), and for the laws named the outline of
their newest text: every unit with its first and last pasal. Read-only, about a minute for all laws."""

from __future__ import annotations

import sys
from collections import Counter
from collections.abc import Iterator
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.corpus import merge_headings
from hukum_rapih.corpus.laws import Laws
from hukum_rapih.corpus.merge import merged_doc
from hukum_rapih.corpus.reader_text import Node, read_document

DATA = HERE.parent.parent / "data"
WORD = {"chapter": "BAB", "part": "Bagian", "subpart": "Paragraf"}


def outline(nodes: list[Node], depth: int = 0) -> Iterator[str]:
    for node in nodes:
        if node["tag"] in WORD:
            pasal = [a.get("num") for a in merge_headings.articles([node])]
            span = f"{pasal[0]}..{pasal[-1]}" if pasal else "-"
            yield f"{'  ' * depth}{WORD[node['tag']]} {node.get('num') or ''} {node.get('heading') or ''} [{span}]"
            yield from outline(node["children"], depth + 1)


def main(wanted: list[str]) -> int:
    laws, done = Laws(DATA), Counter()
    apply, placed = merge_headings.apply, []

    def recorded(body: list[Node], heading: dict):
        result = apply(body, heading)
        placed.append((heading, result))
        return result

    merge_headings.apply = recorded
    for koleksi in laws.collections.all:
        base, history = koleksi.base, koleksi.base.history
        if not base.has_text or not history or len(history["points"]) < 2 or wanted and base.id not in wanted:
            continue
        placed.clear()
        source = laws.regulations.text_law(base)
        original = read_document(to_akn_tree((source.folder / source.text_version["text"]).read_text(), source.akn))
        merged = merged_doc(laws, koleksi, history["points"][-1]["id"], original)
        for heading, result in placed:
            done[result[1] if result else "tanpa tempat"] += 1
            if result is None:
                print(f"{base.id}: {heading['level']} {heading['num']} {heading['change']} {heading['title']!r} "
                      f"over Pasal {heading['first']}")
        if wanted and merged:
            print("\n".join(outline(merged.document.body)))
    print(", ".join(f"{kind} {n}" for kind, n in done.most_common()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
