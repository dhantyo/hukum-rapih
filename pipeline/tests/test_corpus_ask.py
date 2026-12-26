"""Which pasal the question page may quote (hukum_rapih.corpus.ask)."""

import json
from pathlib import Path

import pytest

from hukum_rapih.corpus.ask import ask_records, export_ask_index


def _text(content: str) -> dict:
    return {
        "preface": [],
        "preamble": [],
        "body": [{"tag": "article", "num": "7", "eId": "art_7",
                  "children": [{"tag": "p", "text": content, "children": []}]}],
        "conclusions": [],
        "penjelasan": [{"tag": "article", "num": "7", "eId": "art_7",
                        "children": [{"tag": "p", "text": "Penjelasan pasal.", "children": []}]}],
        "anchors": {"art_7": "pasal-7"},
    }


def _write(path: Path, record: dict) -> None:
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(record), encoding="utf-8")


def _law(stage: Path, path: str, content: str, *, subject: str = "Perkawinan",
         status: str | None = "berlaku", **fields) -> None:
    _write(stage / "laws" / path / "index.json", {
        "path": f"/{path}/", "title": "Undang-Undang", "subject": subject, "cite": path,
        "date": "1974-01-02", "status": status, "text": _text(content), **fields})


def _merged(stage: Path, path: str, content: str, *, incomplete: bool = False, **fields) -> None:
    _write(stage / "collections" / "perkawinan" / "latest.json", {
        "title": "Perkawinan", "baseTitle": "Undang-Undang", "date": "2019-10-15",
        "base": {"href": f"/{path}/", "label": path}, "text": _text(content),
        "status": {"key": "berlaku", "label": "Berlaku"}, "incomplete": incomplete, **fields})


def test_an_amended_law_is_quoted_in_its_current_wording_only(tmp_path):
    _law(tmp_path, "uu/1/1974", "umur 16 tahun", amendmentCount=1)
    _merged(tmp_path, "uu/1/1974", "umur 19 tahun")

    [record] = ask_records(tmp_path)

    assert record.url == "/uu/1/1974/#pasal-7"
    assert record.content == "Pasal 7. umur 19 tahun"
    assert record.filters == {"jenis": ["uu"]}


@pytest.mark.parametrize("left_out", [
    {"status": "tidak_berlaku"},
    {"subject": "Perubahan atas Undang-Undang Nomor 1 Tahun 1974"},
])
def test_repealed_and_amending_laws_are_not_quoted(tmp_path, left_out):
    _law(tmp_path, "uu/2/1980", "isi", **left_out)

    assert list(ask_records(tmp_path)) == []


def test_the_constitution_is_quoted_though_its_record_has_no_status(tmp_path):
    _law(tmp_path, "uud/1945/x", "lima tahun", status=None)

    assert [record.filters["jenis"] for record in ask_records(tmp_path)] == [["uud"]]


@pytest.mark.parametrize("known_gap", [
    {"unread": [{"label": "UU 7/2021"}]},
    {"incomplete": True},
])
def test_a_merged_text_that_lacks_a_change_is_marked(tmp_path, known_gap):
    _merged(tmp_path, "uu/8/1983", "tarif 10%", **known_gap)

    [record] = ask_records(tmp_path)

    assert record.filters["belum_lengkap"] == ["ya"]


def test_an_amended_law_with_no_merged_text_is_marked(tmp_path):
    _law(tmp_path, "uu/3/1990", "isi lama", amendmentCount=2)

    [record] = ask_records(tmp_path)

    assert record.filters["belum_lengkap"] == ["ya"]


def test_a_corpus_with_nothing_in_force_fails_the_export(tmp_path):
    _law(tmp_path, "uu/2/1980", "isi", status="tidak_berlaku")

    with pytest.raises(ValueError, match="no pasal in force"):
        export_ask_index(tmp_path)
