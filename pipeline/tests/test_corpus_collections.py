"""The records of a collection, as ``hukum-rapih export-corpus`` writes them to
``collections/<slug>/`` (hukum_rapih.corpus.collection_export)."""

import json
from pathlib import Path

import pytest
import yaml
from recfactory import make_record, make_version
from test_amendments import AMENDING

from hukum_rapih.corpus.collection_export import export_collections
from hukum_rapih.corpus.laws import Laws
from hukum_rapih.corpus.write import UNDEFINED
from hukum_rapih.history import build as build_history

BASE_TEXT = """PREFACE
  UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 4 TAHUN 2009

BODY
  CHAPTER I - KETENTUAN UMUM
    ART 4 -
      PARA (1)
        Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta.

      PARA (2)
        Penguasaan diselenggarakan oleh Pemerintah.

    ART 7 -
      Izin diberikan oleh menteri.
"""
# an amending law whose fourth instruction changes the wording of a pasal it does not name
UNAPPLIED = AMENDING.replace(
    "POINT 4.\n      Ketentuan Pasal 5 tetap dengan perubahan penjelasan ayat (1) sehingga "
    "penjelasan Pasal 5 menjadi sebagaimana ditetapkan dalam penjelasan.",
    "POINT 4.\n      Ketentuan huruf d diubah.")
CHANGES = {"diubah": ["4"], "disisipkan": ["27A", "27B"], "dihapus": ["7"]}


def _law(root: Path, law_id: str, text: str | None, **over) -> None:
    year = law_id.split("_")[2]
    folder = root / "peraturan" / "uu" / year / law_id
    folder.mkdir(parents=True)
    versions = []
    if text is not None:
        (folder / f"{law_id}_{year}-01-01.txt").write_text(text, encoding="utf-8")
        versions = [make_version(law_id, f"{year}-01-01", pasal_count=2)]
    relationships = {"amends": [], "amended_by": [], "revokes": [], "revoked_by": [],
                     **over.pop("relationships", {})}
    record = make_record(law_id, versions=versions, relationships=relationships, **over)
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


def _export(data: Path, out: Path) -> Path:
    build_history(data)
    export_collections(Laws(data), out)
    return out / "collections"


def _read(folder: Path, name: str) -> dict:
    return json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))


def _amended_family(root: Path, amending_text: str, order: int) -> None:
    _law(root, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN MINERAL DAN BATUBARA",
         status="diubah", tanggal_penetapan="2009-01-12",
         relationships={"amended_by": ["uu_3_2020"]})
    _law(root, "uu_3_2020", amending_text, tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 4 TAHUN 2009",
         tanggal_penetapan="2020-06-10", tanggal_berlaku="2020-06-10",
         relationships={"amends": [{"id": "uu_4_2009", "order": order, "changes": CHANGES}]})


@pytest.fixture
def merged(tmp_path):
    """A named collection: a law and the one law that amends it, whose text we can read."""
    data = tmp_path / "data"
    _amended_family(data, AMENDING, order=1)
    (data / "topik").mkdir()
    (data / "topik" / "tambang.yaml").write_text(
        yaml.safe_dump({"slug": "uu-tambang", "name": "UU Tambang", "law": "uu_4_2009"}))
    return _export(data, tmp_path / "out") / "uu-tambang"


def test_a_collection_with_a_text_has_the_merged_text_as_latest(merged):
    assert sorted(p.name for p in merged.iterdir()) == [
        "comparisons", "latest.json", "perubahan.json"]
    assert sorted(p.name for p in (merged / "comparisons").iterdir()) == [
        "index.json", "uu_4_2009...uu_3_2020.json"]
    record = _read(merged, "latest")
    assert (record["date"], record["title"], record["baseTitle"]) == (
        "2020-06-10", "UU Tambang", "Undang-Undang Nomor 4 Tahun 2009")
    assert record["status"] == {"key": "diubah", "label": "Diubah"}
    assert record["amended"] == 1
    assert record["amendments"] == [{"label": "UU 3/2020", "href": "/uu/3/2020/"}]
    assert record["amendedBy"] == [{"label": "UU 3/2020", "href": "/uu/3/2020/"}]
    assert [(v["label"], v["href"], v["inForce"]) for v in record["versions"]] == [
        ("Teks asli", "/uu/4/2009/", False), ("Setelah UU 3/2020", "/koleksi/uu-tambang/", True)]
    assert [v["ids"] for v in record["versions"]] == [["uu_4_2009"], ["uu_3_2020"]]
    assert record["incomplete"] is False and record["unreadable"] == []


