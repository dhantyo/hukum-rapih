"""The reader record of a law, as ``hukum-rapih export-corpus`` writes it to
``laws/<jenis>/<number>/<year>/index.json`` (hukum_rapih.corpus.laws)."""

import json
from pathlib import Path

import pytest
import yaml
from recfactory import make_record, make_version
from test_amendments import AMENDING

from hukum_rapih.corpus.catalog import export_catalog
from hukum_rapih.corpus.laws import Laws, export_laws
from hukum_rapih.corpus.search import SearchRecords
from hukum_rapih.history import build as build_history

# Old spelling stays as printed. Pasal 7 is printed twice (a renumbered law), and Pasal 27A
# carries a letter.
BASE_TEXT = """PREFACE
  UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 4 TAHUN 2009

BODY
  CHAPTER I - KETENTUAN UMUM
    ART 4 -
      PARA (1)
        Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta pada bulan Nopember.

      PARA (2)
        Penguasaan diselenggarakan oleh Pemerintah.

    ART 7 -
      Izin diberikan oleh menteri.

    ART 7 -
      Izin dicabut oleh menteri.

    ART 27A -
      Setiap orang wajib menjaga.

ATTACHMENT Penjelasan
  PART - PENDJELASAN
    Cukup djelas.
"""


def _law(root: Path, law_id: str, text: str | None, **over) -> None:
    jenis, _, year = law_id.split("_")
    folder = root / "peraturan" / jenis / year / law_id
    folder.mkdir(parents=True)
    versions = []
    if text is not None:
        (folder / f"{law_id}_{year}-01-01.txt").write_text(text, encoding="utf-8")
        versions = [make_version(law_id, f"{year}-01-01", pasal_count=4)]
    record = make_record(law_id, versions=versions, **over)
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


def _relations(**over) -> dict:
    return {"amends": [], "amended_by": [], "revokes": [], "revoked_by": [], "enacts": [],
            "enacted_by": [], **over}


@pytest.fixture
def exported(tmp_path):
    """The stage and the search records of an amended law, the law that amends it, a law whose
    text we do not have, and a Perppu that a UU enacted."""
    data, out = tmp_path / "data", tmp_path / "stage"
    changes = {"diubah": ["10", "4"], "disisipkan": ["27A", "27B"], "dihapus": ["7"]}
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN MINERAL DAN BATUBARA",
         status="diubah", tanggal_penetapan="2009-01-12", tanggal_pengundangan="2009-01-13",
         tempat_penetapan="Djakarta",
         pejabat_penetapan="PRESIDEN REPUBLIK INDONESIA",
         source_url="https://peraturan.bpk.go.id/Details/38578/uu-no-4-tahun-2009",
         relationships=_relations(amended_by=["uu_3_2020"]))
    _law(data, "uu_3_2020", AMENDING, tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 4 TAHUN 2009",
         tanggal_penetapan="2020-06-10", tanggal_berlaku="2020-06-10",
         relationships=_relations(amends=[{"id": "uu_4_2009", "order": 1, "changes": changes}]))
    _law(data, "uu_9_2010", None, tentang="PERTANIAN", pdf_quality="scan")
    _law(data, "perppu_2_2022", BASE_TEXT, tentang="CIPTA KERJA", status="tidak_berlaku",
         tanggal_penetapan="2022-12-30", relationships=_relations(enacted_by=["uu_6_2023"]))
    _law(data, "uu_6_2023", None, tentang="PENETAPAN PERATURAN PEMERINTAH PENGGANTI "
         "UNDANG-UNDANG NOMOR 2 TAHUN 2022 TENTANG CIPTA KERJA MENJADI UNDANG-UNDANG",
         tanggal_penetapan="2023-03-31", relationships=_relations(enacts=["perppu_2_2022"]))
    build_history(data)
    search = SearchRecords()
    export_laws(Laws(data), out, search)
    return out, search


@pytest.fixture
def stage(exported):
    return exported[0]


def _read(stage: Path, number: int, year: int, jenis: str = "uu") -> dict:
    return json.loads(
        (stage / "laws" / jenis / str(number) / str(year) / "index.json").read_text())


def _texts(nodes: list[dict]) -> list[str]:
    return [t for n in nodes for t in ([n["text"]] if n["tag"] == "p" else _texts(n["children"]))]


