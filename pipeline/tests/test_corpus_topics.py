"""Topics (hukum_rapih.corpus.topik, decision 0064): BPK's subjects as the top topics, topic
files of ``data/topik/`` nested by ``parent``, a law's own tag under a topic, and the topics a
law's page lists."""

import json
from pathlib import Path

import pytest
import yaml
from recfactory import make_record, make_version

from hukum_rapih.corpus.laws import Laws
from hukum_rapih.corpus.topic_export import export_topics

ENERGI = "PERTAMBANGAN MIGAS, MINERAL DAN ENERGI"


def _law(data: Path, law_id: str, subjek: str | None = None, **relationships) -> None:
    jenis, _, year = law_id.split("_")
    folder = data / "peraturan" / jenis / year / law_id
    folder.mkdir(parents=True)
    record = make_record(law_id, subjek=subjek, tanggal_penetapan=f"{year}-01-01",
                         versions=[make_version(law_id, f"{year}-01-01")],
                         relationships={"amends": [], "amended_by": [], "revokes": [],
                                        "revoked_by": [], **relationships})
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


def _tag(data: Path, **fields) -> None:
    (data / "topik").mkdir(exist_ok=True)
    (data / "topik" / f"{fields['slug']}.yaml").write_text(yaml.safe_dump(fields))


@pytest.fixture
def data(tmp_path):
    """A mining law with one amendment under BPK's energy subject, a law in two subjects, and a
    topic file below the energy subject."""
    data = tmp_path / "data"
    _law(data, "uu_4_2009", subjek=ENERGI, amended_by=["uu_3_2020"])
    _law(data, "uu_3_2020", amends=[{"id": "uu_4_2009", "order": 1}])
    _law(data, "uu_22_2001", subjek=f"{ENERGI} - BUMN")
    _law(data, "uu_30_2007")
    _tag(data, slug="uu-minerba", name="UU Minerba", law="uu_4_2009", parent="tambang")
    _tag(data, slug="tambang", name="Pertambangan", parent="pertambangan-migas-mineral-dan-energi",
         laws=["uu_30_2007"])
    return data


def test_each_subject_of_a_law_is_a_top_topic_named_as_printed(data):
    topics = Laws(data).topics

    assert [(t.slug, t.name, t.parent, t.from_bpk) for t in topics.all] == [
        ("bumn", "BUMN", None, True),
        ("tambang", "Pertambangan", "pertambangan-migas-mineral-dan-energi", False),
        ("pertambangan-migas-mineral-dan-energi", ENERGI, None, True)]


def test_a_topic_holds_the_laws_of_the_topics_and_tags_under_it(data):
    topics = Laws(data).topics
    energi = topics.get("pertambangan-migas-mineral-dan-energi")
    tambang = topics.get("tambang")

    assert {law.id for law in topics.laws(tambang)} == {"uu_30_2007", "uu_4_2009", "uu_3_2020"}
    assert {law.id for law in topics.laws(energi)} == {
        "uu_22_2001", "uu_30_2007", "uu_4_2009", "uu_3_2020"}
    assert topics.path(tambang) == [energi]
    assert [k.slug for k in topics.collections_under(tambang)] == ["uu-minerba"]


def test_a_topic_file_brings_in_the_family_of_the_law_it_names(data):
    _tag(data, slug="perubahan-tambang", name="Perubahan", parent="tambang", laws=["uu_3_2020"])
    topics = Laws(data).topics

    assert {law.id for law in topics.laws(topics.get("perubahan-tambang"))} == {
        "uu_4_2009", "uu_3_2020"}


def test_a_law_lists_its_narrowest_topics_and_not_those_above_them(data):
    topics = Laws(data).topics

    assert [t.slug for t in topics.of("uu_3_2020")] == ["tambang"]
    assert [t.slug for t in topics.of("uu_4_2009")] == ["tambang"]
    assert [t.slug for t in topics.of("uu_22_2001")] == [
        "bumn", "pertambangan-migas-mineral-dan-energi"]


@pytest.mark.parametrize(("fields", "message"), [
    ({"slug": "bumn", "name": "BUMN"}, "slug of a BPK subject"),
    ({"slug": "sendiri", "name": "Sendiri", "parent": "lain"}, "no topic lain"),
    ({"slug": "pajak", "name": "Pajak", "law": "uu_30_2007", "laws": ["uu_30_2007"]},
     "names one law"),
])
def test_a_tag_file_that_cannot_be_placed_is_refused(data, fields, message):
    _tag(data, **fields)

    with pytest.raises(ValueError, match=message):
        Laws(data)


def test_a_topic_that_is_its_own_ancestor_is_refused(data):
    _tag(data, slug="a", name="A", parent="b")
    _tag(data, slug="b", name="B", parent="a")

    with pytest.raises(ValueError, match="its own parent"):
        Laws(data)


def test_a_topic_page_lists_the_path_the_tags_under_it_and_its_laws(data, tmp_path):
    stage = tmp_path / "stage"

    assert export_topics(Laws(data), stage) == "Exported 3 topics and 0 everyday topics"

    record = json.loads((stage / "topik" / "tambang.json").read_text(encoding="utf-8"))
    assert record["path"] == [{"name": ENERGI,
                               "href": "/topik/pertambangan-migas-mineral-dan-energi/"}]
    assert record["children"] == [{"name": "UU Minerba", "href": "/uu/4/2009/", "count": 2}]
    assert [row["u"] for row in record["laws"]] == ["/uu/3/2020/", "/uu/4/2009/", "/uu/30/2007/"]
    assert [(e["cite"], [r["cite"] for r in e["revisions"]]) for e in record["timeline"]] == [
        ("UU 4/2009", ["UU 3/2020"])]
    index = json.loads((stage / "topik" / "index.json").read_text(encoding="utf-8"))
    assert [entry["href"] for entry in index["topics"]] == [
        "/topik/bumn/", "/topik/pertambangan-migas-mineral-dan-energi/"]


def test_a_subject_with_a_hyphen_inside_stays_one_topic_on_the_laws_page(data):
    _law(data, "uu_10_1995", subjek="EKSPOR-IMPOR - BUMN")
    laws = Laws(data)

    assert laws.reader_law(laws.regulations.get("uu_10_1995"), None, [])["topik"] == [
        {"name": "BUMN", "href": "/topik/bumn/"},
        {"name": "EKSPOR-IMPOR", "href": "/topik/ekspor-impor/"}]
