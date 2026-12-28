"""Everyday topics (hukum_rapih.corpus.everyday, decision 0106): a few laws chosen by hand under a
name people use, with the BPK subjects that hold every law about it."""

import json
from pathlib import Path

import pytest
import yaml
from recfactory import make_record, make_version

from hukum_rapih.corpus.everyday import lapsed_law_warnings
from hukum_rapih.corpus.laws import Laws
from hukum_rapih.corpus.topic_export import export_topics

KERJA = {"slug": "kerja", "name": "Kerja dan PHK", "everyday": 2, "aliases": ["pesangon"],
         "subjects": ["ketenagakerjaan"], "laws": ["pp_35_2021", "uu_13_2003"]}


def _law(data: Path, law_id: str, status: str = "berlaku", **relationships) -> None:
    jenis, _, year = law_id.split("_")
    folder = data / "peraturan" / jenis / year / law_id
    folder.mkdir(parents=True)
    record = make_record(law_id, subjek="KETENAGAKERJAAN", status=status,
                         tanggal_penetapan=f"{year}-01-01",
                         versions=[make_version(law_id, f"{year}-01-01")],
                         relationships={"amends": [], "amended_by": [], "revokes": [],
                                        "revoked_by": [], **relationships})
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


def _tag(data: Path, **fields) -> None:
    (data / "topik").mkdir(exist_ok=True)
    (data / "topik" / f"{fields['slug']}.yaml").write_text(yaml.safe_dump(fields))


@pytest.fixture
def data(tmp_path):
    """A labour law with one amendment that no list names, and a regulation newer than the law."""
    data = tmp_path / "data"
    _law(data, "uu_13_2003", amended_by=["uu_6_2023"])
    _law(data, "uu_6_2023", amends=[{"id": "uu_13_2003", "order": 1}])
    _law(data, "pp_35_2021")
    return data


def test_an_everyday_page_lists_only_the_chosen_laws_in_the_order_chosen(data, tmp_path):
    _tag(data, **KERJA)

    export_topics(Laws(data), tmp_path / "stage")

    record = json.loads((tmp_path / "stage/topik/kerja.json").read_text(encoding="utf-8"))
    assert [row["u"] for row in record["laws"]] == ["/pp/35/2021/", "/uu/13/2003/"]
    assert record["subjects"] == [
        {"name": "KETENAGAKERJAAN", "href": "/topik/ketenagakerjaan/", "count": 3}]


def test_the_index_keeps_everyday_topics_in_their_own_order_apart_from_bpks_subjects(
        data, tmp_path):
    _tag(data, **KERJA)
    _tag(data, **{**KERJA, "slug": "upah", "name": "Upah", "everyday": 1, "aliases": []})

    export_topics(Laws(data), tmp_path / "stage")

    index = json.loads((tmp_path / "stage/topik/index.json").read_text(encoding="utf-8"))
    assert index["everyday"] == [
        {"name": "Upah", "href": "/topik/upah/", "count": 2, "aliases": []},
        {"name": "Kerja dan PHK", "href": "/topik/kerja/", "count": 2, "aliases": ["pesangon"]}]
    assert [entry["name"] for entry in index["topics"]] == ["KETENAGAKERJAAN"]


def test_a_laws_page_keeps_to_bpks_subjects(data):
    _tag(data, **KERJA)

    assert [t.slug for t in Laws(data).topics.of("uu_13_2003")] == ["ketenagakerjaan"]


def test_a_chosen_law_that_lapsed_is_reported(data):
    _law(data, "uu_14_1969", status="tidak_berlaku")
    _tag(data, **{**KERJA, "laws": ["uu_13_2003", "uu_14_1969"]})

    assert lapsed_law_warnings(Laws(data).everyday) == [
        "::warning::data/topik/kerja.yaml lists uu_14_1969, no longer in force"]


@pytest.mark.parametrize(("change", "message"), [
    ({"slug": "ketenagakerjaan"}, "slug of a BPK subject"),
    ({"laws": ["uu_99_2099"]}, "no uu_99_2099"),
    ({"subjects": ["pajak"]}, "no pajak"),
    ({"laws": []}, "names its laws and its subjects"),
    ({"subjects": []}, "names its laws and its subjects"),
])
def test_an_everyday_file_that_names_nothing_we_have_is_refused(data, change, message):
    _tag(data, **{**KERJA, **change})

    with pytest.raises(ValueError, match=message):
        Laws(data)
