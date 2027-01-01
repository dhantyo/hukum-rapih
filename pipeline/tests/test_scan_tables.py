"""Ruled tables of scanned pages (rule S44, pdf/scan_tables.py): the page is cut along its rulings,
each cell read, and the table kept only when it agrees with the page's stored text."""

from collections import Counter

import pytest

cv2 = pytest.importorskip("cv2", reason="OpenCV comes with the ocr extra")
import numpy as np

from hukum_rapih.pdf import scan_tables
from hukum_rapih.pdf.scan_tables import DPI, read_scan, rulings
from hukum_rapih.pdf.tables import PageTable

XS, YS = [200, 500, 1200, 1900], [400, 520, 640, 760, 880]
WIDTH, HEIGHT = 8 * DPI, 11 * DPI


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
            # a mark's inside: an enlarged or turned edge shows any shade, a pixel or two thick
            inside = cv2.erode((picture == shade).astype(np.uint8), np.ones((3, 3), np.uint8), borderValue=0)
            ys, xs = np.nonzero(cv2.dilate(inside, np.ones((3, 3), np.uint8)))
            if len(xs) and text != "-":              # fewer: a blur's edge in an enlarged cell
                scale = (np.ptp(ys) + 1) / 30
                yield (xs.min() + 0.4, ys.min() + 0.3, xs.max() - 0.4, ys.max() - 0.3), text[:round((np.ptp(xs) + 5 * scale) / 12 / scale)]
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
        if len(xs):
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


def _joined_rows(second_row: str) -> list[list[str]] | None:
    """The rows of a page whose last column has no ruling between its rows 1 and 2, row 1 printing a
    dash there and row 2 ``second_row``."""
    gray, shades = _page({**CELLS, (1, 2): "-", (2, 2): second_row})
    gray[YS[2] - 2:YS[2] + 6, XS[2] + 6:XS[3] - 2] = 255
    stored = ["KODE URAIAN JUMLAH", "1 Sekretariat", f"2 Pembinaan {second_row}", "3 Pengawasan 692.736.585"]
    tables = read_scan(gray, stored, 1, _reader(shades))
    return tables[0].rows if tables else None


def test_a_number_under_a_gap_in_its_ruling_stays_on_its_own_row():                 # 2026-12-26: Perpres 104/2021
    assert _joined_rows("787.602")[1:3] == [["1", "Sekretariat", "-"], ["2", "Pembinaan", "787.602"]]


def test_a_slanted_page_keeps_every_row_and_each_amount_on_its_row():               # 2026-12-26: Perpres 129/2018
    gray, shades = _page(CELLS)
    turn = cv2.getRotationMatrix2D((WIDTH / 2, HEIGHT / 2), -0.6, 1)                # 18 pixels over the table
    slanted = cv2.warpAffine(gray, turn, (WIDTH, HEIGHT), flags=cv2.INTER_NEAREST, borderValue=255)
    [table] = read_scan(slanted, STORED, 1, _reader(shades))
    assert table.rows == [["KODE", "URAIAN", "JUMLAH"], ["1", "Sekretariat", "2.998.606.225"],
                          ["2", "Pembinaan", "-"], ["3", "Pengawasan", "692.736.585"]]


def test_a_sliver_of_the_ruling_is_not_read_as_a_digit_of_the_amount():               # 2026-12-26: Perpres 76/2023
    gray, shades = _page(CELLS)
    mask = rulings(gray)
    cell = scan_tables.Cell(next(box for box in scan_tables.boxes(mask) if box[0] > XS[2] and box[1] > YS[3]),
                            scan_tables.Slot(0, 0, 1, 1))
    left, top = cell.box[0] - 8, YS[3] + 40
    mask[top:top + 30, left:left + 5] = 0                                           # the mask leaves a piece of the ruling out
    gray[top:top + 30, left:left + 5] = 7
    scan_tables.read_cells(gray, mask, [cell], _reader({**shades, 7: "1"}))
    assert cell.text == "692.736.585"


@pytest.mark.parametrize(("stored", "shown"), [
    ("Total IDR 109,552,199,901,723", "109,552,199,901,723"),      # 2026-12-28: UU 3/2021, the other reading has it alone
    ("Total IDR I 109,552,199,901,723", "I 109,552,199,901,723"),  # printed so
])
def test_a_stroke_before_an_amount_goes_when_the_other_reading_lacks_it(stored, shown):
    lines = [((0, 0, 5, 30), "I"), ((20, 0, 300, 30), "109,552,199,901,723")]
    assert " ".join(text for _, text in scan_tables.without_stroke(lines, stored)) == shown


