"""The laws an omnibus law names as changed (hukum_rapih.omnibus, decision 0083)."""

import json

import pytest
import yaml
from recfactory import make_record, make_version

from hukum_rapih import history
from hukum_rapih import relations as relationships
from hukum_rapih.corpus.collection_export import export_collections
from hukum_rapih.corpus.laws import Laws
from hukum_rapih.omnibus import (
    instructions,
    instructions_for,
    opens,
    relations,
    relations_through,
    targets,
    through,
)

LN = "(Lembaran Negara Republik Indonesia Tahun 2007 Nomor 68, Tambahan Lembaran Negara Republik Indonesia Nomor 4725)"
TEXT = f"""BODY
  CHAPTER III - PENINGKATAN EKOSISTEM INVESTASI

    ART 16 -
      Perubahan ketentuan yang diatur dalam Undang-Undang Nomor 99 Tahun 1999 tentang Contoh meliputi izin.

    ART 17 -
      Beberapa ketentuan dalam Undang-Undang Nomor 26 Tahun 2007 tentang Penataan Ruang {LN} diubah sebagai berikut:

      POINT 1.
        Ketentuan Pasal 1 diubah sehingga berbunyi sebagai berikut: Pasal 1 Dalam Undang-Undang ini:

      POINT 2.
        ketentuan Pasal 5 dihapus. Pasal 18 Untuk memberikan kemudahan bagi Pelaku Usaha, beberapa ketentuan dalam Undang-Undang Nomor 27 Tahun 2007 tentang Pesisir {LN} sebagaimana telah diubah dengan Undang-Undang Nomor 1 Tahun 2014 tentang Perubahan atas Undang-Undang Nomor 27 Tahun 2007 {LN} diubah sebagai berikut:

    ART 75 -
      Ketentuan Pasal 15 Undang-Undang Nomor 2 Tahun 2002 tentang Kepolisian {LN} diubah sehingga berbunyi sebagai berikut:

    ART 103 -
      Di antara Pasal 53 dan Pasal 54 dalam Undang-Undang Nomor 38 Tahun 2004 tentang Jalan {LN} disisipkan 1 (satu) pasal, yakni Pasal 53A sehingga berbunyi sebagai berikut:

ATTACHMENT Penjelasan
  Beberapa ketentuan dalam Undang-Undang Nomor 1 Tahun 1999 tentang Contoh diubah sebagai berikut:
"""


def test_each_lead_in_names_its_target_and_the_pasal_that_changes_it():
    # Perppu 2/2022, Pasal 17, 18, 75, 103; an amender in the chain (UU 1/2014) is no target
    assert [(target, pasal) for target, _, pasal in targets(TEXT)] == [
        ("uu_26_2007", "17"), ("uu_27_2007", "18"), ("uu_2_2002", "75"), ("uu_38_2004", "103")]


def test_a_target_not_held_or_newer_is_only_reported():
    records = {"uu_26_2007": {"year": 2007}, "uu_27_2007": {"year": 2031}, "uu_2_2002": {"year": 2002}}
    found = relations({"id": "perppu_2_2022", "year": 2022}, TEXT, records)
    assert [(r["target"], r["type"], r["at"], r["confidence"]) for r in found] == [
        ("uu_26_2007", "substitution", "Pasal 17", "clean"), ("uu_27_2007", "substitution", "Pasal 18", "reported"),
        ("uu_2_2002", "substitution", "Pasal 75", "clean"), ("uu_38_2004", "substitution", "Pasal 103", "reported")]


def test_one_lead_in_is_no_omnibus_law():
    assert relations({"id": "uu_1_2020", "year": 2020}, TEXT.split("      POINT 2.")[0], {}) == []


def test_only_a_heading_that_opens_the_change_can_be_linked():
    assert opens(TEXT, "17", "26 Tahun 2007")
    assert not opens(TEXT, "18", "27 Tahun 2007")      # run into the point before it


