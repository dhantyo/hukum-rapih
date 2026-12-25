"""A law's Lampiran are read out of its Akoma Ntoso for pages of their own, apart from the law's
reader text (a treaty or a budget runs to MBs)."""

import json

import pytest

from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.corpus.reader_text import read_lampiran

TEXT = """PREFACE
  UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 5 TAHUN 2003

BODY
  ART 1 -
    Isi.

ATTACHMENT Penjelasan
  PART - PENJELASAN
    Cukup jelas.

ATTACHMENT Lampiran 1
  PART - LAMPIRAN 1
    PETA KABUPATEN BANGKA SELATAN

ATTACHMENT Lampiran 2
  PART - LAMPIRAN 2
    PETA KABUPATEN BANGKA TENGAH
"""


def _words(nodes):
    return [w for node in nodes for w in [node.get("heading"), node.get("text"), *_words(node["children"])] if w]


def test_each_lampiran_is_read_with_its_name_and_text_and_the_penjelasan_is_not_one():
    lampiran = read_lampiran(to_akn_tree(TEXT, "/akn/id/act/uu/2003/5"))

    assert [part.name for part in lampiran] == ["Lampiran 1", "Lampiran 2"]
    assert _words(lampiran[1].nodes) == ["LAMPIRAN 2", "PETA KABUPATEN BANGKA TENGAH"]


def _p(text):
    return {"tag": "p", "text": text, "children": []}


def test_a_long_lampiran_goes_on_over_pages_with_its_heading_on_each(monkeypatch):
    from hukum_rapih.corpus import lampiran

    monkeypatch.setattr(lampiran, "PAGE_BYTES", 200)
    rows = [_p(f"Baris anggaran nomor {n}.") for n in range(12)]
    part = {"tag": "part", "heading": "LAMPIRAN", "children": rows}
    pages = lampiran.split([part, _p("x" * 300)])                  # a row longer than a page

    assert len(pages) > 2
    assert all(page[0]["heading"] == "LAMPIRAN" for page in pages[:-1])
    assert [p for page in pages for node in page for p in node["children"]] == rows
    assert pages[-1] == [_p("x" * 300)]


def test_a_long_table_goes_on_over_pages_with_its_heading_rows_on_each(monkeypatch):
    from hukum_rapih.corpus import lampiran

    monkeypatch.setattr(lampiran, "PAGE_BYTES", 300)

    def row(tag: str, text: str) -> dict:
        return {"tag": "tr", "children": [{"tag": tag, "children": [_p(text)]}]}

    head = row("th", "Pos tarif")
    body = [row("td", f"8423.30.{n:02}.00") for n in range(10)]
    pages = lampiran.split([{"tag": "table", "children": [head, *body]}])

    assert len(pages) > 1
    assert all(page[0]["children"][0] == head for page in pages)
    assert [r for page in pages for r in page[0]["children"][1:]] == body


@pytest.mark.parametrize(("body", "placeholder"), [
    ("Anggaran ditetapkan seperti yang dinyatakan pada lampiran-lampiran\n    undang-undang ini.", True),
    ("Peta tercantum dalam lampiran dan merupakan bagian tidak terpisahkan dari Undang-Undang ini.",
     True),
    ("Peta tercantum dalam Lampiran yang merupakan bagian tidak terpisahkan dari Peraturan Presiden ini.", True),
    ("Daftar tercantum dalam Lampiran Peraturan Pemerintah ini.", True),
    ("Daftar itu dimuat dalam Lampiran Undang-Undang Nomor 5 Tahun 2003.", False),  # another law's
    ("Isi.\n\nATTACHMENT Penjelasan\n  Lampiran Undang-Undang ini cukup jelas.", False),
])
def test_a_lampiran_the_body_names_but_the_text_lacks_gets_a_placeholder(body, placeholder):
    from hukum_rapih.corpus.lampiran import UNREAD, named_lampiran

    assert named_lampiran(f"BODY\n  ART 1 -\n    {body}\n") == ([UNREAD] if placeholder else [])


def test_pictures_show_on_their_lampiran_s_first_page_and_unmatched_ones_on_the_first(monkeypatch):
    from hukum_rapih.corpus import lampiran
    from hukum_rapih.corpus.reader_text import Lampiran
    from hukum_rapih.corpus.write import dumps

    monkeypatch.setattr(lampiran, "PAGE_BYTES", 60)
    parts = [Lampiran("Lampiran I", [_p("a" * 50), _p("b" * 50)]), Lampiran("Lampiran II", [_p("c")])]
    pictures = {"Lampiran II": [{"src": "/gambar/b.webp"}], "Lampiran": [{"src": "/gambar/x.webp"}]}

    pages = lampiran.lampiran_pages("/uu/1/2000/", {}, parts, pictures)

    assert pages["lampiran/1/index.json"]["pictures"] == [{"src": "/gambar/x.webp"}]
    assert "pictures" not in json.loads(dumps(pages["lampiran/1/2/index.json"]))
    assert pages["lampiran/2/index.json"]["pictures"] == [{"src": "/gambar/b.webp"}]