def test_one_file_per_law_and_no_scratch_folder_left(stage):
    assert sorted(p.parent.relative_to(stage / "laws").as_posix()
                  for p in (stage / "laws").rglob("index.json")) == [
        "perppu/2/2022", "uu/3/2020", "uu/4/2009", "uu/6/2023", "uu/9/2010"]
    assert [p.name for p in stage.iterdir()] == ["laws"]


def test_an_amended_law_lists_what_changed_it_and_where(stage):
    law = _read(stage, 4, 2009)

    assert (law["title"], law["subject"], law["statusLabel"]) == (
        "Undang-Undang Nomor 4 Tahun 2009", "Pertambangan Mineral dan Batubara", "Diubah")
    assert (law["cite"], law["date"], law["promulgated"], law["place"], law["sourceName"]) == (
        "UU 4/2009", "2009-01-12", "2009-01-13", "Djakarta", "JDIH BPK")
    assert law["amendmentCount"] == 1 and law["pasalCount"] == 4
    assert law["family"]["name"] == "Pertambangan Mineral dan Batubara"
    assert [v["label"] for v in law["family"]["versions"]] == ["Teks asli", "Setelah UU 3/2020"]
    assert law["family"]["comparable"] is True
    assert "archive" not in law and "shortName" not in law and "missingText" not in law


def test_pasal_notes_list_integer_numbers_first_and_link_only_pasal_that_can_be_compared(stage):
    notes = _read(stage, 4, 2009)["notes"]

    assert list(notes) == ["4", "7", "10"]
    assert notes["4"] == [{"label": "UU 3/2020", "href": "/uu/3/2020/", "by": "uu_3_2020"}]
    assert "by" in notes["7"][0] and "by" not in notes["10"][0]


def test_the_amending_law_knows_its_place_and_its_target(stage):
    law = _read(stage, 3, 2020)

    assert law["family"]["role"] == "Perubahan pertama"
    assert law["family"]["comparable"] is False
    assert law["relations"] == [{
        "verb": "mengubah", "count": 5, "history": True,
        "label": "UU 4/2009 tentang Pertambangan Mineral dan Batubara", "href": "/uu/4/2009/"}]
    assert [v["made"] for v in law["family"]["versions"]] == [False, True]
    assert [v.get("compareId") for v in law["family"]["versions"]] == ["uu_4_2009", "uu_3_2020"]
    assert all("compareId" not in v for v in _read(stage, 4, 2009)["family"]["versions"])


def test_a_law_that_enacts_a_perppu_made_the_version_the_perppu_made(tmp_path):
    """2026-12-16: UU 2/2015 made version ``perppu_2_2014`` of UU 23/2014; no comparison is
    named after the enacting law."""
    data, out = tmp_path / "data", tmp_path / "stage"
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN MINERAL DAN BATUBARA",
         tanggal_penetapan="2009-01-12", relationships=_relations(amended_by=["perppu_3_2020", "uu_7_2020"]))
    _law(data, "perppu_3_2020", AMENDING, tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 4 TAHUN 2009",
         tanggal_penetapan="2020-06-10", tanggal_berlaku="2020-06-10",
         relationships=_relations(amends=[{"id": "uu_4_2009", "order": 1}],
                                  enacted_by=["uu_7_2020"]))
    _law(data, "uu_7_2020", BASE_TEXT, tentang="PENETAPAN PERATURAN PEMERINTAH PENGGANTI "
         "UNDANG-UNDANG NOMOR 3 TAHUN 2020 MENJADI UNDANG-UNDANG",
         tanggal_penetapan="2020-09-10", relationships=_relations(enacts=["perppu_3_2020"]))
    build_history(data)
    export_laws(Laws(data), out, SearchRecords())

    versions = _read(out, 7, 2020)["family"]["versions"]

    assert [(v["made"], v.get("compareId")) for v in versions] == [
        (False, "uu_4_2009"), (True, "perppu_3_2020")]


def test_old_spelling_is_kept_as_printed(stage):
    text = _read(stage, 4, 2009)["text"]

    assert "Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta pada bulan Nopember." \
        in _texts(text["body"])
    assert [(part["heading"], _texts([part])) for part in text["penjelasan"]] == [
        ("PENDJELASAN", ["Cukup djelas."])]