def test_a_gap_at_the_edge_of_a_table_leaves_its_cell_open_but_in_place():        # 2026-12-28: UU 3/2021's list of land
    gray, shades = _page(CELLS)
    gray[YS[1] + 20:YS[1] + 60, XS[3] - 2:XS[3] + 6] = 255
    [table] = read_scan(gray, STORED, 1, _reader(shades))
    assert table.rows[1] == ["1", "Sekretariat", "2.998.606.225"] and len(table.rows) == 4


def test_print_over_the_gap_of_an_open_cell_gives_no_grid():
    gray, _ = _page(CELLS)
    gray[YS[1] + 20:YS[1] + 100, XS[3] - 2:XS[3] + 6] = 255
    gray[YS[1] + 50:YS[1] + 70, XS[3] - 40:XS[3] + 40] = 0
    mask = rulings(gray)
    [table] = scan_tables._touching(scan_tables.boxes(mask))
    assert scan_tables.grid(table, gray, mask) is None


@pytest.mark.parametrize(("text", "widths", "parts"), [
    ("457 Kab. Mappi", [30, 100], ["457", "Kab. Mappi"]),                          # UU 18/2023, page 157
    ("74 LK PLN 13", [20, 90], ["74", "LK PLN 13"]),                               # UU 3/2021: not "74 LK"
    ("1 Jan 2020 USD", [10, 80, 30], ["1", "Jan 2020", "USD"]),
    ("Negeri EXIM BANK OF CHINA TOLL ROAD", [35, 130, 50], ["Negeri", "EXIM BANK OF CHINA", "TOLL ROAD"]),   # bold
    ("1.040.142.146", [60, 70], []),                                               # no space to cut at
    ("Jumlah Pendapatan 12", [20, 120], []),                                       # none that fits the print
    ("a b c d", [22, 40], []),                                                     # two fit as well
])
def test_a_line_over_cells_is_cut_by_how_much_print_each_cell_has(text, widths, parts):
    assert scan_tables.cut_at(text, widths) == parts


@pytest.mark.parametrize(("alone", "differs"), [
    ("3.960.224.870.627", True),         # 2026-12-28: UU 3/2021, a blurred page
    ("1.960.224.070.627", False),
    ("1.960.224.070.62", False),         # the last digit touches the ruling
])
def test_a_number_read_otherwise_in_its_cell_is_not_sure(alone, differs):
    cell = scan_tables.Cell((0, 0, 300, 40), scan_tables.Slot(0, 0, 1, 1), [((0, 0, 290, 30), "1.960.224.070.627")])
    blank = np.full((60, 320), 255, np.uint8)
    read = lambda picture: [((100, 75, 250, 100), alone)]
    assert scan_tables._read_differently(blank, np.zeros_like(blank), [cell], read) is differs


def test_of_two_grids_for_the_same_rows_the_finer_is_kept():
    run_together = PageTable(page=1, first=1, last=2, header=0, rows=[["1 2", "Sekretariat Pembinaan"]])
    apart = PageTable(page=1, first=1, last=2, header=0, rows=[["1", "Sekretariat"], ["2", "Pembinaan"]])
    assert scan_tables._finest([run_together, apart]) == [apart]


def test_the_amount_under_a_heading_is_on_its_own_row():                          # 2026-12-28: UU 18/2023
    gray, shades = _page(CELLS)
    gray[YS[1] - 2:YS[1] + 6, XS[2] + 6:XS[3] - 2] = 255
    [table] = read_scan(gray, STORED, 1, _reader(shades))
    assert [row[2] for row in table.rows[:2]] == ["JUMLAH", "2.998.606.225"]


@pytest.mark.parametrize("texts", [
    ["(230.218.568.242.000)", "(86.419.000.000.000)"],               # one under the other, negative
    ["TA 2022 (Audited)", "(21.460.809.305)"],                       # a heading and the amount under it
    ["998.213.803.714.799 696.676.588.239.336"],                     # two columns side by side
    ["31 Desember 2022", "(Audited)", "(1.028.102.350.599)", "(150.549.516)"],
    ["Nilai", "129.523.754,28", "355.340.803,50"],
])
def test_rows_that_no_ruling_parts_are_run_together(texts):                       # 2026-12-28: UU 18/2023's coloured tables
    lines = [((0, 50 * k, 300, 50 * k + 30), text) for k, text in enumerate(texts)]
    cell = scan_tables.Cell((0, 0, 300, 100), scan_tables.Slot(0, 0, 1, 1), lines)
    assert scan_tables.split_rows([cell], lambda c: []) is None


