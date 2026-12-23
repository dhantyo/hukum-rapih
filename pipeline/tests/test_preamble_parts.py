"""The Pembukaan's parts as the reader shows them (corpus/preamble_parts.py, decision 0072)."""

import pytest

from hukum_rapih.corpus.preamble_parts import part


def p(text: str, **extra) -> dict:
    return {"tag": "p", "children": [], "text": text, **extra}


def decisions(*paragraphs: dict) -> list:
    """The points under MEMUTUSKAN: each one's head and what stands under it."""
    [keputusan] = part("formula", "keputusan", None, [p("MEMUTUSKAN:"), *paragraphs])
    return [(n.get("heading"), [c.get("text") or [i["num"] for i in c["children"]] for c in n["children"]])
            for n in keputusan["children"]]


@pytest.mark.parametrize(("printed", "head", "under"), [
    ("Menetapkan: UNDANG-UNDANG TENTANG X.", "Menetapkan", ["UNDANG-UNDANG TENTANG X."]),
    # 2026-12-20: UU 3/1972 and UU 1/1957 ran the laws they revoke into one paragraph
    ("Mencabut: 1. Undang-undang A; 2. Undang-undang B.", "Mencabut", [["1.", "2."]]),
    ("I.Mencabut: a. Undang-undang A b. Undang-undang B;", "I.Mencabut", [["a.", "b."]]),
    ("Dengan mencabut Undang-Undang Nomor 6 Tahun 1962.", "Dengan mencabut", ["Undang-Undang Nomor 6 Tahun 1962."]),
    ("PERTAMA: Mencabut:", "PERTAMA: Mencabut", []),
])
def test_each_decision_is_a_point_headed_by_its_verb(printed, head, under):
    assert decisions(p(printed)) == [(head, under)]


def test_entries_are_cut_only_at_the_next_number():
    """"No. 1." inside an entry is no entry: only "2." after "1." starts the next."""
    [(_, [numbers])] = decisions(p("Mencabut: 1. Undang-undang No. 3. tahun 1950; 2. Peraturan No. 1."))
    assert numbers == ["1.", "2."]


def test_a_list_under_a_point_with_no_text_is_the_points():                      # UU 1/1953
    entries = {"tag": "blockList", "children": [{"tag": "item", "num": "a.", "children": [p("A")]}]}
    assert decisions(p("PERTAMA: Mencabut:"), entries) == [("PERTAMA: Mencabut", [["a."]])]


def test_each_entry_keeps_the_links_in_its_words():
    link = {"text": "Undang-undang B", "href": "/uu/2/1950/"}
    [keputusan] = part("formula", "keputusan", None, [p("MEMUTUSKAN: Mencabut: 1. Undang-undang A; 2. Undang-undang B.",
                                                        links=[link])])
    [entries] = keputusan["children"][0]["children"]
    assert [item["children"][0].get("links") for item in entries["children"]] == [None, [link]]


def test_a_part_with_no_head_stays_its_paragraphs():
    shown = [p("DENGAN RAHMAT TUHAN YANG MAHA ESA")]
    assert part("formula", "frasa", None, shown) == shown


def test_a_decision_run_into_the_one_before_is_a_point_of_its_own():            # UU 1/1962
    printed = "I. Mencabut: a. Ordonnantie A, dan b. Peraturan B; II. Menetapkan: UNDANG-UNDANG TENTANG X."
    assert decisions(p(printed)) == [("I. Mencabut", [["a.", "b."]]), ("II. Menetapkan", ["UNDANG-UNDANG TENTANG X."])]


def test_a_roman_number_without_a_verb_after_it_stays_in_the_text():
    printed = "I. Mencabut: Peraturan No. 5 bagian II. Pasal 3."
    assert decisions(p(printed)) == [("I. Mencabut", ["Peraturan No. 5 bagian II. Pasal 3."])]