def test_the_merged_text_applies_each_change_and_marks_it(merged):
    record = _read(merged, "latest")
    chapter = record["text"]["body"][0]
    articles = {a["num"]: a for a in chapter["children"]}
    assert list(articles) == ["4", "7", "27A", "27B"]               # new pasal follow the last one
    assert articles["27A"]["eId"] == "chp_I__art_27A"
    assert articles["4"]["children"][0]["children"][0]["text"] == "Mineral dikuasai oleh negara."
    assert articles["7"]["children"] == []                             # deleted: the heading stays
    assert record["text"]["anchors"] == {
        "chp_I__art_4": "pasal-4", "chp_I__art_7": "pasal-7",
        "chp_I__art_27A": "pasal-27a", "chp_I__art_27B": "pasal-27b"}
    assert {num: [n["kind"] for n in notes] for num, notes in record["notes"].items()} == {
        "4": ["diubah"], "7": ["dihapus"], "27A": ["disisipkan"], "27B": ["disisipkan"]}
    assert record["notes"]["4"] == [{"kind": "diubah", "label": "UU 3/2020",
                                     "href": "/uu/3/2020/", "by": "uu_3_2020"}]


def test_the_original_wording_is_kept_as_printed_beside_each_amendment(merged):
    data = _read(merged, "perubahan")
    assert [(v["id"], v["label"], v["cite"], v["date"], v["gap"]) for v in data["versions"]] == [
        ("uu_4_2009", "Teks asli (2009)", "UU 4/2009", "2009-01-12", 0),
        ("uu_3_2020", "UU 3/2020", "UU 3/2020", "2020-06-10", 0)]
    by_pasal = dict(data["pasal"])
    assert list(by_pasal) == ["4", "7", "27A", "27B"]
    # [version, how the pasal reads there]; a line is [number, text, indent]
    assert by_pasal["4"][0] == [0, [
        ["(1)", "Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta.", 0],
        ["(2)", "Penguasaan diselenggarakan oleh Pemerintah.", 0]]]
    assert by_pasal["4"][1][1][0] == ["(1)", "Mineral dikuasai oleh negara.", 0]
    assert by_pasal["7"] == [[0, [[None, "Izin diberikan oleh menteri.", 0]]], [1, "d"]]
    assert by_pasal["27A"] == [[0, None], [1, [[None, "Setiap orang wajib.", 0]]]]


ONE_AYAT = """BODY
  ART I -
    Beberapa ketentuan dalam Undang-Undang Nomor 4 Tahun 2009 diubah sebagai berikut:

    POINT 1.
      Ketentuan Pasal 4 ayat (2) diubah sehingga berbunyi sebagai berikut: Pasal 4 (2) Penguasaan diselenggarakan oleh Pemerintah Pusat.

  ART II -
    Undang-Undang ini mulai berlaku pada tanggal diundangkan.
"""


def test_a_change_of_one_ayat_keeps_the_others(tmp_path):          # Perppu 5/2008: Pasal 37A ayat (1)
    data = tmp_path / "data"
    _amended_family(data, ONE_AYAT, order=1)
    (data / "topik").mkdir()
    (data / "topik" / "tambang.yaml").write_text(
        yaml.safe_dump({"slug": "uu-tambang", "name": "UU Tambang", "law": "uu_4_2009"}))
    merged = _export(data, tmp_path / "out") / "uu-tambang"
    pasal_4 = _read(merged, "latest")["text"]["body"][0]["children"][0]
    assert [(a["num"], a["children"][0]["text"]) for a in pasal_4["children"]] == [
        ("(1)", "Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta."),
        ("(2)", "Penguasaan diselenggarakan oleh Pemerintah Pusat.")]
    assert dict(_read(merged, "perubahan")["pasal"])["4"][1][1] == [
        ["(1)", "Mineral dikuasai oleh Negara, jang ditetapkan di Djakarta.", 0],
        ["(2)", "Penguasaan diselenggarakan oleh Pemerintah Pusat.", 0]]