CIPTA_KERJA = f"""BODY
  ART 39 -
    Beberapa ketentuan dalam Undang-Undang Nomor 4 Tahun 2009 tentang Pertambangan {LN} diubah sebagai berikut:

    POINT 1.
      Ketentuan Pasal 2 diubah sehingga berbunyi sebagai berikut: Pasal 2 Izin diberikan Pemerintah Pusat. 2. Ketentuan Pasal 40 diubah sehingga berbunyi sebagai berikut: Pasal 40 Denda.

  PART Kelima - Perseroan Terbatas

    ART 40 -
      Beberapa ketentuan dalam Undang-Undang Nomor 40 Tahun 2007 tentang Perseroan Terbatas {LN} diubah sebagai berikut:

      POINT 1.
        Pasal 2 dihapus. 2. Pasal 41 dihapus. 3. Di antara Pasal 1 dan Pasal 2 disisipkan 1 (satu) pasal, yakni Pasal 1A sehingga berbunyi sebagai berikut: Pasal 1A Perseroan perorangan.

  PART Keenam - Undang-Undang Gangguan

    ART 41 -
      Staatsblad Tahun 1926 Nomor 226 dicabut dan dinyatakan tidak berlaku.
"""


def _read(target: str) -> list[tuple[str, str, str]]:
    return [(p.num, p.kind, p.text) for i in instructions(CIPTA_KERJA, target) for p in i.pasal]


def test_each_target_gets_only_the_changes_made_to_it():
    # both blocks name a pasal numbered as the omnibus law's own next one: 40, then 41
    assert _read("uu_4_2009") == [("2", "diubah", "Izin diberikan Pemerintah Pusat."), ("40", "diubah", "Denda.")]
    assert _read("uu_40_2007") == [("2", "dihapus", ""), ("41", "dihapus", ""),
                                   ("1A", "disisipkan", "Perseroan perorangan.")]
    assert _read("uu_1_1999") == []


def test_a_lead_in_that_is_the_change_itself_is_one_instruction():      # Perppu 2/2022, Pasal 103
    text = TEXT.replace("yakni Pasal 53A sehingga berbunyi sebagai berikut:",
                        "yakni Pasal 53A sehingga berbunyi sebagai berikut: Pasal 53A Jalan khusus.")
    assert [(p.num, p.kind, p.text) for i in instructions(text, "uu_38_2004") for p in i.pasal] == [
        ("53A", "disisipkan", "Jalan khusus.")]


def test_a_lead_in_without_its_colon_still_opens_the_list():              # UU 11/2020, UU 36/2009
    text = CIPTA_KERJA.replace("diubah sebagai berikut:\n\n      POINT 1.", "diubah sebagai berikut\n\n      POINT 1.", 1)
    assert [(p.num, p.kind) for i in instructions(text, "uu_40_2007") for p in i.pasal] == [
        ("2", "dihapus"), ("41", "dihapus"), ("1A", "disisipkan")]


@pytest.mark.parametrize("cited", [        # UU 11/2020, Pasal 25, 63 and 176
    "Beberapa ketentuan dalam Undang-Undang 40 Tahun 2007", "Beberapa ketentuan Undang-Undang Nomor 40 Tahun 2007",
    "Beberapa ketentuan dalam Undang Nomor 40 Tahun 2007"])
def test_a_misprinted_citation_still_names_the_law(cited):
    text = CIPTA_KERJA.replace("Beberapa ketentuan dalam Undang-Undang Nomor 40 Tahun 2007", cited)
    assert [target for target, _, _ in targets(text)] == ["uu_4_2009", "uu_40_2007"]
    assert opens(text, "40", "40 Tahun 2007")


def test_a_lead_in_without_its_verb_still_opens_the_list():                # UU 7/2021, UU 8/1983
    text = CIPTA_KERJA.replace(f"tentang Perseroan Terbatas {LN} diubah sebagai berikut:",
                               f"tentang Perseroan Terbatas {LN}, sebagai berikut:")
    assert [p.num for i in instructions(text, "uu_40_2007") for p in i.pasal] == ["2", "41", "1A"]


def test_a_repealing_pasal_after_a_block_is_not_part_of_it():              # Perppu 2/2022, Pasal 115 and 116
    text = CIPTA_KERJA.replace("Staatsblad Tahun 1926 Nomor 226 dicabut", "Undang-Undang Nomor 3 Tahun 1982 dicabut")
    assert [p.text for i in instructions(text, "uu_40_2007") for p in i.pasal][-1] == "Perseroan perorangan."


