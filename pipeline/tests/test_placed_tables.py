"""Tables filled with the page's own words (decision 0107, pdf/placed_tables.py): those with no ruling
between their columns, or refused by ``scan_tables`` (2027-01-02: 14 of the 28 numbered tables of UU
3/2021 and UU 18/2023 were shown as lines)."""

import pytest

cv2 = pytest.importorskip("cv2", reason="OpenCV comes with the ocr extra")
import numpy as np

from hukum_rapih.pdf.placed_tables import (
    _cells_apart,
    _checked,
    _columns,
    _cut_as_read,
    _rows_apart,
    place_tables,
)
from hukum_rapih.pdf.scan_tables import Cell, Slot
from hukum_rapih.pdf.tables import PageTable

LEFTS, TOP, PITCH, TALL = (400, 1200, 1600), 600, 60, 28
AREA = (380, 580, 1900, 980)
ROWS = [("Uraian", "Tahun 2020", "Tahun 2019"), ("Penerimaan Perpajakan", "1.285,14", "1.546,14"),
        ("Pajak Dalam Negeri", "1.248,42", "1.505,09"), ("Penerimaan SDA", "97,23", "154,90"),
        ("Pendapatan BLU", "69,31", "48,87"), ("Jumlah", "1.647,78", "1.960,63")]


def _page(rows=ROWS, black_heading=False):
    """A picture printing ``rows`` without rulings, and its pieces of print."""
    gray = np.full((3300, 2550), 255, np.uint8)
    pieces = []
    for at, row in enumerate(rows):
        top, ink = TOP + at * PITCH, 0
        if black_heading and at == 0:
            gray[top - 20:top + TALL + 16, AREA[0]:AREA[2]], ink = 0, 255
        for left, text in zip(LEFTS, row, strict=True):
            cv2.putText(gray, text, (left, top + TALL), cv2.FONT_HERSHEY_SIMPLEX, 1.1, ink, 3, cv2.LINE_AA)
        widths = [cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 1.1, 3)[0][0] for text in row]
        pieces.append([(left, top, left + width, top + TALL, text) for left, width, text in zip(LEFTS, widths, row, strict=True)])
    return gray, pieces


def _nothing(picture):
    return []


@pytest.mark.parametrize("black_heading", [False, True], ids=["plain", "white on black"])
def test_columns_with_no_ruling_between_them_are_told_apart(black_heading):
    gray, pieces = _page(black_heading=black_heading)

    [table] = place_tables(gray, [[], *pieces], [AREA], 87, [], _nothing)

    assert table.rows == [list(row) for row in ROWS]
    assert (table.page, table.first, table.last) == (87, 1, 6)


def test_a_line_read_over_two_columns_is_cut_between_them():
    gray, pieces = _page()
    label, first, second = pieces[2]
    pieces[2] = [label, (first[0], first[1], second[2], first[3], "1.248,42 1.505,09")]

    [table] = place_tables(gray, pieces, [AREA], 1, [], _nothing)

    assert table.rows[2] == ["Pajak Dalam Negeri", "1.248,42", "1.505,09"]


def test_a_row_not_found_on_the_page_leaves_the_table_as_lines():
    gray, pieces = _page()

    assert place_tables(gray, [*pieces[:3], None, *pieces[3:]], [AREA], 1, [], _nothing) == []


def test_a_row_with_only_a_margin_note_does_not_end_the_table():
    gray, pieces = _page()

    [table] = place_tables(gray, [*pieces[:3], [], *pieces[3:]], [AREA], 1, [], _nothing)

    assert (table.first, table.last, len(table.rows)) == (0, 6, 6)


def test_a_table_that_is_kept_is_not_placed_again():
    gray, pieces = _page()
    kept = PageTable(page=1, first=1, last=4, header=0, rows=[["a", "b"]])

    assert place_tables(gray, pieces, [AREA], 1, [kept], _nothing) == []


@pytest.mark.parametrize(("text", "readings", "parts"), [
    ("74 LK PLN 13", ["74 LK PLN", "13"], ["74 LK PLN", "13"]),
    ("1.248,42 1.505,09", ["1.248,42", "1.5O5,O9"], ["1.248,42", "1.505,09"]),
    ("Jumlah 12", ["Lembaga", "Kantor"], []),
    ("Jumlah", ["Jumlah", "12"], []),
], ids=["words", "a misread part keeps the line's digits", "unlike both", "fewer words than cells"])
def test_a_line_is_cut_where_its_cells_read_alike(text, readings, parts):
    assert _cut_as_read(text, readings) == parts


