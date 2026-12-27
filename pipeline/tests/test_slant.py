"""Lines of a slanted scan (pdf/slant.py): the pieces of one printed line stay one line."""

import pytest
from test_ocr import scanned_pdf

from hukum_rapih.pdf import extract
from hukum_rapih.pdf.slant import slope_of

WIDTH = 595.0
ROWS = [(str(n), f"Kab. {name}", f"{400 + n}.158", f"{n}.940.963") for n, name in
        enumerate(["Dairi", "Nias", "Karo", "Asahan", "Labuhan", "Langkat", "Toba", "Samosir"], start=1)]
PRINTED = [" ".join(row) for row in ROWS]


def _words(slope: float, rows=ROWS) -> list[tuple]:
    """Four columns of print, 13 points from row to row, each piece where a page turned by
    ``slope`` has it."""
    return [(x, 200 + 13 * r + slope * (x + 25), x + 50, 210 + 13 * r + slope * (x + 25), text)
            for r, row in enumerate(rows) for x, text in zip((60, 110, 330, 470), row, strict=True)]


@pytest.mark.parametrize("slope", [0.02, -0.02])
def test_each_amount_of_a_slanted_page_is_on_the_line_of_its_name(tmp_path, monkeypatch, slope):   # 2026-12-26: Perpres 129/2018
    monkeypatch.setenv("HUKUM_RAPIH_OCR", "tesseract")
    monkeypatch.setattr(extract, "ocr_pages", lambda pdf, numbers, engine: {n: _words(slope) for n in numbers})
    assert extract.rows(_words(slope)) != PRINTED                    # the fault: joined by height alone
    [page] = extract.read_pages(scanned_pdf(tmp_path / "slanted.pdf"))
    assert list(page.lines) == PRINTED


@pytest.mark.parametrize("words", [
    _words(0),
    _words(0.003),                                                   # rises less than 2 points
    _words(0.02, ROWS[:1])[:3],                                      # three pieces show too little
    [(60, 200 + 13 * r, 530, 210 + 13 * r, "Pasal ini mengatur") for r in range(30)],    # whole lines, one piece each
], ids=["straight", "hardly slanted", "three pieces", "plain text"])
def test_a_page_that_does_not_show_a_slant_is_taken_as_straight(words):
    assert slope_of(words, WIDTH) == 0