def _save(root, law_id: str, text: str, day: str, **over) -> None:
    folder = root / "peraturan" / law_id.split("_")[0] / law_id.split("_")[2] / law_id
    folder.mkdir(parents=True)
    (folder / f"{law_id}_{day}.txt").write_text(text, encoding="utf-8")
    record = make_record(law_id, versions=[make_version(law_id, day)], tanggal_penetapan=day, **over)
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


def _base(name: str) -> str:
    return f"BODY\n  ART 1 -\n    {name}.\n\n  ART 2 -\n    Izin diberikan menteri.\n\n  ART 40 -\n    Pidana.\n"


def test_each_changed_law_gets_a_version_and_a_link_to_the_pasal_that_changed_it(tmp_path):
    data = tmp_path / "data"
    _save(data, "uu_4_2009", _base("Tambang"), "2009-01-12", tentang="PERTAMBANGAN", status="berlaku")
    _save(data, "uu_40_2007", _base("Perseroan"), "2007-08-16", tentang="PERSEROAN TERBATAS", status="berlaku")
    _save(data, "perppu_2_2022", CIPTA_KERJA, "2022-12-30", tentang="CIPTA KERJA", status="berlaku")
    _save(data, "uu_6_2023", "BODY\n  ART 1 -\n    Ditetapkan.\n", "2023-03-31", status="berlaku",
          tentang="PENETAPAN PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 2 TAHUN 2022 TENTANG CIPTA KERJA "
                  "MENJADI UNDANG-UNDANG")
    relationships.build(data)
    history.build(data)
    laws = Laws(data)
    export_collections(laws, tmp_path / "out")

    found = json.loads((tmp_path / "out/collections/perseroan-terbatas/latest.json").read_text())
    assert found["amendments"] == [{"label": "Perppu 2/2022", "href": "/perppu/2/2022/#pasal-40"},
                                   {"label": "UU 6/2023", "href": "/uu/6/2023/"}]
    assert (found["amended"], found["incomplete"], "unread" in found) == (1, False, False)
    assert {num: [note["kind"] for note in notes] for num, notes in found["notes"].items()} == {
        "1A": ["disisipkan"], "2": ["dihapus"], "41": ["dihapus"]}
    # neither the omnibus law nor the law enacting it is a member of one of the laws it changes, or
    # lists these two as if they were all
    assert [laws.collections.of(i) for i in ("perppu_2_2022", "uu_6_2023")] == [None, None]
    assert _listed(laws) == [2, 2]
    _save(data, "uu_1_1999", _base("Contoh"), "1999-01-01", status="berlaku")
    text = CIPTA_KERJA.replace("Staatsblad Tahun 1926 Nomor 226 dicabut dan dinyatakan tidak berlaku.",
                               f"Beberapa ketentuan dalam Undang-Undang Nomor 1 Tahun 1999 tentang Contoh {LN} "
                               "diubah sebagai berikut: 1. Pasal 2 dihapus.")
    (data / "peraturan/perppu/2022/perppu_2_2022/perppu_2_2022_2022-12-30.txt").write_text(text)
    relationships.build(data)
    assert _listed(Laws(data)) == [0, 0]


