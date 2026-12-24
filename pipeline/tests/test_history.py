"""The versions of an amended law and its changes (hukum_rapih.history, decision 0010)."""

from pathlib import Path

import yaml
from recfactory import make_record, make_version
from test_amendments import AMENDING

from hukum_rapih.history import build, history_of, took_effect, undone_by

BASE_TEXT = """BODY
  ART 4 -
    Mineral dikuasai negara.

  ART 7 -
    Izin diberikan oleh menteri.
"""


def _law(root: Path, rid: str, rel: dict, text: str | None = None, **over) -> None:
    year = rid.split("_")[2]
    d = root / "peraturan" / "uu" / year / rid
    d.mkdir(parents=True, exist_ok=True)
    versions = []
    if text is not None:
        (d / f"{rid}_{year}-01-01.txt").write_text(text)
        versions = [make_version(rid, f"{year}-01-01")]
    relationships = {"amends": [], "amended_by": [], "revokes": [], "revoked_by": [], **rel}
    rec = make_record(rid, relationships=relationships, versions=versions, **over)
    (d / f"{rid}.yaml").write_text(yaml.safe_dump(rec))


def _setup(root: Path, order: int = 1, amending_text: str = AMENDING) -> None:
    _law(root, "uu_4_2009", {"amended_by": ["uu_3_2020"]}, BASE_TEXT,
         tanggal_penetapan="2009-01-12")
    _law(root, "uu_3_2020", {"amends": [{"id": "uu_4_2009", "order": order}]}, amending_text,
         tanggal_penetapan="2020-06-10", tanggal_berlaku="2020-06-10")


def _history(root: Path) -> dict:
    build(root)
    return yaml.safe_load((root / "peraturan/uu/2009/uu_4_2009/uu_4_2009.yaml").read_text())["history"]


def test_points_and_changes(tmp_path):
    _setup(tmp_path)
    h = _history(tmp_path)
    asli, merged = h["points"]
    assert (asli["id"], asli["kind"], asli["date_basis"]) == ("uu_4_2009_2009-01-01", "asli", "tanggal_penetapan")
    # dated by when the amendment took effect (docs/NAMING.md), the best date the record has
    assert (merged["id"], merged["kind"], merged["date_basis"]) == ("uu_4_2009_2020-06-10", "gabungan", "tanggal_berlaku")
    assert merged["after"] == ["uu_3_2020"] and merged["counts"] == {"diubah": 1, "disisipkan": 2, "dihapus": 1}
    assert [(c["pasal"], c["type"], c["instruction"], c["wording"]) for c in h["changes"]] == [
        ("4", "diubah", 1, "read"), ("7", "dihapus", 2, "none"),
        ("27A", "disisipkan", 3, "read"), ("27B", "disisipkan", 3, "read")]
    # instruction 4 only changes the Penjelasan: recorded, but the pasal text is still complete
    assert [(n["instruction"], n["affects_wording"]) for n in merged["not_applied"]] == [(4, False)]
    assert merged["complete"] is True


def test_missing_earlier_amendment_makes_it_incomplete(tmp_path):
    _setup(tmp_path, order=2)              # "perubahan kedua", but we have no first amendment
    merged = _history(tmp_path)["points"][1]
    assert merged["missing_before"] == 1 and merged["complete"] is False


def test_unapplied_pasal_instruction_makes_it_incomplete(tmp_path):
    text = AMENDING.replace("POINT 4.\n      Ketentuan Pasal 5 tetap dengan perubahan penjelasan ayat (1) "
                            "sehingga penjelasan Pasal 5 menjadi sebagaimana ditetapkan dalam penjelasan.",
                            "POINT 4.\n      Ketentuan huruf d diubah.")
    _setup(tmp_path, amending_text=text)
    merged = _history(tmp_path)["points"][1]
    assert merged["not_applied"][0]["affects_wording"] is True
    assert merged["complete"] is False


def test_only_amended_laws_get_a_history_and_it_is_idempotent(tmp_path):
    _setup(tmp_path)
    _law(tmp_path, "uu_1_2001", {}, BASE_TEXT)
    assert build(tmp_path)["with_history"] == 1
    assert "history" not in yaml.safe_load((tmp_path / "peraturan/uu/2001/uu_1_2001/uu_1_2001.yaml").read_text())
    assert build(tmp_path)["updated"] == 0


PENETAPAN = """BODY
  ART 1 -
    Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2016 ditetapkan menjadi Undang-Undang.

  ART 2 -
    Undang-Undang ini mulai berlaku pada tanggal diundangkan.
"""


