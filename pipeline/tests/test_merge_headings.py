"""The BAB, Bagian and Paragraf an amending law puts in, renames, renumbers or deletes: read from its
instructions (headings.py) and put into the merged text (corpus/merge_headings.py)."""

import pytest
from test_amendments import law

from hukum_rapih.amendments import instructions
from hukum_rapih.corpus import merge_headings
from hukum_rapih.headings import place


def _heads(changes: str) -> list[tuple]:
    found = place(instructions(law(f"Beberapa ketentuan diubah sebagai berikut: {changes}")))
    return [(h.level, h.num, h.change, h.title, h.first) for ins in found for h in ins.headings]


@pytest.mark.parametrize(("changes", "expected"), [
    # UU 3/2020: the heading alone, its pasal in the next instruction
    (("1. Di antara BAB IV dan BAB V disisipkan 1 (satu) bab, yakni BAB IVA sehingga berbunyi sebagai berikut: BAB IVA "
     "RENCANA PENGELOLAAN 2. Di antara Pasal 8 dan Pasal 9 disisipkan 1 (satu) pasal, yakni Pasal 8A sehingga berbunyi "
     "sebagai berikut: Pasal 8A Menteri menetapkan rencana."),
     [("bab", "IVA", "disisipkan", "RENCANA PENGELOLAAN", "8A")]),
    # UU 18/2025: several headings with their pasal
    (("1. Di antara BAB IV dan BAB V disisipkan 2 (dua) bab, yakni BAB IVA dan BAB IVB sehingga berbunyi sebagai berikut: "
     "BAB IVA PERENCANAAN Pasal 11A Rencana. BAB IVB DESTINASI Bagian Kesatu Umum Pasal 11B Destinasi. "
     "2. Pasal 60 dihapus."),
     [("bab", "IVA", "disisipkan", "PERENCANAAN", "11A"), ("bab", "IVB", "disisipkan", "DESTINASI", "11B"),
      ("bagian", "Kesatu", "disisipkan", "Umum", "11B")]),
    # UU 24/2013, UU 17/2006
    (("1. Judul Bagian Ketiga Bab II diubah sehingga berbunyi sebagai berikut: Bagian Ketiga Kepaniteraan 2. Ketentuan "
     "Pasal 7 diubah sehingga berbunyi sebagai berikut: Pasal 7 Dibentuk kepaniteraan."),
     [("bagian", "Ketiga", "diubah", "Kepaniteraan", "7")]),
    # UU 1/2025
    (("1. Bagian Keempat Bab VIII diubah menjadi Bagian Kedua Bab VIIIA sehingga berbunyi sebagai berikut: Bagian Kedua "
     "Prinsip Privatisasi 2. Ketentuan Pasal 75 diubah sehingga berbunyi sebagai berikut: Pasal 75 Privatisasi."),
     [("bagian", "Kedua", "dinomori", "Prinsip Privatisasi", "75")]),
    # UU 18/2025
    (("1. Judul Bagian Kesatu Bab XII dihapus. 2. Ketentuan Pasal 52 diubah sehingga berbunyi sebagai berikut: Pasal 52 "
     "Sumber daya."), [("bagian", "Kesatu", "judul_dihapus", "", "52")]),
    # UU 29/2009
    (("1. BAB XI DIHAPUS dan disisipkan 1 (satu) BAB baru yakni BAB XA, sehingga berbunyi sebagai berikut: BAB XA "
     "PENGAWASAN Pasal 35A Menteri mengawasi."),
     [("bab", "XI", "dihapus", "", "35A"), ("bab", "XA", "disisipkan", "PENGAWASAN", "35A")]),
])
def test_headings_are_read_over_their_first_pasal(changes, expected):
    assert _heads(changes) == expected


def test_a_bab_named_in_a_pasal_is_no_heading():
    assert _heads("1. Ketentuan Pasal 5 diubah sehingga berbunyi sebagai berikut: Pasal 5 Izin sebagaimana diatur dalam "
                  "BAB III berlaku. Bagian Kesatu tetap berlaku. 2. Pasal 9 dihapus.") == []


@pytest.mark.parametrize("wording", ["Pasal 43H Badan. Pasal 431 Tentara. Pasal 43J Pengawasan."])      # UU 5/2018
def test_an_i_read_as_1_does_not_end_the_pasal_of_a_new_bab(wording):
    [ins] = instructions(law("Beberapa ketentuan diubah sebagai berikut: 1. Di antara BAB VII dan BAB VIII disisipkan 1 "
                             "(satu) bab, yakni BAB VIIA sehingga berbunyi sebagai berikut: BAB VIIA KELEMBAGAAN "
                             f"{wording}"))
    assert [p.num for p in ins.pasal] == ["43H", "43I", "43J"]