def test_the_changes_of_a_repealed_omnibus_law_end_where_the_next_one_changes_the_law(tmp_path):
    # UU 11/2020 inserted Pasal 89A into UU 18/2012; Perppu 2/2022 repealed it and has no Pasal 89A
    data = tmp_path / "data"
    _save(data, "uu_4_2009", _base("Tambang"), "2009-01-12", tentang="PERTAMBANGAN", status="berlaku")
    _save(data, "uu_40_2007", _base("Perseroan"), "2007-08-16", tentang="PERSEROAN TERBATAS", status="berlaku")
    earlier = CIPTA_KERJA.replace("Pasal 2 dihapus.", "Pasal 1 dihapus.").replace("1A", "1B")
    _save(data, "uu_11_2020", earlier, "2020-11-02", tentang="CIPTA KERJA", status="tidak_berlaku")
    _save(data, "perppu_2_2022", CIPTA_KERJA + """
    ART 186 -
      Pada saat Peraturan Pemerintah Pengganti Undang-Undang ini mulai berlaku, Undang-Undang Nomor 11 Tahun 2020 tentang Cipta Kerja dicabut dan dinyatakan tidak berlaku.
""", "2022-12-30", tentang="CIPTA KERJA", status="berlaku")
    relationships.build(data)
    history.build(data)
    laws = Laws(data)
    export_collections(laws, tmp_path / "out")

    folder = tmp_path / "out/collections/perseroan-terbatas"
    points = laws.regulations.get("uu_40_2007").history["points"]
    assert [p.get("undoes") for p in points] == [None, None, ["uu_11_2020"]]
    # Pasal 1 has its original text again and no note; 1B is gone from the newest text only
    assert sorted(json.loads((folder / "latest.json").read_text())["notes"]) == ["1A", "2", "41"]
    assert sorted(json.loads((folder / "2020-11-02.json").read_text())["notes"]) == ["1", "1B", "41"]
    compared = dict(json.loads((folder / "perubahan.json").read_text())["pasal"])
    assert compared["1B"] == [[0, None], [1, [[None, "Perseroan perorangan.", 0]]], [2, None]]
    assert compared["1"][-1] == [2, [[None, "Perseroan.", 0]]]


def _listed(laws: Laws) -> list[int]:
    return [len(laws.regulations.listed_amends(laws.regulations.get(i))) for i in ("perppu_2_2022", "uu_6_2023")]


# UU 4/2026 on UU 4/2023: changes to the omnibus law's own pasal, and inside its blocks
SECOND = """BODY
  ART I -
    Beberapa ketentuan dalam Undang-Undang Nomor 6 Tahun 2023 tentang Cipta Kerja diubah sebagai berikut:

    POINT 1.
      Ketentuan Pasal 2 pada angka 1 dalam Pasal 39 diubah sehingga berbunyi sebagai berikut: Pasal 2 Izin diberikan menteri. 2. Di antara angka 1 dan angka 2 dalam Pasal 39 disisipkan 2 (dua) angka, yakni angka 1a dan angka 1b sehingga berbunyi sebagai berikut: 1a. Di antara Pasal 2 dan Pasal 3 disisipkan 1 (satu) pasal, yakni Pasal 2A sehingga berbunyi sebagai berikut: Pasal 2A Pengawasan. 1b. Pasal 5 dihapus. 3. Pasal 41 pada angka 2 dalam Pasal 40 dihapus. 4. Ketentuan Pasal 41 diubah sehingga berbunyi sebagai berikut: Pasal 41 Staatsblad dicabut. 5. Di antara Pasal 41 dan Pasal 42 disisipkan 1 (satu) pasal, yakni Pasal 41A sehingga berbunyi sebagai berikut: Pasal 41A Ketentuan lain diubah sebagai berikut: 1. Ketentuan Pasal 4 diubah sehingga berbunyi sebagai berikut: Pasal 4 Santunan.

  ART II -
    Undang-Undang ini mulai berlaku pada tanggal diundangkan.
"""


def test_a_change_inside_a_block_is_one_of_the_law_the_block_changes():
    changed = {law: [(p.num, p.kind, p.text) for i in found for p in i.pasal]
               for law, found in through(SECOND, CIPTA_KERJA).items()}
    assert changed["uu_4_2009"] == [("2", "diubah", "Izin diberikan menteri."), ("2A", "disisipkan", "Pengawasan."),
                                    ("5", "dihapus", "")]
    assert changed["uu_40_2007"] == [("41", "dihapus", "")]
    # the omnibus law's own pasal, not Pasal 2 and Pasal 4 of the laws quoted in it
    own = instructions_for(SECOND, {"id": "uu_6_2023"}, {"uu_6_2023": CIPTA_KERJA}.get)
    assert [p.num for i in own for p in i.pasal] == ["41", "41A"]
    # its blocks are shown as printed, so its text is not complete
    assert [i.affects_wording for i in own if not i.pasal] == [True, True]


def test_the_laws_changed_inside_a_block_are_recorded():
    records = {"uu_4_2009": {"year": 2009}, "uu_40_2007": {"year": 2007}}
    found = relations_through({"id": "uu_4_2026", "year": 2026}, SECOND, CIPTA_KERJA, records)
    assert [(r["target"], r["at"], r["confidence"]) for r in found] == [
        ("uu_4_2009", "Pasal I", "clean"), ("uu_40_2007", "Pasal I", "clean")]
    assert relations_through({"id": "uu_4_2026", "year": 2026}, SECOND, _base("Biasa"), records) == []