def _cell(col, *lines):
    return Cell((col * 500, 0, col * 500 + 400, 200), Slot(0, col, 1, 1), [((0, y, 9, y + 20), text) for y, text in lines])


def test_rows_with_no_ruling_between_them_part_at_their_numbers():
    label = _cell(0, (0, "Pajak"), (50, "Belanja Pembayaran"), (72, "Bunga Utang"))

    rows = _rows_apart([label, _cell(1, (0, "36,72"), (60, "314,09"))])

    assert [(c.slot.row, c.slot.col, c.text) for c in rows] == [
        (0, 0, "Pajak"), (1, 0, "Belanja Pembayaran Bunga Utang"), (0, 1, "36,72"), (1, 1, "314,09")]


def test_the_years_of_a_heading_are_no_rows():
    heading = [_cell(0, (0, "URAIAN")), _cell(1, (0, "2022"), (40, "2021"))]

    assert [c.slot.row for c in _rows_apart(heading)] == [0, 0]


# ---- columns and rows with no rulings to go by ------------------------------------------------

BLANK = np.zeros((400, 2000), np.uint8)


def _line(at, *pieces):
    return [(left, at * PITCH, right, at * PITCH + TALL, text) for left, right, text in pieces]


def test_columns_are_where_amounts_stand_under_each_other():
    """A name whose box the OCR draws past its print does not move the border (UU 3/2021 page 161)."""
    lines = [_line(0, (400, 620, "Pelayanan Umum"), (1210, 1400, "485.001"), (1600, 1790, "537.819")),
             _line(1, (400, 1225, "Perbedaan Pencatatan Antara SiAP dan SAI"), (1680, 1790, "(6.371)")),
             _line(2, (400, 500, "Total"), (1200, 1400, "1.975.240"), (1590, 1790, "1.832.950"))]

    columns = _columns((390, 0, 1800, 200), lines, [0, 1, 2], BLANK)

    assert [left for left, _ in columns[1:]] == [1194, 1406]


def test_words_that_start_under_each_other_after_a_name_are_a_column():
    """The note numbers of a balance sheet (UU 3/2021 page 35: "F.2.1.1")."""
    lines = [_line(k, (400, 700, "Pendapatan"), (1000, 1100, f"F.2.1.{k}"), (1500, 1700, "594.033")) for k in range(4)]

    assert [left for left, _ in _columns((390, 0, 1710, 300), lines, [0, 1, 2, 3], BLANK)[1:]] == [994, 1494]


def _filled(row, col, *lines, rowspan=1, colspan=1):
    """A cell of a grid of rows 60 pixels high and columns 500 wide; ``lines``: (left, top, text)."""
    return Cell((500 * col, 60 * row, 500 * (col + colspan) - 20, 60 * (row + rowspan) - 4), Slot(row, col, rowspan, colspan),
                [((left, top, left + 10 * len(text), top + 30), text) for left, top, text in lines])


def test_a_cell_over_two_rows_for_a_gap_in_its_ruling_is_cut_where_its_names_stand():
    """2027-01-02: UU 3/2021 page 209 showed the police beside the ministry's amount."""
    names = _filled(0, 0, (10, 10, "Kementerian Riset"), (10, 70, "Kepolisian Negara"), rowspan=2)
    amounts = [_filled(0, 1, (510, 10, "5.949.905")), _filled(1, 1, (510, 70, "205.714")),
               _filled(2, 0, (10, 130, "Jumlah")), _filled(2, 1, (510, 130, "6.155.619"))]

    cells = _cells_apart([names, *amounts])

    assert [(c.slot.row, c.text) for c in cells if c.slot.col == 0] == [
        (0, "Kementerian Riset"), (1, "Kepolisian Negara"), (2, "Jumlah")]


def _pieces(cells):
    """What the cells print, as the stored rows they stand for."""
    rows = {}
    for cell in cells:
        for box, text in cell.lines:
            rows.setdefault(box[1], []).append((*box, text))
    return [rows[top] for top in sorted(rows)]


NAMED = [_filled(0, 0, (10, 10, "Pajak")), _filled(0, 1, (510, 10, "36.720"))]


