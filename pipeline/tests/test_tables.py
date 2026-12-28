"""Lampiran tables (rule S44, pdf/tables.py): read from the PDF page, kept beside the text store,
put back into the stored page as one line and written as a Bluebell TABLE (2026-12-14: UU 23/2014
printed its 144 table pages as lines of its five columns run together)."""

import json
from itertools import pairwise
from types import SimpleNamespace

import pymupdf
import pytest

from hukum_rapih.akn.bluebell import to_bluebell
from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.checks import words
from hukum_rapih.corpus.reader_text import read_lampiran
from hukum_rapih.pdf.extract import Page
from hukum_rapih.pdf.structure import parse_lines
from hukum_rapih.pdf.tables import (
    MARK,
    PageTable,
    Tables,
    cell_text,
    printed,
    read_tables,
    stored_tables,
    with_tables,
    write_tables,
)

HEAD = [["NO", "SUB URUSAN", "PEMERINTAH PUSAT"], ["1", "2", "3"]]


def _line(rows, header=2):
    return MARK + json.dumps({"header": header, "rows": rows})


def _lampiran(*lines):
    doc = parse_lines(["Pasal 1", "Isi.", "LAMPIRAN", *lines])
    return [b for b in doc.blocks if b.kind.startswith("lampiran_")], doc


def _first(nodes, tag):
    return next((n for node in nodes for n in [node, *[_first(node["children"], tag)]] if n and n["tag"] == tag),
                None)


def test_the_tables_of_consecutive_pages_are_one_table():
    page_1 = [*HEAD, ["1.", "Manajemen Pendidikan", "a. Penetapan standar nasional"]]
    page_2 = [*HEAD, ["", "", "pendidikan.\nb. Pengelolaan pendidikan tinggi."], ["2.", "Kurikulum", "---"]]
    other = [["NO", "BIDANG"], ["1.", "Kesehatan"]]

    blocks, _ = _lampiran("A. BIDANG PENDIDIKAN", _line(page_1), _line(page_2), _line(other, header=1))

    assert [b.kind for b in blocks] == ["lampiran_text", "lampiran_table", "lampiran_table"]
    assert json.loads(blocks[1].text) == {"header": 2, "rows": [
        *HEAD,
        ["1.", "Manajemen Pendidikan",
         "a. Penetapan standar nasional pendidikan.\nb. Pengelolaan pendidikan tinggi."],
        ["2.", "Kurikulum", "---"],
    ]}


def test_a_heading_printed_on_each_page_without_column_numbers_is_the_heading_once():
    # 2026-12-18: UU 10/2008's electoral districts repeat their heading row over each page
    heading = ["NO.", "PROVINSI", "JUMLAH KURSI"]
    page_1 = [heading, ["1.", "Nanggroe Aceh Darussalam", "13"]]
    page_2 = [heading, ["2.", "Sumatera Utara", "30"]]

    blocks, _ = _lampiran(_line(page_1, header=0), _line(page_2, header=0))

    assert json.loads(blocks[0].text) == {"header": 1, "rows": [heading, *page_1[1:], *page_2[1:]]}


def test_a_table_is_written_as_an_akoma_ntoso_table_the_lampiran_page_reads():
    _, doc = _lampiran(_line([*HEAD, ["1.", "", "a. Satu.\nb. Dua."]]))

    tree = to_akn_tree(to_bluebell(doc), "/akn/id/act/uu/2014/23")
    table = _first(read_lampiran(tree)[0].nodes, "table")

    assert table["tag"] == "table"
    assert [[cell["tag"] for cell in row["children"]] for row in table["children"]] == \
        [["th"] * 3, ["th"] * 3, ["td"] * 3]
    assert [p["text"] for p in table["children"][2]["children"][2]["children"]] == ["a. Satu.", "b. Dua."]
    assert [p["text"] for p in table["children"][2]["children"][1]["children"]] == [""]


@pytest.mark.parametrize(("lines", "text"), [
    (["a. Penetapan standar", "nasional pendidikan."], "a. Penetapan standar nasional pendidikan."),
    (["a. Satu.", "b. Dua.", "1) tiga"], "a. Satu.\nb. Dua.\n1) tiga"),
    (["Pengelolaan pendi-", "dikan tinggi."], "Pengelolaan pendi-dikan tinggi."),
    (["Undang-", "Undang"], "Undang-Undang"),
])
def test_a_cells_lines_are_paragraphs_at_each_list_marker(lines, text):
    assert cell_text(lines) == text


