"""Revocations read from a law's own text (revocations.py, decision 0031)."""

import pytest
from pydantic import ValidationError

from hukum_rapih.records import Relation
from hukum_rapih.revocations import in_text, relations

# The shape of UU 23/2014 Pasal 409: a list, an amendment chain, pasal lists and ranges.
LIST = """\
BODY
  CHAPTER XXVI - KETENTUAN PENUTUP
    ART 409 -
      Pada saat Undang-Undang ini mulai berlaku:

      POINT a.
        Undang-Undang Nomor 5 Tahun 1962 tentang Perusahaan Daerah (Lembaran Negara Republik Indonesia Tahun 1962 Nomor 10);

      POINT b.
        Undang-Undang Nomor 32 Tahun 2004 tentang Pemerintahan Daerah (Lembaran Negara Republik Indonesia Tahun 2004 Nomor 125) sebagaimana telah diubah beberapa kali terakhir dengan Undang-Undang Nomor 12 Tahun 2008 tentang Perubahan Kedua Atas Undang-Undang Nomor 32 Tahun 2004 tentang Pemerintahan Daerah (Lembaran Negara Republik Indonesia Tahun 2008 Nomor 59);

      POINT c.
        Pasal 157, Pasal 158 ayat (2) sampai dengan ayat (9), dan Pasal 159 Undang-Undang Nomor 28 Tahun 2009 tentang Pajak Daerah dan Retribusi Daerah (Lembaran Negara Republik Indonesia Tahun 2009 Nomor 130); dan

      POINT d.
        Pasal 1 angka 4, Pasal 314 sampai dengan Pasal 412 Undang-Undang Nomor 17 Tahun 2014 tentang MPR, DPR, DPD, dan DPRD (Lembaran Negara Republik Indonesia Tahun 2014 Nomor 182), dicabut dan dinyatakan tidak berlaku.

    ART 410 -
      Undang-Undang ini mulai berlaku pada tanggal diundangkan.
"""


def targets(bluebell: str) -> list[tuple]:
    return [(f.target, f.pasal, f.scope, f.said.at) for f in in_text(bluebell)]


def test_a_list_gives_each_law_and_the_pasal_named_but_not_the_amenders_in_a_chain():
    assert targets(LIST) == [
        ("uu_5_1962", (), None, "Pasal 409"),
        ("uu_32_2004", (), None, "Pasal 409"),           # UU 12/2008 only amended it
        ("uu_28_2009", ("157", "158", "159"), None, "Pasal 409"),
        ("uu_17_2014", ("1", "314-412"), None, "Pasal 409")]


def test_a_matter_named_before_the_list_limits_every_item():
    text = """\
BODY
  ART 8 -
    Pada saat Undang-Undang ini mulai berlaku, ketentuan yang mengatur mengenai Kota Bogor dalam:

    POINT a.
      Undang-Undang Nomor 16 Tahun 1950 tentang Pembentukan Daerah Kota Besar (Berita Negara Tahun 1950 Nomor 45); dan

    POINT b.
      Undang-Undang Nomor 1 Tahun 2008 tentang Perubahan Batas Wilayah (Lembaran Negara Tahun 2008 Nomor 1),

    dicabut dan dinyatakan tidak berlaku.
"""
    assert targets(text) == [("uu_16_1950", (), "Kota Bogor", "Pasal 8"),
                             ("uu_1_2008", (), "Kota Bogor", "Pasal 8")]


@pytest.mark.parametrize(("sentence", "expected"), [
    (("Pada saat mulai berlakunya Undang-undang ini, Undang-undang Nomor 13 Tahun 1965 tentang "
     "Pengadilan sepanjang mengenai ketentuan tentang Mahkamah Agung dinyatakan tidak berlaku."),
     ("uu_13_1965", (), "ketentuan tentang Mahkamah Agung", "Pasal 1")),
    (("Pasal 3 ayat (3) Undang-Undang Nomor 1 Tahun 2004 tentang Perbendaharaan Negara (Lembaran "
     "Negara Tahun 2004 Nomor 5) dinyatakan tidak berlaku sepanjang berkaitan dengan kebijakan "
     "keuangan negara."),
     ("uu_1_2004", ("3",), "kebijakan keuangan negara", "Pasal 1")),
])
def test_a_matter_after_the_law_or_the_verb_limits_it(sentence, expected):
    assert targets(f"BODY\n  ART 1 -\n    {sentence}\n") == [expected]


