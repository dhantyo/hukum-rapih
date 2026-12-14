"""Cut the kept pictures of every UU and Perppu Lampiran (decision 0024, ``hukum_rapih.pictures``):
reads each stored file of a law that has a Lampiran, or names one its text lacks, fetches its
PDF, and writes each kept picture as a PNG and each file's list of them.

    uv run python scripts/lampiran_pictures.py IMAGES_DIR

writes IMAGES_DIR/<kind>/<year>/<file>-<page>.png (``lampiran-pictures.yml`` makes them WebP and
copies them to R2 under ``pictures/``) and data/sources/pictures/<kind>/<year>/<file>.yaml.
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

import pymupdf

from hukum_rapih.corpus.lampiran import named_lampiran
from hukum_rapih.pictures import (
    Picture,
    Pictures,
    cut,
    kept_pages,
    lampiran_of,
    lampiran_start,
    write_manifest,
)
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages

DATA = Path(__file__).resolve().parents[2] / "data"
KINDS = ("uu", "perppu")


def laws_with_lampiran() -> list[Path]:
    """The folder of every UU and Perppu whose text has a Lampiran or names one."""
    found = []
    for kind in KINDS:
        for text in sorted((DATA / "peraturan" / kind).glob("*/*/*.txt")):
            bluebell = text.read_text(encoding="utf-8")
            if re.search(r"^ATTACHMENT Lampiran", bluebell, re.MULTILINE) or named_lampiran(bluebell):
                found.append(text.parent)
    return sorted(set(found))


def files_of(law: str) -> list[Path]:
    kind, _, year = law.split("_")[:3]
    folder = DATA / "sources" / "text" / kind / year
    return sorted(p for p in folder.glob(f"{law}*.yaml") if re.fullmatch(rf"{law}(_\d+)?", p.stem))


def cut_file(meta: Path, images: Path) -> int:
    """Cut the kept pictures of one stored file; returns how many."""
    stored, pages = stored_pages(meta)
    if lampiran_start(pages) is None:
        return 0
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "file.pdf"
        try:
            fetch(stored, pdf, DATA)
        except ValueError as e:
            print(f"{meta.stem}: {e}", file=sys.stderr)
            return 0
        with pymupdf.open(pdf) as doc:
            kept = []
            for n in kept_pages(doc, pages):
                image = f"{stored.jenis}/{stored.tahun}/{meta.stem}-{n}"
                (images / image).parent.mkdir(parents=True, exist_ok=True)
                width, height = cut(doc, n, images / f"{image}.png")
                kept.append(Picture(page=n, lampiran=lampiran_of(pages, n), image=f"{image}.webp",
                                    width=width, height=height))
    if kept:
        write_manifest(DATA / "sources" / "pictures", stored.jenis, stored.tahun,
                       Pictures(id=meta.stem, sha256=stored.sha256, pictures=kept))
    return len(kept)


def main(images: Path) -> None:
    counts = {law.name: sum(cut_file(meta, images) for meta in files_of(law.name)) for law in laws_with_lampiran()}
    kept = {law: n for law, n in counts.items() if n}
    print(f"{len(counts)} laws with a Lampiran; {len(kept)} with kept pictures, {sum(kept.values())} in all")
    for law, n in kept.items():
        print(f"  {law}: {n}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
