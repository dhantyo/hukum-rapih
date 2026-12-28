"""Two printed pages on one sheet (rule P31): where the gap lies, and in which order the pages are read."""

import pymupdf
import pytest

from hukum_rapih.pdf.extract import clean_lines, note_pages, read_pages
from hukum_rapih.pdf.spreads import booklet_order, hold_pages

TEXT = ["Dalam Peraturan Daerah ini yang dimaksud", "dengan Daerah adalah Kabupaten Tegal dan", "Bupati adalah Bupati Tegal.",
        "Pemerintah Daerah adalah Bupati beserta", "perangkat daerah otonom yang lain."]


def sheets(path, pairs, size=(936, 612), left_at=80, right_at=520):
    """A PDF of sheets, each with a left and a right page of lines."""
    doc = pymupdf.open()
    for left, right in pairs:
        page = doc.new_page(width=size[0], height=size[1])
        for x, lines in ((left_at, left), (right_at, right)):
            for i, line in enumerate(lines):
                page.insert_text((x, 72 + 18 * i), line, fontsize=11)
    doc.save(path)
    return path


def lines_of(path):
    stats = {}
    return clean_lines(note_pages(read_pages(path, stats, ocr=False), stats), stats)


def test_the_left_page_is_read_before_the_right_one(tmp_path):          # Perda Kab. Tegal 16/2009
    pdf = sheets(tmp_path / "a.pdf", [(["- 1 -", "Pasal 1", *TEXT], ["- 2 -", "Pasal 2", *TEXT]),
                                      (["- 3 -", "Pasal 3", *TEXT], ["- 4 -", "Pasal 4", *TEXT])])
    assert lines_of(pdf) == [line for n in range(1, 5) for line in (f"Pasal {n}", *TEXT)]


def test_two_pages_on_the_upper_half_of_an_upright_sheet(tmp_path):    # Perda Kab. Majalengka 21/2001
    pdf = sheets(tmp_path / "u.pdf", [(["- 1 -", "Pasal 1", *TEXT], ["- 2 -", "Pasal 2", *TEXT])] * 2,
                 size=(612, 839), left_at=40, right_at=330)
    assert lines_of(pdf)[:7] == ["Pasal 1", *TEXT, "Pasal 2"]


def test_the_pages_of_a_folded_booklet_are_put_in_order(tmp_path):      # Perda Kab. Bone 26/2009
    numbered = {n: [f"-{n}-", f"Pasal {n}", *TEXT] for n in range(1, 9)}
    pdf = sheets(tmp_path / "b.pdf", [(numbered[8], numbered[1][1:]), (numbered[2], numbered[7]),
                                      (numbered[6], numbered[3]), (numbered[4], numbered[5])])
    assert [line for line in lines_of(pdf) if line.startswith("Pasal")] == [f"Pasal {n}" for n in range(1, 9)]


def test_a_wide_table_among_upright_pages_is_read_across(tmp_path):
    doc = pymupdf.open(sheets(tmp_path / "table.pdf", [(TEXT, ["Rp 1.000 setiap satu kali parkir kendaraan"] * 5)]))
    for _ in range(3):
        page = doc.new_page()
        for i, line in enumerate(TEXT):
            page.insert_text((72, 72 + 18 * i), line, fontsize=11)
    doc.save(tmp_path / "law.pdf")
    assert lines_of(tmp_path / "law.pdf")[0] == f"{TEXT[0]} Rp 1.000 setiap satu kali parkir kendaraan"


PROSE = ["Dalam Peraturan Daerah ini yang dimaksud", "dengan Daerah adalah Kabupaten Tegal dan sekitarnya", "Pasal 1"]


@pytest.mark.parametrize(("halves", "sheets", "with_text", "held"), [
    ((PROSE, PROSE), 6, 6, True),
    ((PROSE, PROSE), 2, 6, False),                                        # a few wide pages in an upright law
    ((["Program Kegiatan", "Sub Kegiatan"], ["Pagu", "Lokasi Sumber Dana"]), 6, 6, False),    # Perda Kab. Tegal 7/2025
    ((PROSE, ["8.000.000,00", "297.000.000,00", "1.500.000,00"]), 6, 6, False),      # Perda Kab. Barito Selatan 12/2017
    ((PROSE, [*PROSE, *["8.000.000,00"] * 7]), 6, 6, False),
])
def test_the_columns_of_a_wide_table_are_no_pages(halves, sheets, with_text, held):
    assert hold_pages([halves] * sheets, with_text) is held


@pytest.mark.parametrize(("numbers", "order"), [
    ([(16, None), (2, 15), (14, 3)], [(0, 1), (1, 0), (2, 1), (2, 0), (1, 1), (0, 0)]),
    ([(1, 2), (3, 4), (5, 6)], None),
    ([(None, None), (None, 2)], None),
])
def test_only_numbers_that_add_up_make_a_booklet(numbers, order):
    assert booklet_order(numbers) == order


@pytest.mark.parametrize("turn", [90, 270])
def test_a_page_the_pdf_turns_is_read_as_a_reader_sees_it(tmp_path, turn):
    """2026-12-28: Perda Kab. Magelang 6/2008 and Perda Kab. Buton 32/2011 are typed on sheets the PDF turns
    (``/Rotate 90``); their words were read across the print and gave no pasal."""
    doc = pymupdf.open()
    page = doc.new_page(width=612, height=936)
    page.set_rotation(turn)
    for x, number in ((80, 1), (520, 2)):
        for i, line in enumerate([f"Pasal {number}", *TEXT]):
            page.insert_text(pymupdf.Point(x, 72 + 18 * i) * page.derotation_matrix, line, fontsize=11, rotate=turn)
    doc.save(tmp_path / "turned.pdf")
    assert lines_of(tmp_path / "turned.pdf") == ["Pasal 1", *TEXT, "Pasal 2", *TEXT]
