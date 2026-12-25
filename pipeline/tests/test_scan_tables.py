"""Ruled tables of scanned pages (rule S44, pdf/scan_tables.py): the page is cut along its rulings,
each cell read, and the table kept only when it agrees with the page's stored text."""

from collections import Counter

import pytest

cv2 = pytest.importorskip("cv2", reason="OpenCV comes with the ocr extra")
import numpy as np

from hukum_rapih.pdf import scan_tables
from hukum_rapih.pdf.scan_tables import DPI, read_scan

XS, YS = [200, 500, 1200, 1900], [400, 520, 640, 760, 880]
WIDTH, HEIGHT = 8 * DPI, 11 * DPI
BLUR = 120      # pixels of a shade that an enlarged mark's edge can show by chance; a mark has 240


def _page(texts: dict[tuple[int, int], str], over: tuple = ()) -> tuple[np.ndarray, dict]:
    """A page ruled ``XS`` by ``YS`` and where each cell's print stands; ``over``: the rulings left
    out, as (row, column) of the cell on their left. Print is a dark mark for each character: the
    OCR is given (``_reader``)."""
    gray = np.full((HEIGHT, WIDTH), 255, np.uint8)
    for y in YS:
        gray[y:y + 4, XS[0]:XS[-1] + 4] = 0
    for k, x in enumerate(XS):
        for r in range(len(YS) - 1):
            if (r, k - 1) not in over:
                gray[YS[r]:YS[r + 1] + 4, x:x + 4] = 0
    shades = {}
    for n, ((r, c), text) in enumerate(texts.items()):
        shade = 10 * (n + 1)
        shades[shade] = text
        top, left = YS[r] + 40, XS[c] + 30
        if text != "-":
            for k in range(len(text)):                                     # the marks' shade names the text
                gray[top:top + 30, left + 12 * k:left + 12 * k + 8] = shade
        else:
            gray[top + 12:top + 17, left:left + 18] = 0
    return gray, shades


def _reader(shades: dict[int, str]):
    """Stands for the OCR (a boundary): the text of each run of marks in the picture it is given. A
    run cut by the caller comes out cut, as a number would."""
    def read(picture):
        for shade, text in shades.items():
            ys, xs = np.nonzero(picture == shade)
            if len(xs) > BLUR and text != "-":              # fewer: a blur's edge in an enlarged cell
                scale = (np.ptp(ys) + 1) / 30
                yield (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())), text[:round((np.ptp(xs) + 5 * scale) / 12 / scale)]
    return read


CELLS = {(0, 0): "KODE", (0, 1): "URAIAN", (0, 2): "JUMLAH", (1, 0): "1", (1, 1): "Sekretariat", (1, 2): "2.998.606.225",
         (2, 0): "2", (2, 1): "Pembinaan", (2, 2): "-", (3, 0): "3", (3, 1): "Pengawasan", (3, 2): "692.736.585"}
STORED = ["- 317 -", "KODE URAIAN JUMLAH", "1 Sekretariat 2.998.606.225", "2 Pembinaan", "3 Pengawasan 692.736.585", "SK No 1"]


def test_a_ruled_scan_is_read_cell_by_cell_with_its_dashes():
    gray, shades = _page(CELLS)
    [table] = read_scan(gray, STORED, 317, _reader(shades))
    assert (table.page, table.first, table.last) == (317, 1, 4)
    assert table.rows == [["KODE", "URAIAN", "JUMLAH"], ["1", "Sekretariat", "2.998.606.225"],
                          ["2", "Pembinaan", "-"], ["3", "Pengawasan", "692.736.585"]]


@pytest.mark.parametrize("stored", [
    [row.replace("606.225", "606.226") for row in STORED],          # another digit
    [row.replace(" 692.736.585", " 692.736.585 14") for row in STORED],   # a number the cells lack
    [row.replace("Pengawasan", "Program Pengelolaan Hibah") for row in STORED],
], ids=["other digit", "missing number", "other words"])
def test_a_table_that_disagrees_with_the_stored_text_is_left_as_lines(stored):
    gray, shades = _page(CELLS)
    assert read_scan(gray, stored, 1, _reader(shades)) == []