def test_a_missing_amendment_and_an_unapplied_instruction_leave_the_collection_incomplete(tmp_path):
    data = tmp_path / "data"
    _amended_family(data, UNAPPLIED, order=2)                  # "perubahan kedua": no first one
    folder = _export(data, tmp_path / "out") / "pertambangan-mineral-dan-batubara"
    record = _read(folder, "latest")
    assert record["incomplete"] is True and record["missing"] == 1
    assert [(v["label"], v["sub"], v["missing"]) for v in record["versions"]][1] == (
        "Perubahan pertama", "belum tersedia di sini", True)
    assert [v["ids"] for v in record["versions"]] == [["uu_4_2009"], [], ["uu_3_2020"]]
    assert record["unapplied"] == [{"label": "UU 3/2020", "href": "/uu/3/2020/", "whole": False}]
    assert _read(folder, "perubahan")["versions"][1]["gap"] == 1


def test_a_collection_without_a_text_is_a_timeline(tmp_path):
    data = tmp_path / "data"
    _law(data, "uu_5_2000", None, tentang="CIPTA KERJA", tanggal_penetapan="2000-03-01",
         status="dicabut",
         relationships={"amended_by": ["uu_6_2010"], "revoked_by": ["uu_99_2020"]})
    _law(data, "uu_6_2010", None, tentang="PERUBAHAN KEDUA", tanggal_penetapan="2010-05-02",
         relationships={"amends": [{"id": "uu_5_2000", "order": 2,
                                    "changes": {"diubah": ["3"], "dihapus": ["9"]}}]})
    folder = _export(data, tmp_path / "out") / "cipta-kerja"
    assert [p.name for p in folder.iterdir()] == ["timeline.json"]
    record = _read(folder, "timeline")
    assert (record["count"], record["amended"], record["detailed"]) == (2, 2, False)
    assert record["status"] == {"key": "dicabut", "label": "Dicabut"}
    kinds = [(e["kind"], e["dotted"]) for e in record["events"]]
    assert kinds == [("pokok", True), ("tidak-tersedia", True), ("perubahan", True),
                     ("tidak-tersedia", True)]
    base, gap, amendment, revoker = record["events"]
    assert base["role"] == "Undang-undang pokok" and base["noText"] is True
    assert base["status"] == {"key": "dicabut", "label": "Dicabut"}
    assert gap["what"] == "Perubahan pertama" and "UU Cipta Kerja" in gap["why"]
    assert amendment["role"] == "Perubahan kedua"
    assert [(g["key"], g["label"], g["items"]) for g in amendment["changes"]] == [
        ("diubah", "Diubah", [{"num": "3"}]), ("dihapus", "Dihapus", [{"num": "9"}])]
    assert "compareHref" not in amendment
    assert (revoker["what"], revoker["id"]) == ("Undang-undang yang mencabut", "UU 99/2020")


