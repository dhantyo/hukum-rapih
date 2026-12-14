"""Which Lampiran pages of the UU and Perppu hold a picture (decision 0024, plan step 6): reads
each stored file of a law that has a Lampiran, or names one its text lacks, and lists its
Lampiran pages that hold a picture, with a small rendering of each for a look. Read-only.

    uv run python scripts/lampiran_pictures.py OUT_DIR

writes OUT_DIR/pictures.tsv (law, file, page, scan, picture share, drawings, words) and
OUT_DIR/thumbs/<file>-<page>.png, and prints a summary.
"""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path

import pymupdf

from hukum_rapih.corpus.lampiran import named_lampiran
from hukum_rapih.pdf.structure import LOOSE_LAMPIRAN_RE
from hukum_rapih.text_queue import fetch
from hukum_rapih.textstore import stored_pages

DATA = Path(__file__).resolve().parents[2] / "data"
KINDS = ("uu", "perppu")
LOGO = 0.02            # an image smaller than this share of the page is a logo or a broken-image mark
PICTURE = 0.15         # a page whose images cover this share of it holds a picture
DRAWINGS = 300         # a page drawn with at least this many vector paths may hold a map
SCAN_WORDS = 40        # a scanned page with fewer words read is mostly picture
HEAD_ROWS = 12         # a Lampiran heading is in the first rows of its page


def laws_with_lampiran() -> list[str]:
    found = []
    for kind in KINDS:
        for text in sorted((DATA / "peraturan" / kind).glob("*/*/*.txt")):
            bluebell = text.read_text(encoding="utf-8")
            if re.search(r"^ATTACHMENT Lampiran", bluebell, re.MULTILINE) or named_lampiran(bluebell):
                found.append(text.parent.name)
    return sorted(set(found))


def files_of(law: str) -> list[Path]:
    kind, _, year = law.split("_")[:3]
    folder = DATA / "sources" / "text" / kind / year
    return sorted(p for p in folder.glob(f"{law}*.yaml") if re.fullmatch(rf"{law}(_\d+)?", p.stem))


def lampiran_start(rows_by_page: list[tuple[str, ...]]) -> int | None:
    """The first page (from 1) with a Lampiran heading in its first rows."""
    return next((n for n, rows in enumerate(rows_by_page, 1)
                 if any(LOOSE_LAMPIRAN_RE.match(r.strip()) for r in rows[:HEAD_ROWS])), None)


def picture_share(page: pymupdf.Page) -> float:
    area = page.rect.width * page.rect.height
    rects = [r for img in page.get_images(full=True) for r in page.get_image_rects(img[0])]
    return sum(r.width * r.height for r in rects if r.width * r.height >= LOGO * area) / area


def profile(law: str, meta: Path, out: Path, rows: list[str]) -> None:
    stored, pages = stored_pages(meta)
    start = lampiran_start([p.rows for p in pages])
    if start is None:
        return
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "file.pdf"
        try:
            fetch(stored, pdf, DATA)
        except ValueError as e:
            print(f"{meta.stem}: {e}", file=sys.stderr)
            return
        with pymupdf.open(pdf) as doc:
            for n in range(start, min(len(doc), len(pages)) + 1):
                page, words = doc[n - 1], sum(len(r.split()) for r in pages[n - 1].rows)
                scan, share, drawings = pages[n - 1].ocr, picture_share(doc[n - 1]), len(page.get_drawings())
                if (scan and words < SCAN_WORDS) or (not scan and (share >= PICTURE or drawings >= DRAWINGS)):
                    rows.append(f"{law}\t{meta.stem}\t{n}\t{int(scan)}\t{share:.2f}\t{drawings}\t{words}")
                    page.get_pixmap(dpi=30, colorspace=pymupdf.csGRAY).save(out / "thumbs" / f"{meta.stem}-{n}.png")


def main(out: Path) -> None:
    (out / "thumbs").mkdir(parents=True, exist_ok=True)
    laws = laws_with_lampiran()
    rows: list[str] = []
    for law in laws:
        for meta in files_of(law):
            profile(law, meta, out, rows)
    (out / "pictures.tsv").write_text("law\tfile\tpage\tscan\tshare\tdrawings\twords\n" + "\n".join(rows) + "\n")
    with_pictures = {r.split("\t")[0] for r in rows}
    scanned = sum(r.split("\t")[3] == "1" for r in rows)
    print(f"{len(laws)} laws with a Lampiran; {len(with_pictures)} have picture pages: "
          f"{len(rows)} pages, {scanned} of them scanned")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
