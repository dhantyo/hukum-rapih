"""MK rulings read into parts (hukum_rapih.rulings, decision 0028): a part only where the whole
point matches; each amar below is BPK's, shortened where marked."""

import pytest

from hukum_rapih.rulings import parts

KNOWN = {"uu_20_2002", "uu_7_2004", "uu_11_1974", "uu_17_2012", "uu_25_1992"}


@pytest.mark.parametrize(("law_id", "amar"), [
    ("uu_20_2002", ("UU No. 20 Tahun 2002 tentang Ketenagalistrikan bertentangan dengan UUD NRI "
                   "Tahun 1945 dan tidak mempunyai kekuatan hukum mengikat.")),
    ("uu_17_2012", ("UU Nomor 17 Tahun 2012 tentang Perkoperasian bertentangan dengan Undang-Undang "
                   "Dasar Negera Republik Indonesia Tahun 1945 dan tidak mempunyai kekuatan hukum "
                   "mengikat. Dari putusan MK ini, …")),
    ("uu_7_2004", ("1. Undang-Undang Nomor 7 Tahun 2004 tentang Sumber Daya bertentangan dengan "
                  "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945; 2.Undang-Undang Nomor "
                  "7 Tahun 2004 tentang Sumber Daya tidak memiliki kekuatan hukum mengikat")),
])
def test_a_ruling_that_the_whole_law_is_not_binding_is_read(law_id, amar):
    assert parts(law_id, amar, KNOWN)[0] == {"kind": "whole_law", "target": law_id}


@pytest.mark.parametrize(("law_id", "amar"), [
    # conditional (UU 18/2003, shortened)
    ("uu_18_2003", ("Menyatakan Undang-Undang Nomor 18 Tahun 2003 tentang Advokat (Lembaran Negara "
                   "Tahun 2003, Nomor 49) bertentangan dengan Undang-Undang Dasar Negara Republik "
                   "Indonesia Tahun 1945 dan tidak mempunyai kekuatan hukum mengikat secara "
                   "bersyarat sepanjang tidak dimaknai …")),
    # a part of the law only (UU 13/2005, shortened)
    ("uu_13_2005", ("Undang-undang Republik Indonesia Nomor 13 Tahun 2005 tentang Anggaran "
                   "Pendapatan dan Belanja Negara Tahun Anggaran 2006 sepanjang menyangkut anggaran "
                   "pendidikan … bertentangan dengan UUD NRI Tahun 1945 dan tidak mempunyai kekuatan "
                   "hukum mengikat.")),
    # pasal listed before the law is named (UU 25/2007, shortened)
    ("uu_25_2007", ("1. Pasal 22 Ayat (1) sepanjang menyangkut kata-kata “di muka sekaligus”; "
                   "2. Pasal 22 Ayat (2) …; Undang-Undang Nomor 25 Tahun 2007 tentang Penanaman "
                   "Modal bertentangan dengan UUD NRI Tahun 1945 dan tidak mempunyai kekuatan hukum "
                   "mengikat.")),
    # a phrase in the law (UU 42/2008, shortened)
    ("uu_42_2008", ("Frasa \"tahun 2009\" dalam Undang-Undang Nomor 42 Tahun 2008 Pemilihan Umum … "
                   "bertentangan dengan UUD NRI Tahun 1945 dan tidak mempunyai kekuatan hukum "
                   "mengikat.")),
    # "kekuatan hukum mengikat" left out (UU 16/2003, shortened)
    ("uu_16_2003", ("Undang-Undang No. 16 Tahun 2003 Tentang Penetapan … bertentangan dengan "
                   "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945")),
])
def test_a_narrower_or_incomplete_ruling_gives_no_part(law_id, amar):
    assert parts(law_id, amar, KNOWN) == []


@pytest.mark.parametrize(("law_id", "amar", "revived"), [
    ("uu_7_2004", ("1. Undang-Undang Nomor 7 Tahun 2004 tentang Sumber Daya bertentangan dengan "
                  "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945; 2.Undang-Undang Nomor "
                  "7 Tahun 2004 tentang Sumber Daya tidak memiliki kekuatan hukum mengikat; 3. "
                  "Undang-Undang Nomor 11 Tahun 1974 tentang Pengairan berlaku kembali"), "uu_11_1974"),
    ("uu_17_2012", ("UU Nomor 17 Tahun 2012 tentang Perkoperasian bertentangan dengan Undang-Undang "
                   "Dasar Negera Republik Indonesia Tahun 1945 dan tidak mempunyai kekuatan hukum "
                   "mengikat. Dari putusan MK ini, maka dinyatakan bahwa UU Nomor 25 Tahun 1992 "
                   "tentang Perkoperasian berlaku untuk sementara waktu sampai dengan terbentuknya "
                   "Undang-Undang yang baru."), "uu_25_1992"),
])
def test_a_law_the_ruling_says_applies_again_is_revived(law_id, amar, revived):
    assert parts(law_id, amar, KNOWN)[1:] == [{"kind": "revives", "target": revived}]
    assert parts(law_id, amar, KNOWN - {revived})[1:] == []


