"""The text-page queue (decision 0034): pages of the text store that look poorly read go to the
agent routine with their picture; its answer says each page is read right or gives its rows."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
import yaml

from hukum_rapih import text_queue, textstore
from hukum_rapih.pdf.extract import Page
from hukum_rapih.sources.dharmasastra import Mapping

DATA = Path(__file__).resolve().parents[2] / "data"

PROSE = ("Menimbang bahwa untuk melaksanakan ketentuan Pasal 5 Undang-Undang perlu menetapkan "
         "Peraturan Pemerintah tentang pelaksanaan undang-undang dalam negara")
# read right, and unknown to the dictionaries here (Hunspell stands aside): page 12 of
# perppu_5_1964, a tariff list (2026-12-10)
DUTCH = ("in platen staven of stukken van een regelmatige of bepaalde vorm gesneden of gezaagd "
         "ook gebleekt gebeitst geverfd geslepen of gepolijst")
JUNK = ["lWSj", "Ncgara", "Linto", "Jrnbvk"]


@pytest.fixture(autouse=True)
def lexicon_only(monkeypatch):
    """Hunspell stands aside: a word is known when our typed texts have it."""
    monkeypatch.setattr(textstore, "dictionary_words", lambda words, dictionaries="": set())


def text(*pages: list[str]) -> list[dict]:
    return [{"rows": rows, "gone": [], "ocr": False, "head_cut": False} for rows in pages]


def stored(data: Path, id_: str, pages: list[dict], sha: str = "a" * 64) -> textstore.StoredText:
    m = Mapping(id_, "pp", "2020", f"https://archive.org/download/x/{id_}.pdf", sha,
                f"https://peraturan.bpk.go.id/Download/1/{id_}.pdf", None, 1)
    return textstore.store(data / "sources/text", m, textstore.Read(pages=pages, pictures=[], stats={}))


def answer(data: Path, id_: str, **over) -> Path:
    path = data / text_queue.ANSWERS / f"{id_}.yaml"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump({"sha256": "a" * 64, "by": "a model", **over}))
    return path


def reread(data: Path, id_: str) -> textstore.StoredText:
    return text_queue.stored_text(data, id_)


GOOD = [PROSE] * 6
DUTCH_PAGE = [DUTCH] * 2
JUNK_PAGE = [" ".join(JUNK * 6), "Pasal 1"]


# ---- answers -------------------------------------------------------------------------------

def test_a_page_found_read_right_is_kept_and_counts_as_known(tmp_path):
    assert stored(tmp_path, "pp_5_2020", text(GOOD, DUTCH_PAGE)).verdict == "poor"
    path = answer(tmp_path, "pp_5_2020", pages={2: {"same": True}}, reason="Dutch, read right")

    assert list(text_queue.apply(tmp_path)) == ["text pp_5_2020: 1 page(s) read right, 0 read again, 0 unreadable; now ok"]
    s = reread(tmp_path, "pp_5_2020")
    assert (s.checked.same, s.checked.read, s.quality.low_pages) == ([2], [], [])
    assert not path.exists() and list(text_queue.apply(tmp_path)) == []
    assert text_queue.pages_to_check(s) == []


def test_a_page_read_again_replaces_its_rows_and_its_header_leaves_the_parser_lines(tmp_path):
    stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE))
    rows = ["- 2 -", "Pasal 1", "Dalam Peraturan Pemerintah ini yang dimaksud dengan"]
    answer(tmp_path, "pp_5_2020", pages={2: {"rows": rows, "edge_rows": [0]}})

    assert list(text_queue.apply(tmp_path)) == ["text pp_5_2020: 0 page(s) read right, 1 read again, 0 unreadable; now ok"]
    meta = text_queue.meta_of(tmp_path, "pp_5_2020")
    s, pages = textstore.stored_pages(meta)
    assert pages[1] == Page(tuple(rows), frozenset({0}))
    assert textstore.lines_of(meta, {})[1] == rows[1:]
    assert (s.checked.read, s.checked.edge_rows) == ([2], {2: [0]})


@pytest.mark.parametrize(("over", "problem"), [
    ({"sha256": "b" * 64}, "sha256 is not the stored text's"),
    ({"pages": {3: {"same": True}}}, "page 3 is not a page of the text (1-2)"),
    ({"pages": {2: {"same": True, "rows": ["x"]}}}, "pages.2: Value error, give one of same: true,"),
    ({"pages": {2: {"same": True, "unreadable": True}}}, "pages.2: Value error, give one of same: true,"),
    ({"pages": {2: {}}}, "pages.2: Value error, give one of same: true,"),
    ({"pages": {2: {"rows": ["x"], "edge_rows": [1]}}}, "pages.2: Value error, edge_rows [1] are not rows"),
    ({"pages": {2: {"rows": ["a\fb"]}}}, "pages.2: Value error, a row holds a line break or form feed"),
    ({"by": ""}, "by: String should have at least 1 character"),
])
def test_an_answer_that_does_not_fit_the_stored_text_is_reported_and_left_in_place(tmp_path, over, problem):
    stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE))
    path = answer(tmp_path, "pp_5_2020", **{"pages": {2: {"same": True}}, **over})

    out = list(text_queue.apply(tmp_path))
    assert len(out) == 1 and out[0].startswith("FAIL pp_5_2020: ") and problem in out[0], out
    assert path.exists() and reread(tmp_path, "pp_5_2020").checked is None


def test_an_unreadable_page_is_not_queued_again_and_its_words_do_not_count(tmp_path):
    stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE, JUNK_PAGE))
    answer(tmp_path, "pp_5_2020", pages={2: {"unreadable": True}})

    assert list(text_queue.apply(tmp_path)) == [
        "text pp_5_2020: 0 page(s) read right, 0 read again, 1 unreadable; now bad"]
    s = reread(tmp_path, "pp_5_2020")
    assert s.quality.low_pages == [2, 3] and text_queue.pages_to_check(s) == [3]


def test_a_newer_answer_moves_a_page_to_its_list(tmp_path):
    stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE))
    for page in ({"unreadable": True}, {"rows": ["Pasal 1"], "edge_rows": [0]}, {"same": True}):
        answer(tmp_path, "pp_5_2020", pages={2: page})
        list(text_queue.apply(tmp_path))
    c = reread(tmp_path, "pp_5_2020").checked
    assert (c.same, c.read, c.unreadable, c.edge_rows) == ([], [2], [], {2: [0]})   # read right as read


def test_an_answer_needs_its_stored_text(tmp_path):
    m = Mapping("pp_8_2020", "pp", "2020", "", "a" * 64, "", None, 1)
    textstore.store(tmp_path / "sources/text", m, TimeoutError("not read in 30 min"))   # no .txt
    answer(tmp_path, "pp_8_2020", pages={1: {"same": True}})
    answer(tmp_path, "pp_9_2020", pages={1: {"same": True}})
    assert list(text_queue.apply(tmp_path)) == ["FAIL pp_8_2020: no text of this id in data/sources/text",
                                                "FAIL pp_9_2020: no text of this id in data/sources/text"]


@pytest.mark.parametrize("path", sorted((DATA / text_queue.ANSWERS).glob("*.yaml")), ids=lambda p: p.stem)
def test_every_answer_in_data_can_be_applied(path):
    assert text_queue.answer_problems(text_queue.stored_text(DATA, path.stem), yaml.safe_load(path.read_text())) == []


def test_reading_the_same_bytes_again_keeps_what_the_model_read_and_found_right(tmp_path):
    stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE, DUTCH_PAGE))
    answer(tmp_path, "pp_5_2020", pages={2: {"rows": ["Pasal 1"]}, 3: {"same": True}})
    list(text_queue.apply(tmp_path))

    changed = [DUTCH_PAGE[0], "geslepen"]
    again = stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE, changed))
    assert (again.checked.read, again.checked.same) == ([2], [])     # page 3 no longer reads the same
    _, pages = textstore.stored_pages(text_queue.meta_of(tmp_path, "pp_5_2020"))
    assert pages[1].rows == ("Pasal 1",) and pages[2].rows == tuple(changed)

    other = stored(tmp_path, "pp_5_2020", text(GOOD, JUNK_PAGE, DUTCH_PAGE), sha="c" * 64)
    assert other.checked is None                                      # other bytes: nothing kept


# ---- the queue -----------------------------------------------------------------------------

def test_the_queue_takes_the_worst_texts_first_up_to_its_size(tmp_path, monkeypatch):
    monkeypatch.setattr(text_queue, "QUEUE_PAGES", 3)
    stored(tmp_path, "pp_1_2020", text(GOOD, DUTCH_PAGE))                      # poor
    stored(tmp_path, "pp_2_2020", text(JUNK_PAGE, JUNK_PAGE, JUNK_PAGE))       # worst, 3 pages
    stored(tmp_path, "pp_3_2020", text(GOOD, GOOD))                            # ok
    assert list(text_queue.waiting(tmp_path)) == ["pp_2_2020"]

    monkeypatch.setattr(text_queue, "QUEUE_PAGES", 4)
    assert {i: p for i, (_, p) in text_queue.waiting(tmp_path).items()} == {"pp_2_2020": [1, 2, 3],
                                                                            "pp_1_2020": [2]}
    assert list(text_queue.waiting(tmp_path, limit=3)) == ["pp_2_2020"]      # a size asked for wins

    answer(tmp_path, "pp_2_2020", pages={1: {"same": True}})
    assert list(text_queue.waiting(tmp_path)) == ["pp_1_2020"]               # an answer is waiting

    monkeypatch.setattr(text_queue, "JUDGE_VERSION", textstore.JUDGE_VERSION + 1)
    assert text_queue.waiting(tmp_path) == {}                                # to be judged again first


def ocr_page(known: int, junk: int) -> dict:
    words = PROSE.split()[1:2] * known + ["Ncgara"] * junk
    return {"rows": [" ".join(words)], "gone": [], "ocr": True, "head_cut": False}


def test_doubtful_ocr_pages_of_a_text_that_passes_are_queued_only_when_asked(tmp_path):
    typed = {**ocr_page(89, 11), "ocr": False}
    s = stored(tmp_path, "pp_1_2020", [ocr_page(900, 0), ocr_page(90, 10), ocr_page(89, 11), typed])
    assert s.verdict == "ok"

    assert text_queue.waiting(tmp_path) == {}
    assert text_queue.doubtful_pages(s) == [3]

    answer(tmp_path, "pp_1_2020", pages={3: {"same": True}})
    list(text_queue.apply(tmp_path))
    assert text_queue.doubtful_pages(reread(tmp_path, "pp_1_2020")) == []


def test_transcripts_beside_the_pictures_replace_the_pages_they_copy(tmp_path):
    s = stored(tmp_path, "pp_1_2020", text(JUNK_PAGE, JUNK_PAGE, JUNK_PAGE, JUNK_PAGE, JUNK_PAGE))
    queue = tmp_path / "queue"
    (queue / "pp_1_2020").mkdir(parents=True)
    (queue / "pp_1_2020.yaml").write_text(yaml.safe_dump(
        text_queue.queue_entry(s, [1, 2, 3, 4, 5], tmp_path)))
    for n, transcript in {1: "~- 2 -\nNomor ⟦?⟧ Tahun 1977\n\n~Pasal 3 ...\n", 2: "⟦kosong⟧\n",
                          3: "⟦tidak terbaca⟧\n", 4: "\n"}.items():
        (queue / "pp_1_2020" / f"{n}.txt").write_text(transcript)

    out = list(text_queue.answers_from_transcripts(tmp_path, queue, "a model"))
    assert out == ["FAIL pp_1_2020 page 4: an empty transcript", "answer pp_1_2020: 3 of 5 page(s)"]
    list(text_queue.apply(tmp_path))

    new, pages = textstore.stored_pages(text_queue.meta_of(tmp_path, "pp_1_2020"))
    assert (new.checked.read, new.checked.unreadable) == ([1, 2], [3])
    assert pages[0].lines == ["Nomor ⟦?⟧ Tahun 1977"] and pages[1].rows == ()
    assert list(pages[3].rows) == JUNK_PAGE                                   # no reading: as it was


def test_collect_writes_each_page_with_its_picture_and_removes_what_is_done(tmp_path, monkeypatch):
    import pymupdf

    pdf = tmp_path / "file.pdf"
    with pymupdf.open() as doc:
        for _ in range(2):
            doc.new_page()
        doc.save(pdf)
    sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
    stored(tmp_path, "pp_1_2020", text(GOOD, DUTCH_PAGE), sha)
    monkeypatch.setattr(text_queue, "fetch", lambda s, to, data_dir: to.write_bytes(pdf.read_bytes()))
    queue = tmp_path / "queue"

    assert list(text_queue.collect(tmp_path, queue)) == ["ok   pp_1_2020: 1 page(s)"]
    entry = yaml.safe_load((queue / "pp_1_2020.yaml").read_text())
    assert entry["sha256"] == sha and entry["pages"] == [
        {"page": 2, "picture": "pp_1_2020/2.jpg", "rows": DUTCH_PAGE}]
    assert (queue / "pp_1_2020/2.jpg").read_bytes()[:2] == b"\xff\xd8"
    assert list(text_queue.collect(tmp_path, queue)) == []                    # already queued

    answer(tmp_path, "pp_1_2020", sha256=sha, pages={2: {"same": True}})
    list(text_queue.apply(tmp_path))
    assert list(text_queue.collect(tmp_path, queue)) == ["gone pp_1_2020"]
    assert not (queue / "pp_1_2020").exists()
