"""Lampiran paragraphs (rule S56, pdf/paragraphs.py): the printed lines of a page that are one
paragraph, and the notes in its margin (2027-01-02: UU 18/2023 and UU 3/2021 were shown a printed line
at a time, a margin note's words inside the sentence beside it)."""

import pytest

from hukum_rapih.pdf.extract import Page
from hukum_rapih.pdf.paragraphs import (
    PageParagraphs,
    PagePrint,
    Paragraphs,
    Region,
    lines_apart,
    margin_marked,
    notes_cut,
    on_stored_rows,
    paragraphs_of,
    stored_paragraphs,
    with_paragraphs,
    write_paragraphs,
)
from hukum_rapih.pdf.tables import PageTable

LEFT, RIGHT, LINE = 150, 550, 15
TEXT = Region(LEFT, 0, RIGHT, 300, "text")


def _line(at, text, x0=LEFT, x1=RIGHT):
    return (x0, at * LINE, x1, at * LINE + 10, text)


def _print(*lines, number=1, marked=(TEXT,), furniture=()):
    """A page printing ``lines``: each a text over the whole column, or (text, its right edge)."""
    rows = [[_line(at, *([row] if isinstance(row, str) else [row[0], LEFT, row[1]]))] for at, row in enumerate(lines)]
    return PagePrint(number, rows, frozenset(furniture), marked)


def _rows(*pages):
    return [p.paragraphs for p in paragraphs_of(pages)]


@pytest.mark.parametrize(("lines", "paragraphs"), [
    (["Aset per 31 Desember 2022 dan 31", ("Desember 2021 sebesar Rp5.", 300)], [[0, 1]]),
    ([("Utang Jangka Pendek", 260), "Utang per 31 Desember 2022 sebesar", ("Rp5.", 200)], [[1, 2]]),
    (["a. ekuitas bersih Otorita Asahan; dan", "b. ekuitas bersih Yayasan Gedung"], []),
    (["sebagaimana dimaksud dalam Pasal 5 ayat", "(2) huruf a."], [[0, 1]]),
], ids=["cut by the paper", "a short line ends", "the next item", "a reference is no item"])
def test_lines_the_paper_ended_are_one_paragraph(lines, paragraphs):
    assert _rows(_print(*lines)) == ([paragraphs] if paragraphs else [])


@pytest.mark.parametrize(("first", "second", "paragraphs"), [
    (("LAMPIRAN", 310, 390), ("KOORDINASI BIDANG PMK", 250, 450), []),
    (("UNDANG-UNDANG REPUBLIK INDONESIA", 250, 450), ("NOMOR 3 TAHUN 2021", 252, 448), []),
    (("Daftar Badan Layanan Umum", 265, 435), ("Per 31 Desember 2020 dan 2019", 250, 450), []),
    (("menurut Peraturan Presiden ini", 265, 435), ("ditetapkan dengan surat keputusan", 250, 450), [[0, 1]]),
], ids=["centred", "capitals of one width", "centred, not in capitals", "a sentence"])
def test_the_lines_of_a_title_stay_apart(first, second, paragraphs):
    """2027-01-02: UU 18/2023's "LAMPIRAN" / "KOORDINASI BIDANG PMK" became one line, which opened no Lampiran."""
    region = Region(250, 0, 450, 30, "paragraph_title")

    found = _rows(PagePrint(1, [[_line(0, *first)], [_line(1, *second)]], frozenset(), (region,)))

    assert found == ([paragraphs] if paragraphs else [])


def test_a_row_the_page_does_not_print_again_parts_the_ones_around_it():
    lines = [[_line(at, text)] for at, text in enumerate(("sebesar Rp5 dan", "BA BUN 17", "sebesar Rp6 dan", "sebesar Rp7"))]

    rows = on_stored_rows(lines, ["sebesar Rp5 dan", "17", "sebesar Rp6 dan", "sebesar Rp7"])

    assert rows == [lines[0], [], lines[2], lines[3]]
    assert [p.paragraphs for p in paragraphs_of([PagePrint(1, rows, frozenset(), (TEXT,))])] == [[[2, 3]]]


def test_the_rows_of_a_table_are_not_joined():
    table = Region(LEFT, 0, RIGHT, 300, "table")

    assert _rows(_print("Beban Penyisihan Piutang - Bagian 87", "Lancar Piutang Jangka Panjang 12",
                        marked=(table,))) == []