def test_every_dated_version_has_its_own_record(tmp_path):
    data = tmp_path / "data"
    second = AMENDING.replace("NOMOR 3 TAHUN 2020", "NOMOR 5 TAHUN 2022").replace(
        "Mineral dikuasai oleh negara.", "Mineral dikuasai oleh negara sepenuhnya.")
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN", tanggal_penetapan="2009-01-12",
         relationships={"amended_by": ["uu_3_2020", "uu_5_2022"]})
    _law(data, "uu_3_2020", AMENDING, tentang="PERUBAHAN", tanggal_penetapan="2020-06-10",
         tanggal_berlaku="2020-06-10",
         relationships={"amends": [{"id": "uu_4_2009", "order": 1, "changes": CHANGES}]})
    _law(data, "uu_5_2022", second, tentang="PERUBAHAN KEDUA", tanggal_penetapan="2022-03-01",
         tanggal_berlaku="2022-03-01",
         relationships={"amends": [{"id": "uu_4_2009", "order": 2, "changes": CHANGES}]})
    folder = _export(data, tmp_path / "out") / "pertambangan"
    assert sorted(p.name for p in folder.iterdir()) == [
        "2020-06-10.json", "comparisons", "latest.json", "perubahan.json"]
    wording = {name: _read(folder, name)["text"]["body"][0]["children"][0]["children"][0][
        "children"][0]["text"] for name in ("2020-06-10", "latest")}
    assert wording == {"2020-06-10": "Mineral dikuasai oleh negara.",
                       "latest": "Mineral dikuasai oleh negara sepenuhnya."}
    assert [(v["label"], v["href"]) for v in _read(folder, "latest")["versions"]] == [
        ("Teks asli", "/uu/4/2009/"), ("Setelah UU 3/2020", "/koleksi/pertambangan/2020-06-10/"),
        ("Setelah UU 5/2022", "/koleksi/pertambangan/")]
    assert [v["id"] for v in _read(folder, "perubahan")["versions"]] == [
        "uu_4_2009", "uu_3_2020", "uu_5_2022"]


def _revoked_family(root: Path, base_amended: bool) -> None:
    """UU 4/2009 (amended by UU 3/2020) revoked by UU 7/2021, which also revoked UU 1/1990."""
    _amended_family(root, AMENDING, order=1)
    record = root / "peraturan" / "uu" / "2009" / "uu_4_2009" / "uu_4_2009.yaml"
    data = yaml.safe_load(record.read_text())
    data["relationships"]["revoked_by"] = ["uu_7_2021"]
    record.write_text(yaml.safe_dump(data, allow_unicode=True))
    amended_by = ["uu_8_2022"] if base_amended else []
    _law(root, "uu_7_2021", BASE_TEXT, tentang="MINERAL DAN BATUBARA", tanggal_penetapan="2021-02-01",
         relationships={"revokes": ["uu_1_1990", "uu_4_2009"], "amended_by": amended_by})
    _law(root, "uu_1_1990", None, tentang="PAJAK", tanggal_penetapan="1990-01-01",
         relationships={"revoked_by": ["uu_7_2021"]})
    if base_amended:
        _law(root, "uu_8_2022", AMENDING, tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 7 TAHUN 2021",
             tanggal_penetapan="2022-03-01", tanggal_berlaku="2022-03-01",
             relationships={"amends": [{"id": "uu_7_2021", "order": 1, "changes": CHANGES}]})