@pytest.mark.parametrize(("sentence", "expected"), [
    # 2026-12-19: UU 22/2014 Pasal 70 revokes only what UU 15/2011 says about regional elections.
    (("Pada saat Undang-Undang ini mulai berlaku semua ketentuan mengenai tugas, wewenang dan "
      "kewajiban penyelenggara pemilihan gubernur, bupati, dan walikota dalam Undang-Undang Nomor "
      "15 Tahun 2011 tentang Penyelenggara Pemilihan Umum dicabut dan dinyatakan tidak berlaku."),
     ("uu_15_2011", (), ("tugas, wewenang dan kewajiban penyelenggara pemilihan gubernur, bupati, "
                         "dan walikota"), "Pasal 1")),
    (("Pada saat Undang-Undang ini mulai berlaku, semua ketentuan dalam Undang-Undang Nomor 15 "
      "Tahun 2011 tentang Penyelenggara Pemilihan Umum dicabut dan dinyatakan tidak berlaku."),
     ("uu_15_2011", (), None, "Pasal 1")),
])
def test_all_provisions_on_a_matter_are_that_matter_but_all_provisions_are_the_law(sentence,
                                                                                  expected):
    assert targets(f"BODY\n  ART 1 -\n    {sentence}\n") == [expected]


def test_the_verb_may_come_first_and_other_regulations_are_kept_as_words():
    text = """\
BODY
  ART 45 -
    Dengan berlakunya Undang-undang ini, dinyatakan tidak berlaku:

    POINT 1.
      Ordonansi Pajak Potong 1936 (Staatsblad Tahun 1936 Nomor 671);

    POINT 2.
      Undang-undang Nomor 12 Drt. Tahun 1957 tentang Peraturan Umum Retribusi Daerah (Lembaran Negara Tahun 1957 Nomor 57);

    POINT 3.
      Undang-undng Nomor 27 Prp. Tahun 1959 tentang Bea Balik Nama (Lembaran Negara Tahun 1959 Nomor 144).
"""
    found = in_text(text)
    assert [(f.target, f.citation) for f in found] == [
        (None, "Ordonansi Pajak Potong 1936 (Staatsblad Tahun 1936 Nomor 671)"),
        ("uu-drt_12_1957", "Undang-undang Nomor 12 Drt. Tahun 1957"),
        ("perppu_27_1959", "Undang-undng Nomor 27 Prp. Tahun 1959")]


def test_the_decision_clause_of_an_older_law_revokes_too():
    text = """\
PREAMBLE
  MEMUTUSKAN: Dengan mencabut:

  BLOCKLIST
    ITEM 1.
      Undang-undang Nomor 12 Tahun 1953 tentang Penerimaan Anggota Angkatan Perang (Lembaran Negara Tahun 1953 Nomor 42);

  Menetapkan: UNDANG-UNDANG TENTANG PRAJURIT.

BODY
  ART 1 -
    Yang dimaksud dengan prajurit ialah warga negara.
"""
    assert targets(text) == [("uu_12_1953", (), None, "Memutuskan")]


def test_a_full_stop_inside_brackets_does_not_end_the_revoking_sentence():   # UU 18/2009
    text = """\
BODY
  ART 98 -
    Pada saat mulai berlakunya Undang-Undang ini:

    POINT 1.
      Undang-Undang Nomor 6 Tahun 1967 tentang Peternakan (Lembaran Negara Tahun 1967 Nomor 7);

    POINT 2.
      tambahan mengenai rabies (Veeartsnijkundige. Dienst. Politie. Reglementen, Staatsblad Tahun 1928 Nomor 52);
      dicabut dan dinyatakan tidak berlaku.
"""
    assert targets(text)[0] == ("uu_6_1967", (), None, "Pasal 98")


def test_a_perppus_enacting_law_is_not_a_target():
    text = """\
BODY
  ART 48 -
    Pada saat Undang-Undang ini mulai berlaku, Pasal 11 dan Pasal 13 huruf a Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2002 tentang Pemberantasan Tindak Pidana Terorisme (Lembaran Negara Tahun 2002 Nomor 106) yang telah ditetapkan menjadi Undang-Undang dengan Undang-Undang Nomor 15 Tahun 2003 (Lembaran Negara Tahun 2003 Nomor 45), dicabut dan dinyatakan tidak berlaku.
"""
    assert targets(text) == [("perppu_1_2002", ("11", "13"), None, "Pasal 48")]