def test_a_paragraph_goes_on_past_the_next_pages_misread_header():
    header = Region(LEFT, 0, RIGHT, 12, "doc_title")
    first = _print("menteri dan kepala daerah yang", "SK No 1 A", furniture=[1])
    second = _print("REPU 18 ESIA", ("mempertemukan keduanya.", 300), number=2,
                    marked=(header, Region(LEFT, 14, RIGHT, 300, "text")))

    kept = paragraphs_of([first, second])
    pages = with_paragraphs([Page(("menteri dan kepala daerah yang", "SK No 1 A")),
                             Page(("REPU 18 ESIA", "mempertemukan keduanya."))], kept, [])

    assert [p.rows for p in pages] == [
        ("menteri dan kepala daerah yang mempertemukan keduanya.", "SK No 1 A"), ("REPU 18 ESIA", "")]


def test_a_sentence_that_ends_with_its_page_does_not_go_on():
    assert _rows(_print("Selisih sebesar Rp1 karena pembulatan."), _print("Rincian disajikan berikut", number=2)) == []


def test_a_margin_note_leaves_the_sentence_beside_it():
    note = Region(70, 0, 130, 60, "aside_text")
    lines = [[_line(0, "Aset Lainnya per 31 Desember 2022 sebesar")],
             [_line(1, "Aset", 75, 95), _line(1, "Rp31.515.242.045.159, mengalami kenaikan")],
             [_line(2, "Lainnya", 75, 110), _line(2, "atau 24,29 persen.", LEFT, 260)]]
    stored = Page(tuple(" ".join(p[4] for p in line) for line in lines))

    kept = paragraphs_of([PagePrint(1, lines, frozenset(), (note, TEXT))])

    assert lines_apart([with_paragraphs([stored], kept, [])[0].lines]) == [[
        "Aset Lainnya",
        "Aset Lainnya per 31 Desember 2022 sebesar Rp31.515.242.045.159, mengalami kenaikan atau 24,29 persen.",
        "", ""]]


def test_a_note_and_sentence_read_as_one_piece_are_cut_where_the_sentence_starts():
    note = Region(70, 0, 130, 60, "aside_text")
    boxes = []

    def read(box):
        boxes.append(box)
        return "Rp892.289.644.366.744 dan Rp693"

    cut = notes_cut([[_line(0, "Jangk pongok Rp892.289.644.366.744 dan Rp693", 75)], [_line(1, "persen")]],
                    (note, TEXT), read)

    assert [[p[4] for p in line] for line in cut] == [["Jangk pongok", "Rp892.289.644.366.744 dan Rp693"], ["persen"]]
    assert [box[0] for box in boxes] == [131]
    assert cut[0][1][0] > note.x1                # clear of the note, so it counts as text


def test_a_heading_in_the_margin_is_a_note_and_an_items_number_is_not():
    beside = Region(93, 10, 145, 40, "paragraph_title")
    number = Region(130, 50, 145, 60, "text")
    heading = Region(LEFT, 310, 260, 320, "paragraph_title")

    assert [r.label for r in margin_marked([beside, number, heading, TEXT])] == [
        "aside_text", "text", "paragraph_title", "text"]


def test_a_margin_note_beside_a_table_stands_over_it():
    table = PageTable(page=1, first=1, last=2, header=1, rows=[["Uraian"], ["Jumlah"]])
    kept = PageParagraphs(page=1, rows=3, notes=[{1: 1}])

    pages = with_paragraphs([Page(("Rincian berikut.", "Aset Uraian", "Jumlah"))], [kept], [table])

    assert lines_apart([pages[0].lines]) == [["Aset", "Rincian berikut.", "Uraian", "Jumlah"]]


def test_a_page_read_anew_with_other_rows_stays_as_it_is():
    page = Page(("satu", "dua", "tiga"))

    assert with_paragraphs([page], [PageParagraphs(page=1, rows=2, paragraphs=[[0, 1]])], []) == [page]


def test_paragraphs_are_kept_for_the_bytes_they_were_read_from(tmp_path):
    pages = [PageParagraphs(page=3, rows=9, paragraphs=[[1, 2, 4]], notes=[{3: 2}], runs_on=True)]

    write_paragraphs(tmp_path, "uu", "2023", Paragraphs(id="uu_18_2023_2", sha256="aaa", pages=pages))

    assert stored_paragraphs(tmp_path, "uu", "2023", "uu_18_2023_2", "aaa") == pages
    assert stored_paragraphs(tmp_path, "uu", "2023", "uu_18_2023_2", "bbb") == []