def test_a_cell_whose_print_cannot_be_read_leaves_the_table_as_lines():
    gray, shades = _page(CELLS)
    assert len(read_scan(gray, STORED, 1, _reader(shades))) == 1
    gray[YS[2] + 20:YS[2] + 100, XS[2] + 100:XS[2] + 170] = 90       # a bar of a timeline, in no reading
    assert read_scan(gray, STORED, 1, _reader(shades)) == []


def test_a_heading_over_two_columns_spans_them():
    cells = {(0, 0): "NO", (0, 1): "PENSIUN POKOK", (1, 0): "KE", (1, 1): "LAMA", (1, 2): "BARU",
             (2, 0): "1", (2, 1): "351.240", (2, 2): "381.120", (3, 0): "2", (3, 1): "360.000", (3, 2): "390.000"}
    gray, shades = _page(cells, over=((0, 1),))
    [table] = read_scan(gray, ["NO PENSIUN POKOK", "KE LAMA BARU", "1 351.240 381.120", "2 360.000 390.000"], 1, _reader(shades))
    assert [s.model_dump() for s in table.spans] == [{"row": 0, "col": 1, "rows": 1, "cols": 2}]
    assert table.rows[1] == ["KE", "LAMA", "BARU"]


def test_a_zero_read_as_the_letter_o_is_a_zero():
    gray, shades = _page({**CELLS, (2, 2): "O"})
    [table] = read_scan(gray, STORED, 1, _reader(shades))
    assert table.rows[2] == ["2", "Pembinaan", "0"]


def test_a_dotted_line_is_a_ruling_between_rows():                                 # 2026-12-25: PP 9/2024
    gray, shades = _page(CELLS)
    gray[YS[2]:YS[2] + 4, XS[0] + 4:XS[-1]] = 255
    for x in range(XS[0] + 10, XS[-1] - 6, 8):
        gray[YS[2]:YS[2] + 4, x:x + 4] = 60
    [table] = read_scan(gray, STORED, 1, _reader(shades))
    assert [row[0] for row in table.rows] == ["KODE", "1", "2", "3"]


def test_a_status_circle_is_not_a_zero():                                       # 2026-12-25: Perpres 115/2021
    gray, shades = _page({**CELLS, (2, 2): "O"})
    left, top = XS[2] + 30, YS[2] + 40
    gray[top:top + 30, left:left + 40] = 255
    cv2.circle(gray, (left + 20, top + 18), 16, shades_of(shades, "O"), -1)
    assert read_scan(gray, STORED, 1, _reader(shades)) == []


def shades_of(shades: dict[int, str], text: str) -> int:
    return next(shade for shade, shown in shades.items() if shown == text)


def test_a_dash_read_as_a_bullet_is_a_dash():
    gray, shades = _page(CELLS)

    def read(picture):                       # the OCR finds the dash of this page and calls it a bullet
        yield from _reader(shades)(picture)
        ys, xs = np.nonzero(picture == 0)
        yield (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())), "•"

    [table] = read_scan(gray, STORED, 1, read)
    assert table.rows[2] == ["2", "Pembinaan", "-"]


def test_two_columns_joined_by_a_gap_in_their_ruling_are_two_columns():             # 2026-12-25: PP 18/2019
    gray, shades = _page(CELLS, over=((3, 0),))
    [table] = read_scan(gray, STORED, 1, _reader(shades))
    assert table.rows[3] == ["3", "Pengawasan", "692.736.585"] and table.spans == []


@pytest.mark.parametrize(("read", "stored", "text"), [
    ("2.200.401 s.d. 2 213.700", "", "2.200.401 s.d. 2.213.700"),
    ("2.926.701 s.d. 2.940:000", "", "2.926.701 s.d. 2.940.000"),
    ("2.211.501 s.d. 2.224 .800", "", "2.211.501 s.d. 2.224.800"),
    ("611 600", "201 611.600 642.020", "611.600"),              # the other reading has it in full
    ("611 600", "201 611 600 642.020", "611 600"),              # nothing says it is one amount
    ("1.574.300", "1.574.301", "1.574.300"),
    ("Pasal 5 200 orang", "5.200", "Pasal 5 200 orang"),
])
def test_an_amounts_separators_are_those_printed(read, stored, text):               # 2026-12-25: PP 18/2019
    assert scan_tables.separators(read, stored) == text