def test_a_table_takes_the_place_of_the_rows_it_covers_and_the_footer_keeps_its_place():
    page = Page(("LAMPIRAN", "NO SUB URUSAN", "1. Manajemen", "- 2 -"), gone=frozenset({3}))
    table = PageTable(page=1, first=1, last=2, header=1, rows=[["NO", "SUB URUSAN"], ["1.", "Manajemen"]])

    [out] = with_tables([page], [table])

    assert out.rows[0] == "LAMPIRAN" and out.rows[1].startswith(MARK)
    assert out.lines == ["LAMPIRAN", out.rows[1]]


def test_tables_read_from_other_bytes_are_not_used(tmp_path):
    table = PageTable(page=1, first=0, last=0, header=0, rows=[["a"]])
    write_tables(tmp_path, "uu", "2014", Tables(id="uu_23_2014", sha256="aaa", tables=[table]))

    assert stored_tables(tmp_path, "uu", "2014", "uu_23_2014", "aaa") == [table]
    assert stored_tables(tmp_path, "uu", "2014", "uu_23_2014", "bbb") == []


def _ruled_page():
    """A page ruled as UU 23/2014's, with thin filled rectangles: every column line drawn twice,
    2 points apart, and a heading printed on two lines ("DAERAH" / "PROVINSI") over the column
    numbers."""
    doc = pymupdf.open()
    page = doc.new_page(width=400, height=300)
    xs, ys = [40, 80, 220, 360], [40, 70, 90, 130]
    for x in xs:
        for dx in (0, 2):
            page.draw_rect((x + dx, ys[0], x + dx + 0.5, ys[-1] + 0.5), color=None, fill=(0, 0, 0))
    for y in ys:
        page.draw_rect((xs[0], y, xs[-1] + 2.5, y + 0.5), color=None, fill=(0, 0, 0))
    for x, heading in zip(xs, [["NO"], ["SUB URUSAN"], ["DAERAH", "PROVINSI"]], strict=False):
        for k, word in enumerate(heading):
            page.insert_text((x + 6, ys[0] + 12 + 12 * k), word, fontsize=9)
    for x, number in zip(xs, "123", strict=False):
        page.insert_text((x + 6, ys[1] + 14), number, fontsize=9)
    for x, cell in zip(xs, ["1.", "Kurikulum", "a. Penetapan"], strict=False):
        page.insert_text((x + 6, ys[2] + 14), cell, fontsize=9)
    page.insert_text((xs[2] + 6, ys[2] + 26), "b. Pengelolaan", fontsize=9)
    page.insert_text((180, 20), "- 2 -", fontsize=9)
    return doc


def test_a_ruled_table_is_read_with_its_columns_heading_and_cells():
    rows = ["- 2 -", "NO SUB URUSAN DAERAH", "PROVINSI", "1 2 3", "1. Kurikulum a. Penetapan", "b. Pengelolaan"]
    with _ruled_page() as doc:
        [table] = read_tables(doc[0], rows)

    assert (table.first, table.last, table.header) == (1, 5, 2)
    assert table.rows == [["NO", "SUB URUSAN", "DAERAH PROVINSI"], ["1", "2", "3"],
                          ["1.", "Kurikulum", "a. Penetapan\nb. Pengelolaan"]]



def test_a_table_lines_printed_words_are_its_cells_for_the_word_coverage_check():
    assert words(printed(_line([["1.", "a. Satu.\nb. Dua."]]))) == words("1. a. Satu. b. Dua.")
    assert printed("Pasal 1") == "Pasal 1"



def test_a_table_of_one_column_is_left_as_lines(monkeypatch):     # UU 1/2021's services schedules
    # find_tables read UU 1/2021's four columns printed without rules between them as one;
    # a drawn page does not make it do so, so its answer is given here
    box = (40, 40, 360, 130)
    found = SimpleNamespace(bbox=box, rows=[SimpleNamespace(cells=[(40, 40, 360, 70)]),
                                            SimpleNamespace(cells=[(40, 70, 360, 130)])])
    with _ruled_page() as doc:
        page = doc[0]
        monkeypatch.setattr(type(page), "find_tables",
                            lambda self, **_: SimpleNamespace(tables=[found]))
        rows = ["- 2 -", "NO SUB URUSAN DAERAH", "PROVINSI", "1 2 3", "1. Kurikulum a. Penetapan"]
        assert read_tables(page, rows) == []


