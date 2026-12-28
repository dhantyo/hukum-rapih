"""Ayat and items an amendment puts in between two others, whose numbers stay: "(1a)", "13a.", "f1."
(rules L32, L33, S55, S56), in the parser, in an amending law's wording and in the self-check."""

import pytest

from hukum_rapih.amendments import lines
from hukum_rapih.checks import run_checks
from hukum_rapih.pdf.structure import parse_lines


def _labels(body: list[str]) -> list[tuple[str, int, str]]:
    doc = parse_lines(["UNDANG-UNDANG NOMOR 1 TAHUN 2020", "Menimbang : a. bahwa x;", "Pasal 1", *body])
    start = next(i for i, b in enumerate(doc.blocks) if b.kind == "pasal")
    return [(b.label, b.level, b.text) for b in doc.blocks[start + 1:] if b.label]


def test_an_inserted_ayat_is_one_of_its_own():                          # UU 19/2016
    assert _labels(["(1) Satu.", "(1a) Satu a.", "(1b) Satu b.", "(2) Dua."]) == [
        ("(1)", 0, "Satu."), ("(1a)", 0, "Satu a."), ("(1b)", 0, "Satu b."), ("(2)", 0, "Dua.")]


def test_a_reference_to_an_inserted_ayat_starts_none():
    assert _labels(["(1) Izin sebagaimana dimaksud pada ayat", "(1a) diberikan.", "(2) Dua."]) == [
        ("(1)", 0, "Izin sebagaimana dimaksud pada ayat (1a) diberikan."), ("(2)", 0, "Dua.")]


@pytest.mark.parametrize(("body", "expected"), [
    (["Yang dimaksud dengan:", "1. Satu.", "1a. Satu a.", "1b. Satu b.", "2. Dua."],            # UU 3/2020
     [("1.", 1, "Satu."), ("1a.", 1, "Satu a."), ("1b.", 1, "Satu b."), ("2.", 1, "Dua.")]),
    (["Meliputi:", "a. satu;", "a1. satu lagi; dan", "b. dua."],                                # Perpres 70/2012
     [("a.", 1, "satu;"), ("a1.", 1, "satu lagi; dan"), ("b.", 1, "dua.")]),
    (["Meliputi:", "a. satu:", "1. kesatu;", "1a. kesatu a;", "2. kedua;", "b. dua."],
     [("a.", 1, "satu:"), ("1.", 2, "kesatu;"), ("1a.", 2, "kesatu a;"), ("2.", 2, "kedua;"), ("b.", 1, "dua.")]),
])
def test_an_inserted_item_is_one_of_its_own(body, expected):
    assert _labels(body) == expected


def test_the_new_wording_of_a_pasal_has_its_inserted_ayat_and_items():
    text = ("(1) Satu. (1a) Satu a, sebagaimana dimaksud pada ayat (1a). (2) Dua: 1. kesatu; 1a. kesatu a; dan "
            "1b. kesatu b; 2. kedua.")
    assert [(line.num, line.text) for line in lines(text)] == [
        ("(1)", "Satu."), ("(1a)", "Satu a, sebagaimana dimaksud pada ayat (1a)."), ("(2)", "Dua:"),
        ("1.", "kesatu;"), ("1a.", "kesatu a; dan"), ("1b.", "kesatu b;"), ("2.", "kedua.")]


def test_an_inserted_label_left_in_a_text_is_reported():
    body = "PREFACE\n  UNDANG-UNDANG\n\nBODY\n  ART 1 -\n    PARA (1)\n      Satu. (1a) Satu a.\n"
    assert run_checks({"akn": "/akn/id/act/uu/2020/1"}, body).failed["glued_items"] == "1: (1a)"