def test_a_revoked_law_keeps_its_own_collection_and_versions(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    collections = _export(tmp_path / "data", tmp_path / "out")
    assert sorted(p.name for p in collections.iterdir()) == [
        "mineral-dan-batubara", "pertambangan-mineral-dan-batubara"]
    earlier = _read(collections / "pertambangan-mineral-dan-batubara", "latest")
    assert earlier["base"]["href"] == "/uu/4/2009/"
    assert [(v["label"], v["href"]) for v in earlier["versions"]] == [
        ("Teks asli", "/uu/4/2009/"), ("Setelah UU 3/2020", "/koleksi/pertambangan-mineral-dan-batubara/")]
    later = collections / "mineral-dan-batubara"
    latest = _read(later, "latest")
    assert latest["base"]["href"] == "/uu/7/2021/"
    assert sorted(p.name for p in later.iterdir()) == ["comparisons", "latest.json", "perubahan.json"]


def test_the_strip_of_a_law_that_revoked_another_holds_only_its_own_versions(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    collections = _export(tmp_path / "data", tmp_path / "out")
    latest = _read(collections / "mineral-dan-batubara", "latest")
    assert [(v["label"], v["href"], v["ids"]) for v in latest["versions"]] == [
        ("Teks asli", "/uu/7/2021/", ["uu_7_2021"]),
        ("Setelah UU 8/2022", "/koleksi/mineral-dan-batubara/", ["uu_8_2022"])]
    assert latest["amendedBy"] == [{"label": "UU 8/2022", "href": "/uu/8/2022/"}]


def test_a_law_with_amendments_only_keeps_its_strip(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    collections = _export(tmp_path / "data", tmp_path / "out")
    earlier = _read(collections / "pertambangan-mineral-dan-batubara", "latest")
    assert [(v["label"], v["ids"]) for v in earlier["versions"]] == [
        ("Teks asli", ["uu_4_2009"]), ("Setelah UU 3/2020", ["uu_3_2020"])]


def test_a_law_lists_what_it_revoked_and_what_revoked_it(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    laws = Laws(tmp_path / "data")

    def read(law_id: str) -> dict:
        return laws.reader_law(laws.regulations.get(law_id), None, [])

    later = read("uu_7_2021")
    assert [(r["verb"], r["href"]) for r in later["relations"]] == [
        ("mencabut", "/uu/1/1990/"), ("mencabut", "/uu/4/2009/")]
    assert [link["href"] for link in read("uu_4_2009")["revokedBy"]] == ["/uu/7/2021/"]


def test_a_revoked_law_without_amendments_has_no_strip(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    laws = Laws(tmp_path / "data")
    revoked = laws.reader_law(laws.regulations.get("uu_1_1990"), None, [])
    assert revoked["family"] is UNDEFINED               # the law that revoked it is not its version
    assert [link["href"] for link in revoked["revokedBy"]] == ["/uu/7/2021/"]


def test_a_record_names_a_base_whose_address_carries_it(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    collections = _export(tmp_path / "data", tmp_path / "out")
    laws = Laws(tmp_path / "data")
    for koleksi in laws.collections.all:
        for path in (collections / koleksi.slug).glob("*.json"):
            record = json.loads(path.read_text(encoding="utf-8"))
            if "base" not in record:
                continue
            assert record["base"]["href"] == f"/{koleksi.base.path}"
            own = f"/koleksi/{koleksi.slug}/"
            assert [v["href"] for v in record["versions"] if v["href"].startswith("/koleksi/")] == [
                h for h in (v["href"] for v in record["versions"]) if h.startswith(own)]


def test_a_law_revoked_by_a_later_one_is_still_the_collection_of_its_own_page(tmp_path):
    _revoked_family(tmp_path / "data", base_amended=True)
    collections = Laws(tmp_path / "data").collections
    assert collections.of("uu_4_2009").base.id == "uu_4_2009"
    assert collections.of("uu_7_2021").base.id == "uu_7_2021"


def test_a_base_never_amended_heads_the_collection_with_its_own_text(tmp_path):
    # 2026-12-16: UU 28/2014 on Hak Cipta, never amended, was left out after UU 6/1982
    _revoked_family(tmp_path / "data", base_amended=False)
    collections = _export(tmp_path / "data", tmp_path / "out")
    assert [p.name for p in collections.iterdir()] == ["pertambangan-mineral-dan-batubara"]


# a law that only makes a Perppu a law: it changes no pasal itself
PENETAPAN = """BODY
  ART 1 -
    Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2016 ditetapkan menjadi Undang-Undang.
"""


def _export_named(data: Path, out: Path) -> Path:
    """Export with UU 4/2009 as the base of a named collection; its folder."""
    (data / "topik").mkdir()
    (data / "topik" / "tambang.yaml").write_text(
        yaml.safe_dump({"slug": "uu-tambang", "name": "UU Tambang", "law": "uu_4_2009"}))
    return _export(data, out) / "uu-tambang"


def _compared_ids(collection: Path) -> set[str]:
    return {version["id"] for version in _read(collection / "comparisons", "index")["versions"]}


def _version_ids(collection: Path) -> list[list[str]]:
    return [version["ids"] for version in _read(collection, "latest")["versions"]]


def test_the_law_that_enacts_a_perppu_shares_its_version_and_its_comparison(tmp_path):
    # UU 17/2009 enacts Perppu 1/2009, which amended UU 10/2008
    data = tmp_path / "data"
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN MINERAL DAN BATUBARA",
         tanggal_penetapan="2009-01-12", relationships={"amended_by": ["perppu_1_2016", "uu_17_2016"]})
    _law(data, "perppu_1_2016", AMENDING, tanggal_penetapan="2016-05-25", tanggal_berlaku="2016-05-25",
         relationships={"amends": [{"id": "uu_4_2009", "order": 1, "changes": CHANGES}]})
    _law(data, "uu_17_2016", PENETAPAN, tanggal_penetapan="2016-11-09",
         relationships={"amends": [{"id": "uu_4_2009"}], "enacts": ["perppu_1_2016"]})
    collection = _export_named(data, tmp_path / "out")
    latest = _version_ids(collection)[-1]
    assert latest == ["perppu_1_2016", "uu_17_2016"]
    assert set(latest) & _compared_ids(collection) == {"perppu_1_2016"}


def test_a_law_that_amends_without_readable_instructions_is_not_comparable(tmp_path):
    # no `enacts` relation: its own version, and nothing to compare
    data = tmp_path / "data"
    _amended_family(data, AMENDING, order=1)
    record = data / "peraturan" / "uu" / "2009" / "uu_4_2009" / "uu_4_2009.yaml"
    base = yaml.safe_load(record.read_text())
    base["relationships"]["amended_by"].append("uu_5_2021")
    record.write_text(yaml.safe_dump(base, allow_unicode=True))
    _law(data, "uu_5_2021", PENETAPAN, tanggal_penetapan="2021-03-01",
         relationships={"amends": [{"id": "uu_4_2009", "order": 2}]})
    collection = _export_named(data, tmp_path / "out")
    assert _version_ids(collection)[-2:] == [["uu_3_2020"], ["uu_5_2021"]]
    assert _compared_ids(collection) == {"uu_4_2009", "uu_3_2020"}


def test_a_version_dated_only_by_its_year_has_no_page_of_its_own(tmp_path):
    """The UUD 1945's first two amendments are dated by year only (decision 0027)."""
    data = tmp_path / "data"
    second = AMENDING.replace("NOMOR 3 TAHUN 2020", "NOMOR 5 TAHUN 2022")
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN", tanggal_penetapan="2009-01-12",
         relationships={"amended_by": ["uu_3_2020", "uu_5_2022"]})
    _law(data, "uu_3_2020", AMENDING, tentang="PERUBAHAN",
         relationships={"amends": [{"id": "uu_4_2009", "order": 1, "changes": CHANGES}]})
    _law(data, "uu_5_2022", second, tentang="PERUBAHAN KEDUA", tanggal_penetapan="2022-03-01",
         tanggal_berlaku="2022-03-01",
         relationships={"amends": [{"id": "uu_4_2009", "order": 2, "changes": CHANGES}]})
    folder = _export(data, tmp_path / "out") / "pertambangan"

    versions = _read(folder, "latest")["versions"]
    assert [(v["label"], v["date"], v.get("href")) for v in versions] == [
        ("Teks asli", "2009-01-12", "/uu/4/2009/"), ("Setelah UU 3/2020", "2020", None),
        ("Setelah UU 5/2022", "2022-03-01", "/koleksi/pertambangan/")]
    assert "2020.json" not in {p.name for p in folder.iterdir()}


def test_a_ruling_that_undid_an_amendment_gives_the_text_before_it(tmp_path):
    """Decision 0082, as UU 24/2003: UU 3/2020 amends UU 4/2009 and is struck down in 2021."""
    data = tmp_path / "data"
    _amended_family(data, AMENDING, order=1)
    path = data / "peraturan" / "uu" / "2020" / "uu_3_2020" / "uu_3_2020.yaml"
    record = yaml.safe_load(path.read_text())
    record["uji_materi"] = [{
        "putusan": "1/PUU-XIX/2021", "url": "https://example.org/p.pdf", "amar": None, "date": "2021-05-04",
        "parts": [{"kind": "whole_law", "target": "uu_3_2020"}, {"kind": "revives", "target": "uu_4_2009"}]}]
    path.write_text(yaml.safe_dump(record, allow_unicode=True))
    folder = _export(data, tmp_path / "out") / "pertambangan-mineral-dan-batubara"
    latest = _read(folder, "latest")
    assert latest["versions"][-1]["label"] == "Setelah Putusan MK 1/PUU-XIX/2021"
    assert latest["notes"] == {}                                   # no change counts any more
    assert "4" in _read(folder, "2020-06-10")["notes"]
    ruling = "uu_4_2009_2021-05-04"
    assert [v["id"] for v in _read(folder, "perubahan")["versions"]] == ["uu_4_2009", "uu_3_2020", ruling]
    compared = json.loads((folder / "comparisons" / f"uu_4_2009...{ruling}.json").read_text())
    assert compared["pasal"] == []                                 # the text as enacted again


def test_a_law_whose_subject_is_only_dashes_has_a_collection_named_by_its_number(tmp_path):   # UU 15/1950
    data = tmp_path / "data"
    _amended_family(data, AMENDING, order=1)
    path = data / "peraturan" / "uu" / "2009" / "uu_4_2009" / "uu_4_2009.yaml"
    path.write_text(yaml.safe_dump({**yaml.safe_load(path.read_text()), "tentang": "----------------------"}))
    koleksi = Laws(data).collections.of("uu_4_2009")
    assert (koleksi.slug, koleksi.name) == ("uu-4-2009", "Undang-Undang Nomor 4 Tahun 2009")


def test_a_later_version_still_lacks_what_an_earlier_amendment_did_not_give(tmp_path):     # UUD 1945
    data = tmp_path / "data"
    _law(data, "uu_4_2009", BASE_TEXT, tentang="PERTAMBANGAN", tanggal_penetapan="2009-01-12",
         relationships={"amended_by": ["uu_5_2015", "uu_3_2020"]})
    _law(data, "uu_5_2015", None, tentang="PERUBAHAN PERTAMA", tanggal_penetapan="2015-05-02",
         relationships={"amends": [{"id": "uu_4_2009", "order": 1}]})
    _law(data, "uu_3_2020", AMENDING, tentang="PERUBAHAN KEDUA", tanggal_penetapan="2020-06-10",
         relationships={"amends": [{"id": "uu_4_2009", "order": 2, "changes": CHANGES}]})
    record = _read(_export(data, tmp_path / "out") / "pertambangan", "latest")
    assert record["incomplete"] is True
    assert record["unapplied"] == [{"label": "UU 5/2015", "href": "/uu/5/2015/", "whole": True}]


UUD_BASE = """PREFACE
  UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945

BODY
  ART 3 -
    PARA (1)
      Satu.

    PARA (3)
      Tiga.

    PARA (4)
      Empat.

  ART 25 -
    Hakim.

  ART 25E -
    Wilayah negara.

  ART 37 -
    Perubahan.

  CHAPTER - ATURAN PERALIHAN

    ART I -
      Panitia mengatur.

    ART II -
      Komite nasional.

  CHAPTER - ATURAN TAMBAHAN

    (1) Dalam enam bulan.
"""
UUD_AMENDING = """PREAMBLE
  P. (c) Pengubahan penomoran Pasal 3 ayat (3) dan ayat (4) menjadi Pasal 3 ayat (2) dan ayat (3); Pasal 25E menjadi Pasal 25A. (e) Pengubahan dan/atau penambahan Aturan Peralihan Pasal I; Aturan Tambahan Pasal I Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut.

BODY
  CHAPTER - ATURAN PERALIHAN

    ART I -
      Peraturan yang ada berlaku.

  CHAPTER - ATURAN TAMBAHAN

    ART I -
      Majelis meninjau.
"""


def test_the_last_amendment_of_the_uud_renumbers_and_replaces_its_aturan(tmp_path):       # Perubahan Keempat
    data = tmp_path / "data"
    _law(data, "uu_4_1945", UUD_BASE, tentang="DASAR", tanggal_penetapan="1945-08-18",
         relationships={"amended_by": ["uu_4_2002"]})
    _law(data, "uu_4_2002", UUD_AMENDING, tentang="PERUBAHAN", tanggal_penetapan="2002-08-10",
         relationships={"amends": [{"id": "uu_4_1945", "order": 1}]})
    folder = _export(data, tmp_path / "out") / "dasar"
    record = _read(folder, "latest")
    articles = [(n["num"], n["children"]) for n in record["text"]["body"] if n["tag"] == "article"]
    assert [num for num, _ in articles] == ["3", "25", "25A", "37"]
    assert [ayat["num"] for ayat in articles[0][1]] == ["(1)", "(2)", "(3)"]
    parts = {n["heading"]: [(a["num"], [p["text"] for p in a["children"]]) for a in n["children"]]
             for n in record["text"]["body"] if n["tag"] == "chapter"}
    assert parts == {"ATURAN PERALIHAN": [("I", ["Peraturan yang ada berlaku."]), ("II", [])],
                     "ATURAN TAMBAHAN": [("I", ["Majelis meninjau."])]}
    assert {num: [note["kind"] for note in notes] for num, notes in record["notes"].items()} == {
        "3": ["dinomori"], "25A": ["dinomori"], "II": ["dihapus"],
        "chp_nn_1": ["diubah"], "chp_nn_2": ["diubah"]}          # the two Aturan
    assert record["incomplete"] is False
    [comparison] = [p for p in (folder / "comparisons").glob("*...*.json")]
    rows = {r["num"]: (r["before"], r["after"]) for r in json.loads(comparison.read_text())["pasal"]}
    assert rows == {"3": ("text", "text"), "25A": ("absent", "text"), "25E": ("text", "absent"),
                    "I (Aturan Peralihan)": ("text", "text"), "II (Aturan Peralihan)": ("text", "deleted"),
                    "I (Aturan Tambahan)": ("absent", "text")}


BAB_BASE = """PREFACE
  UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945

BODY
  CHAPTER III - KEKUASAAN

    ART 15 -
      Gelar.

  CHAPTER IV - DEWAN PERTIMBANGAN AGUNG

    ART 16 -
      Susunan dewan.

  CHAPTER X - WARGA NEGARA

    ART 27 -
      Kedudukan.

    ART 28 -
      Berserikat.
"""
BAB_AMENDING = """PREAMBLE
  P. (d) Penghapusan judul Bab IV tentang Dewan Pertimbangan Agung; (e) Pengubahan dan/atau penambahan Pasal 16; Bab X, Pasal 27; Bab XA, Pasal 28A, Pasal 28B Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut.

BODY
  ART 16 -
    Presiden membentuk suatu dewan.

  CHAPTER IV - DEWAN PERTIMBANGAN AGUNG

    Dihapus.

  CHAPTER X - WARGA NEGARA DAN PENDUDUK

    ART 27 -
      Bela negara.

  CHAPTER XA - HAK ASASI MANUSIA

    ART 28A -
      Hak untuk hidup.

    ART 28B -
      Hak membentuk keluarga.
"""


def test_the_bab_headings_of_an_amendment_of_the_uud(tmp_path):            # Perubahan Kedua and Keempat
    data = tmp_path / "data"
    _law(data, "uu_4_1945", BAB_BASE, tentang="DASAR", tanggal_penetapan="1945-08-18",
         relationships={"amended_by": ["uu_4_2002"]})
    _law(data, "uu_4_2002", BAB_AMENDING, tentang="PERUBAHAN", tanggal_penetapan="2002-08-10",
         relationships={"amends": [{"id": "uu_4_1945", "order": 1}]})
    record = _read(_export(data, tmp_path / "out") / "dasar", "latest")
    assert [(n["num"], n["heading"], [a["num"] for a in n["children"]]) for n in record["text"]["body"]] == [
        ("III", "KEKUASAAN", ["15", "16"]), ("IV", "DEWAN PERTIMBANGAN AGUNG", []),
        ("X", "WARGA NEGARA DAN PENDUDUK", ["27", "28"]), ("XA", "HAK ASASI MANUSIA", ["28A", "28B"])]
    assert {name: [note["kind"] for note in notes] for name, notes in record["notes"].items() if "chp" in name} == {
        "chp_IV": ["dihapus"], "chp_X": ["diubah"], "chp_XA": ["disisipkan"]}
    assert record["incomplete"] is False