def _article(num: str) -> dict:
    return {"tag": "article", "num": num, "eId": f"art_{num}", "children": [{"tag": "p", "text": num, "children": []}]}


def _unit(tag: str, num: str, title: str, *children) -> dict:
    return {"tag": tag, "num": num, "heading": title, "eId": f"{tag}_{num}", "children": list(children)}


def _outline(nodes: list[dict]) -> list:
    return [n["num"] if n["tag"] == "article" else (n["num"], n["heading"], _outline(n["children"])) for n in nodes]


def _heading(level: str, num: str, change: str, title: str = "", first=None, **over) -> dict:
    return {"level": level, "num": num, "change": change, "title": title, "first": first, "until": None, "after": None,
            "bab": None, "bagian": None, **over}


def _body() -> list[dict]:
    return [_unit("chapter", "I", "UMUM", _article("1"), _article("1A")),
            _unit("chapter", "II", "IZIN", _unit("part", "Kesatu", "Jenis", _article("2"), _article("3")),
                  _unit("part", "Kedua", "Syarat", _article("4"), _article("4A"), _article("4B"))),
            _unit("chapter", "III", "PIDANA", _article("5"), _article("6"))]


@pytest.mark.parametrize(("heading", "kind", "expected"), [
    # a new BAB whose first pasal went into the last Bagian of the BAB before it (UU 2/2022: Bab VA)
    (_heading("bab", "IIA", "disisipkan", "BARU", "4A", after="II"), "disisipkan",
     [("I", "UMUM", ["1", "1A"]), ("II", "IZIN", [("Kesatu", "Jenis", ["2", "3"]), ("Kedua", "Syarat", ["4"])]),
      ("IIA", "BARU", ["4A", "4B"]), ("III", "PIDANA", ["5", "6"])]),
    # a new BAB that takes the first pasal of the next one (UU 1/2025: Bab IF takes Pasal 4 of Bab II)
    (_heading("bab", "IIA", "disisipkan", "BARU", "5", until="6", after="II"), "disisipkan",
     [("I", "UMUM", ["1", "1A"]), ("II", "IZIN", [("Kesatu", "Jenis", ["2", "3"]), ("Kedua", "Syarat", ["4", "4A", "4B"])]),
      ("IIA", "BARU", ["5"]), ("III", "PIDANA", ["6"])]),
    # a renamed BAB, whose next instruction puts Pasal 1A in before its first pasal (UU 18/2025)
    (_heading("bab", "II", "diubah", "DASAR", "1A"), "diubah",
     [("I", "UMUM", ["1"]), ("II", "DASAR", ["1A", ("Kesatu", "Jenis", ["2", "3"]), ("Kedua", "Syarat", ["4", "4A", "4B"])]),
      ("III", "PIDANA", ["5", "6"])]),
    (_heading("bagian", "Kesatu", "judul_dihapus", first="2", bab="II"), "judul_dihapus",
     [("I", "UMUM", ["1", "1A"]), ("II", "IZIN", ["2", "3", ("Kedua", "Syarat", ["4", "4A", "4B"])]),
      ("III", "PIDANA", ["5", "6"])]),
    # "Bab IIIA" between Bab III and IV although its pasal are numbered before those of Bab III (UU 14/2025)
    (_heading("bab", "IIIA", "disisipkan", "PENGAWASAN", "4A", after="III"), "disisipkan",
     [("I", "UMUM", ["1", "1A"]), ("II", "IZIN", [("Kesatu", "Jenis", ["2", "3"]), ("Kedua", "Syarat", ["4"])]),
      ("III", "PIDANA", ["5", "6"]), ("IIIA", "PENGAWASAN", ["4A", "4B"])]),
])
def test_a_heading_is_put_over_its_first_pasal(heading, kind, expected):
    body = _body()
    _, done = merge_headings.apply(body, heading)
    assert (done, _outline(body)) == (kind, expected)


def test_a_heading_without_a_place_changes_nothing():
    body = _body()
    assert merge_headings.apply(body, _heading("bab", "XA", "disisipkan", "BARU", "99A")) is None
    assert _outline(body) == _outline(_body())