UU_20_2002 = ("UU No. 20 Tahun 2002 tentang Ketenagalistrikan bertentangan dengan UUD NRI Tahun 1945 "
              "dan tidak mempunyai kekuatan hukum mengikat.")


@pytest.mark.parametrize(("own", "revived"), [
    ("Menyatakan Undang-Undang Nomor 15 Tahun 1985 tentang Ketenagalistrikan berlaku kembali.",
     ["uu_15_1985"]),
    ("Menyatakan permohonan para Pemohon dikabulkan.", []),
])
def test_a_law_the_courts_own_amar_says_applies_again_is_revived(own, revived):
    """BPK's amar of ruling 001-021-022/PUU-I/2003 (UU 20/2002) names no law that applies again;
    the court's own words, read from its PDF, may (here made up)."""
    found = parts("uu_20_2002", UU_20_2002, KNOWN | {"uu_15_1985"}, own)
    assert [p["target"] for p in found if p["kind"] == "revives"] == revived


def test_a_law_the_courts_reasoning_says_applies_again_is_revived():
    """001-021-022/PUU-I/2003 says UU 15/1985 applies again in its reasoning, not its amar."""
    said = ("Menimbang bahwa guna menghindari kekosongan hukum (rechtsvacuum), maka UU No. 15 "
            "Tahun 1985 tentang Ketenagalistrikan berlaku kembali")
    found = parts("uu_20_2002", UU_20_2002, KNOWN | {"uu_15_1985"}, None, said)
    assert found[1:] == [{"kind": "revives", "target": "uu_15_1985"}]


@pytest.mark.parametrize(("amar", "whole"), [
    (None, True),                                # from MK's list: the court's own amar is read
    (("Menyatakan Pasal 1 Undang-Undang Nomor 27 Tahun 2004 tidak mempunyai kekuatan hukum "
     "mengikat."), False),                        # BPK's amar, where there is one, decides
])
def test_a_ruling_bpk_gives_no_amar_for_is_read_from_the_courts_own(amar, whole):
    own = ("1. Mengabulkan permohonan; 2. Menyatakan Undang-Undang Nomor 27 Tahun 2004 tentang "
           "Komisi Kebenaran dan Rekonsiliasi bertentangan dengan Undang-Undang Dasar Negara "
           "Republik Indonesia Tahun 1945 dan tidak mempunyai kekuatan hukum mengikat.")
    found = parts("uu_27_2004", amar, KNOWN | {"uu_27_2004"}, own)
    assert (found[:1] == [{"kind": "whole_law", "target": "uu_27_2004"}]) is whole


def test_a_whole_law_struck_in_numbered_subpoints_with_other_laws_in_its_title():
    """1-2/PUU-XII/2014 on UU 4/2014, from MK's list: points 1.1 to 1.3, the title naming a
    Perppu and the law it amends."""
    title = ("Undang-Undang Nomor 4 Tahun 2014 tentang Penetapan Peraturan Pemerintah Pengganti "
             "Undang-Undang Nomor 1 Tahun 2013 tentang Perubahan Kedua Atas Undang-Undang Nomor 24 "
             "Tahun 2003 tentang Mahkamah Konstitusi Menjadi Undang-Undang beserta lampirannya "
             "(Lembaran Negara Republik Indonesia Tahun 2014 Nomor 5)")
    own = (f"1. Mengabulkan permohonan para Pemohon untuk seluruhnya; 1.1. {title} bertentangan "
           "dengan Undang-Undang Dasar Negara Republik Indonesia Tahun 1945; 1.2. "
           f"{title} tidak mempunyai kekuatan hukum mengikat; 1.3. Undang-Undang Nomor 24 Tahun "
           "2003 tentang Mahkamah Konstitusi berlaku kembali")
    assert parts("uu_4_2014", None, KNOWN | {"uu_4_2014", "uu_24_2003"}, own) == [
        {"kind": "whole_law", "target": "uu_4_2014"}, {"kind": "revives", "target": "uu_24_2003"}]