@pytest.mark.parametrize(("row", "kept"), [
    ([_filled(1, 0, (10, 70, "Hibah")), _filled(1, 1, (510, 70, "18.830"))], True),
    ([_filled(1, 0, (10, 70, "Hibah")), _filled(1, 1, (510, 70, "18.830"), (510, 90, "97.230"))], False),
    ([_filled(1, 0, (10, 10, "Hibah")), _filled(1, 1, (510, 70, "18.830"))], False),
    ([_filled(1, 0, (10, 70, "Hibah 18.830")), _filled(1, 1, (510, 70, "97.230"))], False),
    ([_filled(1, 0), _filled(1, 1, (510, 70, "5"))], False),
], ids=["a row each", "two printed rows in one", "a name beside another row's amount", "an amount among the names",
        "the last digit of a torn amount"])
def test_a_table_is_kept_only_with_each_word_in_its_row_and_column(row, kept):
    cells = [*NAMED, *row]

    assert bool(_checked(cells, _pieces(cells), 1, 0)) is kept


def test_amounts_level_with_the_two_lines_of_one_name_are_one_row():
    """2027-01-02: UU 18/2023 page 143 had "Transito" with one of its two amounts as a row of its own."""
    rows = [("Honorarium", "1.490.800", "1.443.134"), ("Lembur", "902.549", "792.975"), ("Pensiun", "133.926", "128.337")]
    gray, pieces = _page([*rows, ("Tunjangan Pegawai", "", "77.910"), ("Uang Makan", "10.833", "10.780")])
    for k, row in enumerate(pieces[4:], start=4):               # the last row stands half a line lower
        pieces[k] = [(left, top + 36, right, bottom + 36, text) for left, top, right, bottom, text in row]
    top = TOP + 3 * PITCH + 34
    pieces.insert(4, [(LEFTS[0], top, LEFTS[0] + 150, top + TALL, "Transito"), (LEFTS[1], top, LEFTS[1] + 140, top + TALL, "84.032")])

    [table] = place_tables(np.full_like(gray, 255), [[p for p in row if p[4]] for row in pieces], [AREA], 1, [], _nothing)

    assert table.rows[3:] == [["Tunjangan Pegawai Transito", "84.032", "77.910"], ["Uang Makan", "10.833", "10.780"]]


def test_a_column_starts_at_its_ruling_so_a_centred_heading_stands_over_it():
    """2027-01-02: UU 18/2023 page 861 had "BRUTO" over the names, as few amounts stood under it."""
    lines = [_line(k, (400, 700, "Badan"), (1400, 1500, "578.019")) for k in range(3)]
    mask = BLANK.copy()
    mask[:, 1000:1004] = 255

    assert [left for left, _ in _columns((390, 0, 1510, 200), lines, [0, 1, 2], mask)[1:]] == [1000]


def test_a_minus_at_the_left_of_its_cell_is_no_column():
    """UU 18/2023 page 827: "-     4.962.971.604" under one heading."""
    lines = [_line(0, (400, 500, "URAIAN"), (1180, 1300, "BRUTO"), (1500, 1700, "PENYUSUTAN")),
             *(_line(k, (400, 700, "Kementerian"), (1150, 1350, "13.646"), (1400, 1410, "-"), (1600, 1750, "4.962")) for k in (1, 2, 3))]

    assert len(_columns((390, 0, 1760, 300), lines, [1, 2, 3], BLANK)) == 3


def test_words_of_several_columns_in_one_cell_leave_the_table_as_lines():
    """UU 18/2023 page 1016: dates, series and currency stood in one cell beside the amounts."""
    rows = [_line(k, (400, 520, "28-Jul-22"), (600, 720, "15-Mar-34"), (1400, 1600, "792.000")) for k in range(2)]

    assert place_tables(np.full((3300, 2550), 255, np.uint8), rows, [(380, -10, 1700, 100)], 1, [], _nothing) == []


def test_a_minus_read_with_the_amount_before_it_goes_to_its_own_cell():
    """UU 18/2023 page 827: "13.646.277.700 -" was one piece of print over two cells."""
    gray, pieces = _page([(a, b, c) for a, b, c in ROWS])
    for k, (label, first, second) in enumerate(pieces[1:], start=1):
        pieces[k] = [label, (first[0], first[1], LEFTS[2] - 20, first[3], first[4] + " -"), second]

    [table] = place_tables(np.full_like(gray, 255), pieces, [AREA], 1, [], _nothing)

    assert [row[1:] for row in table.rows[1:]] == [[row[1], f"- {row[2]}"] for row in ROWS[1:]]


