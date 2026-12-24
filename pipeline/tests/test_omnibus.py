"""The laws an omnibus law names as changed (hukum_rapih.omnibus, decision 0083)."""

from hukum_rapih.omnibus import opens, relations, targets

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
    assert opens(TEXT, "17", "Nomor 26 Tahun 2007")
    assert not opens(TEXT, "18", "Nomor 27 Tahun 2007")      # run into the point before it
