"""Which Lampiran pages hold a picture worth keeping, cut into R2 (decision 0024)."""

import pymupdf
import pytest

from hukum_rapih.pdf.extract import Page
from hukum_rapih.pictures import cut, kept_pages, lampiran_of

WIDTH, HEIGHT = 600, 900


def _pdf(shares: list[float]) -> pymupdf.Document:
    """A PDF whose n-th page holds one grey picture covering ``shares[n]`` of the page (none at 0)."""
    doc = pymupdf.open()
    grey = pymupdf.Pixmap(pymupdf.csGRAY, pymupdf.IRect(0, 0, 8, 8), False)
    grey.clear_with(128)
    for share in shares:
        page = doc.new_page(width=WIDTH, height=HEIGHT)
        if share:
            side = (share * WIDTH * HEIGHT) ** 0.5
            page.insert_image(pymupdf.Rect(50, 300, 50 + side, 300 + side), pixmap=grey, keep_proportion=False)
    return doc


def _page(*rows: str, ocr: bool = False) -> Page:
    return Page(tuple(rows), ocr=ocr)


@pytest.mark.parametrize(("share", "rows", "ocr", "kept"), [
    (0.30, ("LAMPIRAN", "PETA KABUPATEN"), False, True),      # a map with its legend
    (0.14, ("LAMPIRAN", "PETA KABUPATEN"), False, False),     # under PICTURE
    (0.03, ("LAMPIRAN", "PETA KABUPATEN"), False, False),     # the seal in the header: a logo
    (0.95, ("LAMPIRAN", "teks"), False, False),               # a page of text printed as a picture
    (0.30, ("LAMPIRAN", *["kata"] * 150), False, False),      # a page of text beside a picture
    (0.30, ("LAMPIRAN", "PETA"), True, False),                # a scanned page
])
def test_a_lampiran_page_keeps_a_map_but_not_a_logo_a_scan_or_a_page_of_text(share, rows, ocr, kept):
    pages = [_page("Pasal 1"), _page(*rows, ocr=ocr)]

    assert kept_pages(_pdf([0.30, share]), pages) == ([2] if kept else [])


def test_a_picture_is_cut_to_its_area_and_named_by_its_lampiran(tmp_path):
    doc = _pdf([0, 0.30, 0.30])
    pages = [_page("Pasal 1"), _page("LAMPIRAN I", "PETA"), _page("LAMPIRAN II", "PETA")]

    width, height = cut(doc, 3, tmp_path / "p.png")

    assert (tmp_path / "p.png").exists()
    assert abs(width - height) <= 1 and width < WIDTH * 200 / 72     # the picture's square, not the page
    assert [lampiran_of(pages, n) for n in (2, 3)] == ["Lampiran I", "Lampiran II"]