def test_a_page_number_inside_a_tables_frame_is_not_a_row(monkeypatch):
    # 2026-12-18: UU 9/2008's chemical schedule had "- 3 -" as a row; find_tables' frame is given
    xs = [40, 80, 220, 360]

    def row(top, bottom):
        return SimpleNamespace(cells=[(a, top, b, bottom) for a, b in pairwise(xs)])

    found = SimpleNamespace(bbox=(40, 10, 360, 130), rows=[row(10, 30), row(90, 130)])
    with _ruled_page() as doc:
        page = doc[0]
        monkeypatch.setattr(type(page), "find_tables", lambda self, **_: SimpleNamespace(tables=[found]))
        [table] = read_tables(page, ["- 2 -", "1. Kurikulum a. Penetapan", "b. Pengelolaan"])

    assert table.rows == [["1.", "Kurikulum", "a. Penetapan\nb. Pengelolaan"]]


def test_a_heading_over_two_columns_keeps_them_apart(monkeypatch):         # 2026-12-25: PP 34/2015
    def cells(*boxes):
        return SimpleNamespace(cells=list(boxes))

    found = SimpleNamespace(bbox=(40, 10, 360, 130), rows=[
        cells((40, 10, 80, 70), (80, 10, 360, 40), None), cells(None, (80, 40, 220, 70), (220, 40, 360, 70)),
        cells((40, 70, 80, 130), (80, 70, 220, 130), (220, 70, 360, 130))])
    doc = pymupdf.open()
    page = doc.new_page(width=400, height=300)
    for x, y, text in [(45, 25, "NO"), (90, 25, "PENSIUN POKOK"), (90, 55, "LAMA"), (230, 55, "BARU"),
                       (45, 95, "1"), (90, 95, "351.240"), (230, 95, "381.120")]:
        page.insert_text((x, y), text, fontsize=9)
    monkeypatch.setattr(type(page), "find_tables", lambda self, **_: SimpleNamespace(tables=[found]))

    [table] = read_tables(page, ["NO PENSIUN POKOK", "LAMA BARU", "1 351.240 381.120"])

    assert table.header == 2
    assert table.rows == [["NO", "PENSIUN POKOK", ""], ["", "LAMA", "BARU"], ["1", "351.240", "381.120"]]
    _, law = _lampiran(MARK + json.dumps({"header": 2, "rows": table.rows, "spans": [s.model_dump() for s in table.spans]}))
    shown = _first(read_lampiran(to_akn_tree(to_bluebell(law), "/akn/id/act/pp/2015/34"))[0].nodes, "table")
    assert [[(c["tag"], c.get("rowspan"), c.get("colspan")) for c in row["children"]] for row in shown["children"][:2]] == [
        [("th", 2, None), ("th", None, 2)], [("th", None, None), ("th", None, None)]]


def test_the_spans_of_a_later_page_move_down_with_its_rows():
    head = [["NO", "POKOK", ""], ["", "LAMA", "BARU"]]
    spans = [{"row": 0, "col": 0, "rows": 2, "cols": 1}, {"row": 0, "col": 1, "rows": 1, "cols": 2}]
    group = {"row": 2, "col": 0, "rows": 1, "cols": 3}
    lines = [MARK + json.dumps({"header": 2, "rows": [*head, *rows], "spans": more}) for rows, more in
             [([["1", "2", "3"]], spans), ([["GOLONGAN II", "", ""], ["2", "5", "6"]], [*spans, group])]]

    blocks, _ = _lampiran(*lines)

    assert json.loads(blocks[0].text) == {"header": 2, "spans": [*spans, {**group, "row": 3}],
                                          "rows": [*head, ["1", "2", "3"], ["GOLONGAN II", "", ""], ["2", "5", "6"]]}


def _joined(*tables: dict) -> dict:
    blocks, _ = _lampiran(*(MARK + json.dumps(table) for table in tables))
    return json.loads(blocks[0].text)


