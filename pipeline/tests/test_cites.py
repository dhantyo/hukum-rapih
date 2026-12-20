"""The laws and pasal a Mengingat or Menimbang cites, linked to their pages (akn/cites.py,
decision 0037, plan step 4)."""

import pytest
from test_pembukaan import TEXT, URI

from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.akn.cites import UUD_AKN, refs
from hukum_rapih.akn.pembukaan import mark
from hukum_rapih.corpus.reader_text import read_document, reader_text_of, resolve_text_links


def cited(text: str) -> list[tuple[str, str]]:
    return [(text[r.start:r.end], r.href) for r in refs(text)]


@pytest.mark.parametrize(("text", "expected"), [
    ("Pasal 5 ayat (1) dan Pasal 22A Undang-Undang Dasar Negara Republik Indonesia Tahun 1945;",
     [("Pasal 5", f"{UUD_AKN}#pasal-5"), ("Pasal 22A", f"{UUD_AKN}#pasal-22a"),
      ("Undang-Undang Dasar Negara Republik Indonesia Tahun 1945", UUD_AKN)]),
    # old spelling and "No." (Perppu 44/1960)
    ("Undang-undang No. 74 tahun 1957;", [("Undang-undang No. 74 tahun 1957", "/akn/id/act/uu/1957/74")]),
    # the longer name wins: a Perppu is neither a PP nor a UU
    ("Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2022",
     [("Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2022", "/akn/id/act/perppu/2022/1")]),
    ("Undang-Undang Darurat Nomor 7 Tahun 1955",
     [("Undang-Undang Darurat Nomor 7 Tahun 1955", "/akn/id/act/uu-drt/1955/7")]),
    ("Undang-undang No. 1 Drt. tahun 1951", [("Undang-undang No. 1 Drt. tahun 1951", "/akn/id/act/uu-drt/1951/1")]),
    # a pasal belongs to the next law in its clause: none crosses a ";" or a law before it
    ("Pasal 5 Undang-Undang Dasar 1945 dan Pasal 7 Undang-Undang Nomor 3 Tahun 2002; Pasal 9 dan",
     [("Pasal 5", f"{UUD_AKN}#pasal-5"), ("Undang-Undang Dasar 1945", UUD_AKN),
      ("Pasal 7", "/akn/id/act/uu/2002/3#pasal-7"), ("Undang-Undang Nomor 3 Tahun 2002", "/akn/id/act/uu/2002/3")]),
    # the UUDS is UU 7/1950's Lampiran: the law is linked, its pasal are not
    ("Pasal 89 Undang-undang Dasar Sementara", [("Undang-undang Dasar Sementara", "/akn/id/act/uu/1950/7")]),
])
def test_cited_laws_and_their_pasal_are_found(text, expected):
    assert cited(text) == expected


@pytest.mark.parametrize(("pages", "links"), [
    ({UUD_AKN: "/uud/"}, [{"text": "Pasal 20", "href": "/uud/#pasal-20"},
                          {"text": "Pasal 21", "href": "/uud/#pasal-21"},
                          {"text": "Pasal 22A", "href": "/uud/#pasal-22a"},
                          {"text": "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945", "href": "/uud/"}]),
    ({}, None),                                   # a law without a page keeps its words as text
])
def test_the_reader_links_a_citation_to_the_cited_page(pages, links):
    text = resolve_text_links(reader_text_of(read_document(to_akn_tree(mark(TEXT), URI))), pages.get)
    mengingat = next(node for node in text["preamble"] if node.get("heading") == "Mengingat")
    assert mengingat["children"][0].get("links") == links