@pytest.mark.parametrize("sentence", [
    "Undang-Undang Nomor 5 Tahun 1962 tentang Perusahaan Daerah dapat dicabut.",
    "Pasal 8 Undang-Undang Nomor 5 Tahun 1962 dinyatakan tidak berlaku bagi Perusahaan Daerah.",
    "Semua peraturan pelaksanaan dari Undang-Undang Nomor 5 Tahun 1962 dinyatakan tidak berlaku.",
    ("Ketentuan Pasal 409 diubah sehingga berbunyi sebagai berikut: Undang-Undang Nomor 5 Tahun "
     "1962 dicabut."),
])
def test_powers_inapplication_implementing_rules_and_quoted_text_are_no_revocation(sentence):
    assert in_text(f"BODY\n  ART 1 -\n    {sentence}\n") == []


@pytest.mark.parametrize(("cited", "expected"), [
    ("Undang-Undang Nomor 1 1 Tahun 2O2O", "uu_11_2020"),
    ("Undang-undang No, 1 tahun 1957", "uu_1_1957"),       # 2026-12-15: UU 18/1965's comma
])
def test_citation_numbers_are_read_through_ocr_misreads(cited, expected):
    text = f"BODY\n  ART 1 -\n    {cited} dicabut.\n"
    assert targets(text) == [(expected, (), None, "Pasal 1")]


RECORDS = {
    "uu_9_2026": {"id": "uu_9_2026", "year": 2026, "tentang": "PENCABUTAN UNDANG-UNDANG NOMOR "
                  "5 TAHUN 1962"},
    "uu_5_1962": {"id": "uu_5_1962", "year": 1962},
    "uu_28_2009": {"id": "uu_28_2009", "year": 2009},
    "uu_1_2026": {"id": "uu_1_2026", "year": 2026},
    "uu_30_2027": {"id": "uu_30_2027", "year": 2027},
}


def checked(body: str, pasal: set[str] | None = None) -> list[dict]:
    text = ("PREAMBLE\n  Menimbang: bahwa Undang-Undang Nomor 5 Tahun 1962 sudah tidak sesuai;\n"
            f"  Mengingat: Undang-Undang Nomor 28 Tahun 2009;\n\nBODY\n  ART 7 -\n    {body}\n")
    return relations(RECORDS["uu_9_2026"], text, RECORDS, lambda _: pasal or set())


def test_a_revocation_is_clean_when_its_target_is_held_older_and_has_the_pasal():
    [whole] = checked("Undang-Undang Nomor 5 Tahun 1962 dicabut dan dinyatakan tidak berlaku.")
    assert whole == {"mod": "textualMod", "type": "repeal", "target": "uu_5_1962",
                     "citation": "Undang-Undang Nomor 5 Tahun 1962", "at": "Pasal 7",
                     "evidence": ["body", "title", "menimbang"], "confidence": "clean"}
    [part] = checked("Pasal 157 Undang-Undang Nomor 28 Tahun 2009 dicabut.", {"157"})
    assert (part["subtype"], part["pasal"], part["evidence"], part["confidence"]) == (
        "sebagian", ["157"], ["body"], "clean")         # Mengingat is not evidence
    [same_year] = checked("Undang-Undang Nomor 1 Tahun 2026 dicabut.")
    assert same_year["confidence"] == "clean"           # only a later year is newer


@pytest.mark.parametrize(("body", "note"), [
    ("Undang-Undang Nomor 7 Tahun 1950 dicabut.", "no record of the target"),
    ("Undang-Undang Nomor 30 Tahun 2027 dicabut.",
     "the target is newer than the law that revokes it"),
    ("Undang-Undang Nomor 9 Tahun 2026 dicabut.", "cites the law itself"),
    ("Undang-Undang Nomor 5 Tahun 1962 dicabut, kecuali Pasal 3.",
     "revoked with an exception (kecuali …)"),
    ("Pasal 99 Undang-Undang Nomor 28 Tahun 2009 dicabut.", "no Pasal 99 in the target's text"),
    ("Ordonansi Pajak Potong 1936 dicabut.", "names no UU, UU Darurat or Perppu"),
])
def test_a_revocation_that_fails_a_check_is_only_reported(body, note):
    [found] = checked(body, {"157"})
    assert (found["confidence"], found["note"]) == ("reported", note)


def test_a_withdrawn_law_is_marked_so():
    [found] = checked("Undang-Undang Nomor 5 Tahun 1962 ditarik kembali dan dinyatakan tidak "
                      "berlaku.")
    assert found["subtype"] == "ditarik_kembali"


def test_a_relation_names_only_an_akoma_ntoso_type_of_its_group():
    base = {"mod": "textualMod", "target": "uu_5_1962", "citation": "UU 5/1962", "at": "Pasal 7",
            "evidence": ["body"], "confidence": "clean"}
    assert Relation(**base, type="repeal").type == "repeal"
    with pytest.raises(ValidationError, match="not a type of textualMod"):
        Relation(**base, type="endOfEnactment")
