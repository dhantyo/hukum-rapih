"""Pictures in a Lampiran kept as images (decision 0024, plan step 6): which pages of a stored
file hold one worth keeping, the picture cut from its page, and the list of a file's pictures in
``data/sources/pictures/<kind>/<year>/<file>.yaml``. The images themselves are in R2 under
``pictures/``, never in git.

Measured on 2026-12-14 (``scripts/lampiran_pictures.py``): a kept picture is a map or an emblem
on a page with a text layer; a scanned page and a table drawn in lines are not kept. A page whose
text is printed as a picture looks like a kept one: its file goes in
``ocr_rules/broken-text-layers.yaml``, so that its pages are read with OCR and no longer kept
(2026-12-14: UU 13/2022's Lampiran II).
"""

from __future__ import annotations

from pathlib import Path

import pymupdf
import yaml
from pydantic import BaseModel

from .akn.bluebell import attachment_name
from .pdf.extract import Page
from .pdf.structure import LOOSE_LAMPIRAN_RE
from .yamlio import load_yaml

LOGO = 0.05            # smaller: the seal in the page header (UU 12/2013: 3%) or a broken-image mark
PICTURE = 0.15         # a page whose images cover this share of it holds a picture ...
WHOLE_PAGE = 0.9       # ... but not one covering the page, a page of text printed as a picture
LEGEND_WORDS = 150     # more words read on the page than a map's legend: a page of text
HEAD_ROWS = 12         # a Lampiran heading is in the first rows of its page
DPI = 200


class Picture(BaseModel):
    """One kept picture: the page it was cut from (from 1), the Lampiran it is in, its image in
    R2 (``pictures/<image>``) and its size in pixels."""

    page: int
    lampiran: str
    image: str
    width: int
    height: int


class Pictures(BaseModel):
    """The kept pictures of one stored file, and the sha256 of the PDF they were cut from."""

    id: str
    sha256: str
    pictures: list[Picture]


def lampiran_start(pages: list[Page]) -> int | None:
    """The first page (from 1) with a Lampiran heading in its first rows."""
    return next((n for n, page in enumerate(pages, 1) if _heading(page)), None)


def _heading(page: Page) -> str | None:
    return next((row.strip() for row in page.rows[:HEAD_ROWS] if LOOSE_LAMPIRAN_RE.match(row.strip())), None)


def lampiran_of(pages: list[Page], page: int) -> str:
    """The name of the Lampiran page ``page`` (from 1) is in: the last heading at or before it."""
    heading = next(h for n in range(page, 0, -1) if (h := _heading(pages[n - 1])))
    return attachment_name(heading)


def _images(page: pymupdf.Page) -> list[pymupdf.Rect]:
    area = page.rect.width * page.rect.height
    rects = [r for img in page.get_images(full=True) for r in page.get_image_rects(img[0])]
    return [r for r in rects if r.width * r.height >= LOGO * area]


def picture_share(page: pymupdf.Page) -> float:
    """The share of ``page`` its images cover, logos and broken-image marks left out."""
    return sum(r.width * r.height for r in _images(page)) / (page.rect.width * page.rect.height)


def kept_pages(doc: pymupdf.Document, pages: list[Page]) -> list[int]:
    """The pages (from 1) of a stored file whose picture is kept: in a Lampiran, with a text layer,
    a picture covering a share of the page between ``PICTURE`` and ``WHOLE_PAGE``, and no more
    words than a legend."""
    start = lampiran_start(pages)
    if start is None:
        return []
    return [n for n in range(start, min(len(doc), len(pages)) + 1)
            if not pages[n - 1].ocr and sum(len(r.split()) for r in pages[n - 1].rows) < LEGEND_WORDS
            and PICTURE <= picture_share(doc[n - 1]) < WHOLE_PAGE]


def cut(doc: pymupdf.Document, page: int, to: Path) -> tuple[int, int]:
    """The pictures of ``page`` (from 1), clipped to the area their images cover, as a PNG at
    ``DPI`` into ``to``; returns its width and height."""
    rects = _images(doc[page - 1])
    clip = pymupdf.Rect(rects[0])
    for rect in rects[1:]:
        clip |= rect
    pixmap = doc[page - 1].get_pixmap(dpi=DPI, clip=clip)
    pixmap.save(to)
    return pixmap.width, pixmap.height


def manifest_path(root: Path, kind: str, year: str, file_id: str) -> Path:
    return root / kind / year / f"{file_id}.yaml"


def write_manifest(root: Path, kind: str, year: str, pictures: Pictures) -> None:
    path = manifest_path(root, kind, year, pictures.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(pictures.model_dump(), sort_keys=False, allow_unicode=True))


def read_manifests(root: Path, kind: str, year: str, law_id: str) -> list[Pictures]:
    """The pictures of every stored file of a law (``uu_1_2017`` and ``uu_1_2017_2``)."""
    folder = root / kind / year
    files = [p for p in sorted(folder.glob(f"{law_id}*.yaml"))
             if p.stem == law_id or p.stem.removeprefix(f"{law_id}_").isdigit()]
    return [Pictures.model_validate(load_yaml(p.read_text())) for p in files]