def test_a_row_that_runs_on_under_a_tall_cell_joins_the_tall_cell():               # 2026-12-25: Perpres 59/2017
    page_1 = {"header": 0, "rows": [["1", "Miskin", "Kementerian Sosial;"], ["", "Rentan", ""]],
              "spans": [{"row": 0, "col": 2, "rows": 2, "cols": 1}]}
    page_2 = {"header": 0, "rows": [["", "", "Kementerian Kesehatan."], ["2", "Lansia", "Bappenas"]]}
    assert _joined(page_1, page_2)["rows"] == [
        ["1", "Miskin", "Kementerian Sosial; Kementerian Kesehatan."], ["", "Rentan", ""], ["2", "Lansia", "Bappenas"]]


def test_a_later_page_without_the_heading_keeps_its_first_rows():
    rows = [["1", "Satu", "a"]], [["2", "Dua", "b"]], [["3", "Tiga", "c"]]
    pages = [{"header": 2, "rows": [*HEAD, *rows[0]]}, {"header": 0, "rows": rows[1]}, {"header": 0, "rows": [*HEAD, *rows[2]]}]
    assert _joined(*pages)["rows"] == [*HEAD, *rows[0], *rows[1], *rows[2]]


def test_a_heading_most_pages_repeat_is_the_heading_once():                         # 2026-12-25: Perpres 49/2021
    heading, misread = ["No.", "BIDANG USAHA", "KEMITRAAN", "SEKTOR DAN KBLI"], ["No.", "BIDANG USAHA", "KEMITRAAN", "SEKTOR DAN KBLL"]
    long = [*heading, *"abcdefg"]                                                   # one word in many misread
    pages = [[long, ["1", "Jagung", *"x" * 9]], [["2", "Kedelai", *"x" * 9]], [[*misread, *"abcdefg"], ["3", "Rotan", *"x" * 9]]]
    blocks, doc = _lampiran(*(MARK + json.dumps({"header": 0, "rows": rows}) for rows in pages))
    joined = json.loads(blocks[0].text)
    assert doc.left_out == [*misread, *"abcdefg"]                    # not words the text lost
    assert joined["header"] == 1 and [row[1] for row in joined["rows"]] == ["BIDANG USAHA", "Jagung", "Kedelai", "Rotan"]


def test_a_span_over_a_place_with_text_never_hides_the_text():
    _, doc = _lampiran(MARK + json.dumps({"header": 0, "rows": [["1", "Kementerian Sosial"], ["2", "Kementerian Kesehatan"]],
                                          "spans": [{"row": 0, "col": 1, "rows": 2, "cols": 1}]}))
    assert "Kementerian Kesehatan" in to_bluebell(doc)


@pytest.mark.parametrize(("rows", "kept"), [
    ([["7", "Kab. Dairi", "430.158", "7.940.963"], ["8", "Kab. Nias", "423.797", "4.371.768"]], True),
    ([["7", "Kab. Dairi", "430.158", "4.371.768"], ["8", "Kab. Nias", "423.797", "7.940.963"]], False),   # each on the other's row
    ([["8", "Kab. Nias", "423.797", "4.371.768"]], False),                                                # a row lost
])
def test_a_table_is_kept_only_with_every_amount_on_its_printed_line(rows, kept):     # 2026-12-26: Perpres 129/2018
    from hukum_rapih.pdf.tables import agrees

    lines = ["7 Kab. Dairi 430.158 7.940.963", "8 Kab. Nias 423.797 4.371 .768"]
    assert agrees(PageTable(page=1, first=0, last=1, header=0, rows=rows), lines, lines) is kept


@pytest.mark.parametrize(("stored", "same"), [
    ("1 250.000", True), ("1 250 .000", True), ("7 250.000", False), ("250.000", False), ("1 Pegawai 250.000", False),
])
def test_a_first_digit_set_apart_counts_only_when_it_is_printed(stored, same):
    from hukum_rapih.pdf.tables import agree

    assert agree("1.250.000", stored) is same


@pytest.mark.parametrize(("cell", "several"), [
    ("1.402.400 1.446.500", True),                              # 2026-12-28: PP 34/2014, a column in one cell
    ("(230.218.568.242.000) (86.419.000.000.000)", True),
    ("1,028,401 s/d 1,040,700", False),
    ("7.364 - 7.399", False),
    ("1,028,401 s/d 1,040,700 1,040,701 s/d 1,052,900", True),
    ("Paling sedikit 1.000.000 paling banyak 2.000.000", False),
])
def test_a_cell_with_the_amounts_of_several_rows_is_told_from_a_range(cell, several):
    from hukum_rapih.pdf.tables import rows_run_together

    assert rows_run_together(cell) is several