@pytest.mark.parametrize(("heading", "kept"), [
    (["URAIAN", "BRUTO", "NETO"], True), (["URAIAN BRUTO", "NETO", ""], False)], ids=["its own", "over its neighbour"])
def test_amounts_stand_under_a_heading_of_their_own(heading, kept):
    """2027-01-02: UU 18/2023 page 827 had "NETO" over the depreciation."""
    cells = [_filled(0, c, (500 * c + 10, 10, text)) if text else _filled(0, c) for c, text in enumerate(heading)]
    for row in (1, 2, 3):
        cells += [_filled(row, 0, (10, 60 * row + 10, "Badan")), *(_filled(row, c, (500 * c + 10, 60 * row + 10, "13.646")) for c in (1, 2))]

    assert bool(_checked(cells, _pieces(cells), 1, 0)) is kept


def test_words_after_a_column_of_amounts_are_a_column():
    """UU 18/2023 page 675: "34.705" and its unit "Orang" stood in one cell."""
    lines = [_line(k, (400, 700, "Pendampingan Desa"), (1000, 1200, "34.705"), (1300, 1390, "Orang")) for k in range(3)]

    assert [left for left, _ in _columns((390, 0, 1400, 200), lines, [0, 1, 2], BLANK)[1:]] == [994, 1294]


def test_a_first_row_in_the_heading_leaves_the_table_as_lines():
    """UU 3/2021 page 128: "TA 2020 (Audited) 33.026.736" in one cell, for a ruling lost in black."""
    cells = [_filled(0, 0, (10, 10, "Uraian PPh Migas")), _filled(0, 1, (510, 10, "TA 2020 (Audited)"), (510, 30, "33.026.736")),
             _filled(0, 2, (1010, 10, "TA 2019 (Audited)"), (1010, 30, "59.150.314"))]
    for row in range(1, 12):
        cells += [_filled(row, 0, (10, 60 * row + 10, "Badan")), *(_filled(row, c, (500 * c + 10, 60 * row + 10, "13.646")) for c in (1, 2))]

    assert _checked(cells, _pieces(cells), 1, 0) is None


def test_a_table_of_words_with_few_amounts_stays_lines():
    """UU 18/2023 page 1358: each printed line of its long cells became a row."""
    rows = [_line(k, (400, 700, "Presentase kabupaten")) for k in range(1, 10)]

    assert place_tables(np.full((3300, 2550), 255, np.uint8), [_line(0, (400, 700, "Meningkatnya"), (1400, 1600, "100,00")), *rows,
                                                                _line(10, (400, 700, "Jumlah"), (1400, 1600, "109,00"))],
                        [(380, -10, 1700, 700)], 1, [], _nothing) == []


def test_the_heading_over_a_table_that_is_kept_is_no_table():
    """2027-01-02: UU 18/2023 page 1358 had its table twice, the second from its two heading lines."""
    gray, pieces = _page()
    for y in range(TOP - 15, TOP + 7 * PITCH, PITCH):
        gray[y:y + 3, 385:1880] = 0
    for x in (385, 1150, 1550, 1877):
        gray[TOP - 15:TOP - 15 + 6 * PITCH, x:x + 3] = 0
    kept = PageTable(page=1, first=2, last=5, header=0, rows=[["a", "b"]])

    assert place_tables(gray, pieces, [AREA], 1, [kept], _nothing) == []


def test_a_lone_narrow_digit_stays_in_its_cell():
    """2027-01-02: UU 18/2023 page 675 lost the "1" of "1 Unit", printed 11 pixels wide."""
    gray, pieces = _page()
    left, top, _, bottom, _ = pieces[3][1]
    pieces[3][1] = (left, top, left + 11, bottom, "1")

    [table] = place_tables(np.full_like(gray, 255), pieces, [AREA], 1, [], _nothing)

    assert table.rows[3] == ["Penerimaan SDA", "1", "154,90"]


def test_words_beside_a_table_that_are_no_margin_note_are_not_lost():
    """2027-01-02: "sebesar Rp7,68 triliun" stood beside a table of UU 18/2023 and fell out of the text."""
    gray, pieces = _page()
    pieces[1].append((100, pieces[1][0][1], 300, pieces[1][0][3], "Rp7,68 triliun"))

    assert place_tables(gray, pieces, [AREA], 1, [], _nothing) == []