def test_a_law_changed_inside_an_omnibus_law_gets_a_version_from_it(tmp_path):      # UU 4/2026, UU 7/1992
    data = tmp_path / "data"
    _save(data, "uu_4_2009", _base("Tambang"), "2009-01-12", tentang="PERTAMBANGAN", status="berlaku")
    _save(data, "uu_40_2007", _base("Perseroan"), "2007-08-16", tentang="PERSEROAN TERBATAS", status="berlaku")
    _save(data, "uu_6_2023", CIPTA_KERJA, "2023-03-31", tentang="CIPTA KERJA", status="berlaku")
    _save(data, "uu_4_2026", SECOND, "2026-06-17", status="berlaku",
          tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 6 TAHUN 2023 TENTANG CIPTA KERJA")
    relationships.build(data)
    history.build(data)
    laws = Laws(data)
    export_collections(laws, tmp_path / "out")

    entries = laws.regulations.get("uu_4_2026").relationships["amends"]
    assert [(a["id"], a.get("at"), a.get("through")) for a in entries] == [
        ("uu_4_2009", "Pasal I", "uu_6_2023"), ("uu_40_2007", "Pasal I", "uu_6_2023"), ("uu_6_2023", None, None)]
    latest = json.loads((tmp_path / "out/collections/pertambangan/latest.json").read_text())
    assert [a["label"] for a in latest["amendments"]] == ["UU 4/2026"]
    assert {num: [note["kind"] for note in notes] for num, notes in latest["notes"].items()} == {
        "2": ["diubah", "diubah"], "40": ["diubah"], "2A": ["disisipkan"], "5": ["dihapus"]}
    # it amends the omnibus law too, so it belongs to that law's collection
    assert laws.collections.of("uu_4_2026").base.id == "uu_6_2023"


def test_a_law_that_only_enacts_a_perppu_is_changed_in_the_perppus_text(tmp_path):     # UU 1/2015, Perppu 1/2014
    data = tmp_path / "data"
    _save(data, "perppu_1_2014", _base("Pemilihan"), "2014-10-02", tentang="PEMILIHAN", status="berlaku")
    _save(data, "uu_1_2015", "BODY\n  ART 1 -\n    Ditetapkan.\n\n  ART 2 -\n    Mulai berlaku.\n", "2015-02-02",
          tentang="PENETAPAN PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 1 TAHUN 2014 TENTANG PEMILIHAN "
                  "MENJADI UNDANG-UNDANG", status="berlaku")
    _save(data, "uu_8_2015", "BODY\n  ART I -\n    Ketentuan Pasal 2 diubah sehingga berbunyi sebagai berikut: Pasal 2 "
                             "Gubernur dipilih langsung.\n\n  ART II -\n    Mulai berlaku.\n", "2015-03-18",
          tentang="PERUBAHAN ATAS UNDANG-UNDANG NOMOR 1 TAHUN 2015", status="berlaku")
    _pasal_count(data, "perppu_1_2014", 206)
    _pasal_count(data, "uu_1_2015", 2)
    relationships.build(data)
    history.build(data)
    laws = Laws(data)
    export_collections(laws, tmp_path / "out")

    slug = laws.collections.of("uu_1_2015").slug
    latest = json.loads((tmp_path / f"out/collections/{slug}/latest.json").read_text())
    assert (latest["base"]["label"], latest["textOf"], latest["incomplete"]) == ("UU 1/2015", "Perppu 1/2014", False)
    text = json.dumps(latest["text"])
    assert "Gubernur dipilih langsung." in text and "Pemilihan." in text and "Pidana." in text
    assert "Ditetapkan." not in text


def _pasal_count(data, law_id: str, count: int) -> None:
    path = next((data / "peraturan").glob(f"*/*/{law_id}/{law_id}.yaml"))
    record = yaml.safe_load(path.read_text())
    record["versions"][0]["pasal_count"] = count
    path.write_text(yaml.safe_dump(record, allow_unicode=True))