def test_a_pasal_printed_twice_with_one_number_has_one_anchor(stage):
    text = _read(stage, 4, 2009)["text"]
    chapter = text["body"][0]

    assert [a["num"] for a in chapter["children"]] == ["4", "7", "7", "27A"]
    assert text["anchors"] == {
        "chp_I__art_4": "pasal-4", "chp_I__art_7": "pasal-7", "chp_I__art_27A": "pasal-27a"}


def test_a_law_without_text_says_why_and_has_no_text(stage):
    law = _read(stage, 9, 2010)

    assert law["text"] is None
    assert law["missingText"] == "ocr"
    assert "pasalCount" not in law and "family" not in law
    assert law["notes"] == {} and law["relations"] == []


def test_a_perppu_has_a_page_under_its_own_jenis(stage):
    law = _read(stage, 2, 2022, "perppu")

    assert (law["path"], law["cite"], law["title"], law["statusLabel"]) == (
        "/perppu/2/2022/", "Perppu 2/2022",
        "Peraturan Pemerintah Pengganti Undang-Undang Nomor 2 Tahun 2022", "Tidak berlaku")
    assert law["text"] is not None and law["pasalCount"] == 4


def test_a_perppu_and_the_law_that_enacted_it_link_each_other(stage):
    perppu, uu = _read(stage, 2, 2022, "perppu"), _read(stage, 6, 2023)

    assert [(r["verb"], r["href"]) for r in perppu["relations"]] == [
        ("ditetapkan menjadi undang-undang dengan", "/uu/6/2023/")]
    assert [(r["verb"], r["href"]) for r in uu["relations"]] == [
        ("menetapkan menjadi undang-undang", "/perppu/2/2022/")]


def test_the_search_records_of_a_perppu_are_filtered_by_its_jenis(exported):
    jenis = {record.url.split("/")[1]: record.filters["jenis"] for record in exported[1]}

    assert jenis == {"uu": ["uu"], "perppu": ["perppu"]}


UUD_TEXT = """PREFACE
  UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945

BODY
  ART 1 -
    Negara Indonesia ialah Negara Kesatuan, jang berbentuk Republik.
"""


def test_the_uud_and_its_amendments_have_pages_under_their_printed_names(tmp_path):
    data, out = tmp_path / "data", tmp_path / "stage"
    folder = data / "peraturan" / "uud" / "1945" / "uud_1945"
    folder.mkdir(parents=True)
    (folder / "uud_1945_1945.txt").write_text(UUD_TEXT, encoding="utf-8")
    record = make_record("uud_0_1945", id="uud_1945", akn="/akn/id/act/1945/uud", number=None,
                         title="Undang-Undang Dasar Negara Republik Indonesia Tahun 1945",
                         versions=[{**make_version("uud_1945", "1945"), "date": None}],
                         relationships=_relations(amended_by=["uud-perubahan_3_2001"]))
    (folder / "uud_1945.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))
    _law(data, "uud-perubahan_3_2001", None, tanggal_penetapan="2001-11-09",
         title="Perubahan Ketiga Undang-Undang Dasar Negara Republik Indonesia Tahun 1945",
         relationships=_relations(amends=[{"id": "uud_1945", "order": 3}]))
    build_history(data)
    export_laws(Laws(data), out, SearchRecords())
    export_catalog(Laws(data), data, out)

    uud = json.loads((out / "laws" / "uud" / "1945" / "index.json").read_text())
    catalog = json.loads((out / "law-catalog.json").read_text())
    amendment = _read(out, 3, 2001, "uud-perubahan")
    assert (uud["path"], uud["cite"], uud["title"]) == (
        "/uud/1945/", "UUD 1945", "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945")
    assert (amendment["path"], amendment["cite"], amendment["title"]) == (
        "/uud-perubahan/3/2001/", "Perubahan Ketiga UUD 1945",
        "Perubahan Ketiga Undang-Undang Dasar Negara Republik Indonesia Tahun 1945")
    # 2026-12-19: the catalog looked for pages three folders deep, missed uud/1945/, took the
    # release for incomplete and listed no collection at all.
    assert {(entry["u"], entry["n"], entry["t"]) for entry in catalog["laws"]} == {
        ("/uud/1945/", "", uud["title"]), ("/uud-perubahan/3/2001/", "3", amendment["title"])}