def _piled(*columns: list[str]) -> list[scan_tables.Cell]:
    """The cells of one ruled row, each column's lines printed one under the other."""
    return [scan_tables.Cell((300 * c, 0, 300 * c + 280, 100 * max(map(len, columns))), scan_tables.Slot(0, c, 1, 1),
                             [((300 * c, 100 * k + 30, 300 * c + 80, 100 * k + 60), text) for k, text in enumerate(texts) if text])
            for c, texts in enumerate(columns)]


def test_printed_rows_without_rulings_between_them_are_rows():                     # 2026-12-25: PP 18/2019
    looked = []

    def look(cell):
        looked.append(cell.slot)
        return [(cell.box, "2")] if cell.slot == (1, 0, 1, 1) else []

    cells = _piled(["1", "", "3", "4"], ["1.560.800", "1.574.300", "1.587.700", "1.601.200"], [])
    rows = scan_tables.page_table(scan_tables.split_rows(cells, look), 1, 0, 3).rows
    assert rows == [["1", "1.560.800", ""], ["2", "1.574.300", ""], ["3", "1.587.700", ""], ["4", "1.601.200", ""]]
    assert [tuple(s)[:2] for s in looked] == [(1, 0), (0, 2), (1, 2), (2, 2), (3, 2)]


def test_two_rows_joined_by_a_gap_in_their_ruling_are_two_rows():                    # 2026-12-25: PP 9/2024
    def cell(row, col, rowspan, *lines):
        return scan_tables.Cell((300 * col, 100 * row, 300 * col + 280, 100 * (row + rowspan)),
                                scan_tables.Slot(row, col, rowspan, 1),
                                [((300 * col, 100 * (row + k) + 30, 300 * col + 80, 100 * (row + k) + 60), text)
                                 for k, text in enumerate(lines)])

    joined = cell(0, 1, 2, "556.800", "564.600")
    note = cell(0, 2, 2, "Bandar", "Udara")                           # a cell over both rows, as printed
    table = scan_tables.page_table(scan_tables.unmerge([cell(0, 0, 1, "7"), cell(1, 0, 1, "8"), joined, note]), 1, 0, 1)
    assert table.rows == [["7", "556.800", "Bandar Udara"], ["8", "564.600", ""]]
    assert [s.model_dump() for s in table.spans] == [{"row": 0, "col": 2, "rows": 2, "cols": 1}]


def test_a_lone_digit_that_cannot_be_read_again_leaves_the_table_as_lines():
    cells = _piled(["1", "", "3", "4"], ["1.560.800", "1.574.300", "1.587.700", "1.601.200"])
    assert scan_tables.split_rows(cells, lambda cell: None) is None


def test_rows_that_stay_run_together_leave_the_table_as_lines():
    cells = _piled(["b. Provinsi Papua Barat", "B. Dana Keistimewaan"], ["1.440.553.463", "1.200.000.000"])   # Perpres 129/2018
    assert scan_tables.split_rows(cells, lambda cell: []) is None


@pytest.mark.parametrize(("a", "b", "same"), [
    (["2998606225"], ["2998606225"], True),
    (["1872900"], ["1872", "900"], True),                 # "1.872 .900" in one of the readings
    (["225986206"], ["225", "986", "206"], True),
    (["2998606225"], ["299860622"], False),
    (["1872900"], ["1872", "901"], False),
])
def test_two_readings_hold_the_same_numbers(a, b, same):
    from hukum_rapih.pdf.tables import same_numbers

    assert same_numbers(Counter(a), Counter(b)) is same and same_numbers(Counter(b), Counter(a)) is same