def test_the_law_that_enacts_an_amending_perppu_joins_its_point(tmp_path):   # UU 17/2016
    # 2026-12-15: UU 2/2015, enacting Perppu 2/2014, was a second "perubahan kedua" of UU 23/2014
    _law(tmp_path, "uu_4_2009", {"amended_by": ["perppu_1_2016", "uu_17_2016"]}, BASE_TEXT)
    _law(tmp_path, "perppu_1_2016", {"amends": [{"id": "uu_4_2009"}]}, AMENDING,
         tanggal_penetapan="2016-05-25")
    _law(tmp_path, "uu_17_2016", {"amends": [{"id": "uu_4_2009"}], "enacts": ["perppu_1_2016"]}, PENETAPAN,
         tanggal_penetapan="2016-11-09")
    points = _history(tmp_path)["points"]
    assert len(points) == 2
    assert (points[1]["after"], points[1]["order"]) == (["perppu_1_2016", "uu_17_2016"], 1)
    assert points[1]["complete"] is True


def test_what_changes_or_adds_inserts_a_pasal_the_text_does_not_have(tmp_path):   # UU 4/1978, the UUD
    def kinds(verb: str) -> list[tuple[str, str]]:
        _setup(tmp_path / verb, amending_text=AMENDING.replace(
            "Ketentuan Pasal 4 diubah sehingga berbunyi sebagai berikut: Pasal 4",
            f"Ketentuan Pasal 6A {verb} sehingga berbunyi sebagai berikut: Pasal 6A"))
        return [(c["pasal"], c["type"]) for c in _history(tmp_path / verb)["changes"]][:1]
    assert kinds("diubah dan ditambah") == [("6A", "disisipkan")]
    assert kinds("diubah") == [("6A", "diubah")]        # said to be changed: a gap in the text before


def test_history_of_unamended_is_none():
    assert history_of({"id": "uu_1_2001", "relationships": {"amended_by": []}}, {}, {}) is None


def _struck(law_id: str, *revives: str, date: str | None = "2014-02-13") -> dict:
    return {"putusan": "1/PUU-XII/2014", "url": "https://example.org/p.pdf", "amar": None, "date": date,
            "parts": [{"kind": "whole_law", "target": law_id}, *({"kind": "revives", "target": t} for t in revives)]}


def _struck_family(root: Path, **ruling) -> dict:
    """As UU 24/2003: Perppu 1/2013 amended it, UU 4/2014 enacted the Perppu, MK struck UU 4/2014 down
    and said UU 24/2003 applies again as before the Perppu; UU 7/2020 then amended it."""
    _law(root, "uu_4_2009", {"amended_by": ["perppu_1_2013", "uu_4_2014", "uu_7_2020"]}, BASE_TEXT)
    _law(root, "perppu_1_2013", {"amends": [{"id": "uu_4_2009"}]}, AMENDING, tanggal_penetapan="2013-10-17")
    _law(root, "uu_4_2014", {"amends": [{"id": "uu_4_2009"}], "enacts": ["perppu_1_2013"]}, PENETAPAN,
         tanggal_penetapan="2014-01-15", uji_materi=[_struck("uu_4_2014", "uu_4_2009", **ruling)])
    _law(root, "uu_7_2020", {"amends": [{"id": "uu_4_2009"}]}, AMENDING, tanggal_penetapan="2020-09-29")
    return _history(root)


def test_a_ruling_that_undoes_an_amendment_is_a_point_of_its_own(tmp_path):
    points = _struck_family(tmp_path)["points"]
    assert [(p["kind"], p["date"]) for p in points[1:]] == [
        ("gabungan", "2013-10-17"), ("putusan", "2014-02-13"), ("gabungan", "2020-09-29")]
    assert (points[2]["putusan"], points[2]["undoes"]) == (["1/PUU-XII/2014"], ["perppu_1_2013", "uu_4_2014"])
    assert undone_by(points[:2]) == set() and undone_by(points) == {"perppu_1_2013", "uu_4_2014"}


def test_an_undated_ruling_undoes_nothing(tmp_path):
    assert [p["kind"] for p in _struck_family(tmp_path, date=None)["points"]] == ["asli", "gabungan", "gabungan"]


def test_a_date_of_force_years_after_the_promulgation_the_text_names_is_a_typing_error():   # UU 51/2009
    rec = {"tanggal_berlaku": "2017-10-29", "tanggal_pengundangan": "2009-10-29"}
    on_promulgation = "Undang-Undang ini mulai berlaku pada tanggal diundangkan."
    assert took_effect(rec, on_promulgation) == ("2009-10-29", "tanggal_pengundangan")
    assert took_effect(rec, "mulai berlaku pada tanggal 29 Oktober 2017") == ("2017-10-29", "tanggal_berlaku")
    backdated = {**rec, "tanggal_berlaku": "2009-01-01"}         # in force with retroactive effect
    assert took_effect(backdated, on_promulgation) == ("2009-01-01", "tanggal_berlaku")
