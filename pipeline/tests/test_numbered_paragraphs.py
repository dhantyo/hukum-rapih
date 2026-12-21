"""The Penjelasan's numbered paragraphs as the reader shows them (corpus/numbered_paragraphs.py,
decision 0073)."""

from hukum_rapih.corpus.numbered_paragraphs import numbered_lists


def p(text: str) -> dict:
    return {"tag": "p", "children": [], "text": text}


def shape(nodes: list) -> list:
    """Each node's text, or a list's numbers with the texts under each."""
    return [n["text"] if n["tag"] == "p" else
            [(i["num"], [c.get("text", c["tag"]) for c in i["children"]]) for i in n["children"]]
            for n in nodes]


def test_numbered_paragraphs_are_a_list_with_what_follows_each_under_it():     # 2026-12-21: UU 3/1972
    nodes = [p("1. Negara Kesatuan."), p("Bumi, air."), {"tag": "blockList", "children": []},
             p("2. Adalah suatu kenyataan.")]
    assert shape(numbered_lists(nodes)) == [
        [("1.", ["Negara Kesatuan.", "Bumi, air.", "blockList"]), ("2.", ["Adalah suatu kenyataan."])]]


def test_a_number_out_of_order_ends_the_run():                                  # UU 5/1961: 7, 9
    nodes = [p("1. A."), p("2. B."), p("4. D."), p("E.")]
    assert shape(numbered_lists(nodes)) == [[("1.", ["A."]), ("2.", ["B."])], "4. D.", "E."]


def test_a_1_after_a_run_starts_the_next():                                     # UU 21/1999
    assert shape(numbered_lists([p("1. A."), p("2. B."), p("1. C."), p("2. D.")])) == [
        [("1.", ["A."]), ("2.", ["B."])], [("1.", ["C."]), ("2.", ["D."])]]


def test_a_single_number_or_one_not_starting_at_1_stays_paragraphs():          # UU 8/1994 Umum: 2 to 7
    nodes = [p("2. B."), p("3. C."), p("1. A."), p("Lanjut.")]
    assert shape(numbered_lists(nodes)) == ["2. B.", "3. C.", "1. A.", "Lanjut."]


def test_runs_are_found_under_a_pasal_and_end_at_it():
    pasal = {"tag": "article", "num": "1", "children": [p("1. A."), p("2. B.")]}
    [first, after] = numbered_lists([p("1. X."), p("2. Y."), pasal])
    assert (shape([first]), after["tag"], shape(after["children"])) == (
        [[("1.", ["X."]), ("2.", ["Y."])]], "article", [[("1.", ["A."]), ("2.", ["B."])]])