@pytest.mark.parametrize("words", [["1.560.801", "s.d.", "1.574.300"], ["Rp", "75.000,00"]])     # PP 18/2019, PP 54/2021
def test_what_stands_on_one_printed_line_is_one_row(words):
    lines = [((100 * k, 0, 100 * k + 90, 30), word) for k, word in enumerate(words)]
    cell = scan_tables.Cell((0, 0, 300, 40), scan_tables.Slot(0, 0, 1, 1), lines)
    assert scan_tables.split_rows([cell], lambda c: [])


@pytest.mark.parametrize(("shade", "parted"), [(215, True), (240, False)])
def test_a_ruling_too_pale_for_the_mask_parts_a_cell(shade, parted):              # 2026-12-28: UU 18/2023
    gray = np.full((600, 900), 255, np.uint8)
    gray[300:304, 100:800] = shade
    mask = np.zeros_like(gray)
    assert bool(scan_tables.with_faint(gray, mask, [(100, 200, 800, 400)])[302, 450]) is parted


@pytest.mark.parametrize(("names", "shown"), [
    ([("Kab. Mimika", 410), ("Kab. Nabire", 470)], ["Kab. Mimika", "Kab. Nabire"]),       # 2027-01-01: Perpres 104/2021
    ([("Pusat Pertumbuhan", 428), ("Kelautan", 456)], ["Pusat Pertumbuhan Kelautan"]),   # one name in the middle of two rows
])
def test_names_level_with_their_amounts_are_rows_of_their_own(names, shown):
    def line(text, left, top):
        return ((left, top, left + 200, top + 26), text)

    gray, mask = np.full((600, 900), 255, np.uint8), np.zeros((600, 900), np.uint8)
    for text, top in names:
        gray[top:top + 26, 110:110 + 12 * len(text)] = 0
    cells = [scan_tables.Cell((100, 400, 480, 520), scan_tables.Slot(0, 0, 2, 1), [line(text, 110, top) for text, top in names]),
             scan_tables.Cell((500, 400, 800, 458), scan_tables.Slot(0, 1, 1, 1), [line("7.940.963", 510, 410)]),
             scan_tables.Cell((500, 462, 800, 520), scan_tables.Slot(1, 1, 1, 1), [line("4.371.768", 510, 470)])]
    apart = scan_tables.unmerge(cells, gray, mask, lambda cell: [])
    assert [cell.text for cell in apart if cell.slot.col == 0] == shown


def test_marks_as_small_as_specks_are_dashes_only_where_they_stand_under_each_other():   # 2026-12-28: UU 18/2023
    cells = {k: v for k, v in CELLS.items() if k[1] < 2 or k[0] == 0}
    stored = ["KODE URAIAN JUMLAH", "1 Sekretariat", "2 Pembinaan", "3 Pengawasan"]
    for shifts, shown in (((0, 0, 0), "-"), ((0, 200, 90), "")):
        gray, shades = _page(cells)
        for r, shift in enumerate(shifts, start=1):
            gray[YS[r] + 60:YS[r] + 62, XS[3] - 300 + shift:XS[3] - 295 + shift] = 0
        [table] = read_scan(gray, stored, 1, _reader(shades))
        assert [row[2] for row in table.rows[1:]] == [shown] * 3


def test_a_column_as_narrow_as_two_digits_is_a_column():                          # 2026-12-28: UU 18/2023
    boxes = [(x, 400 + 60 * r, x + w, 446 + 60 * r) for r in range(4) for x, w in ((200, 24), (238, 28), (280, 400), (694, 400))]
    blank = np.full((HEIGHT, WIDTH), 255, np.uint8)
    cells = scan_tables.grid(boxes, blank, np.zeros_like(blank))
    assert cells and {c.slot.col for c in cells} == {0, 1, 2, 3} and len(cells) == 16


def test_rows_whose_borders_are_taken_for_one_are_no_table():
    mask = np.zeros((HEIGHT, WIDTH), np.uint8)
    steps = [(x, 400 + 58 * r + 12 * k, x + 280, 450 + 58 * r + 12 * k) for r in range(4) for k, x in enumerate(range(200, 1500, 300))]
    assert scan_tables.grid(steps, 255 - mask, mask) is None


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
