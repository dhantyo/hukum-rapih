"""Closing fields from the closing lines as printed, four eras of the BPK sample."""

import pytest

from hukum_rapih.closing import parse
from hukum_rapih.pdf.structure import parse_lines

UU_30_1947 = ["Ditetapkan di Yogyakarta", "pada tanggal 30 Agustus 1947.", "PRESIDEN REPUBLIK INDONESIA,",
              "SOEKARNO.", "Menteri Keuangan,", "A.A. MARAMIS.", "Diumumkan pada tanggal 30 Agustus 1947.",
              "Sekretaris Negara,", "A.G. PRINGGODIGDO."]
UU_25_1956 = ["Agar supaya setiap orang dapat mengetahuinya, memerintahkan pengundangan undang-undang ini.",
              "Disahkan di Jakarta", "pada tanggal 29 Nopember 1956.", "Presiden Republik Indonesia.", "ttd.",
              "SOEKARNO.", "Menteri Dalam Negeri,", "ttd.", "SUNARJO", "Diundangkan", "pada tanggal 7 Desember 1956.",
              "Menteri Kehakiman,", "ttd.", "MULJATNO.", "LEMBARAN NEGARA NOMOR 65 TAHUN 1956"]
UU_4_2009 = [("Agar setiap orang mengetahuinya, memerintahkan pengundangan Undang-Undang ini dengan penempatannya "
             "dalam Lembaran Negara Republik Indonesia."), "Disahkan di Jakarta", "pada tanggal 12 Januari 2009",
             "PRESIDEN REPUBLIK INDONESIA,", "ttd.", "DR. H. SUSILO BAMBANG YUDHOYONO", "Diundangkan di Jakarta",
             "pada tanggal 12 Januari 2009", "MENTERI HUKUM DAN HAK ASASI MANUSIA", "REPUBLIK INDONESIA,", "ttd.",
             "ANDI MATTALATTA", "LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN 2009 NOMOR 4"]


def test_modern_closing():
    c = parse(UU_4_2009)
    assert c["order"].startswith("Agar setiap orang")
    assert c["signed"] == {"place": "Jakarta", "date": "12 Januari 2009", "office": "PRESIDEN REPUBLIK INDONESIA",
                           "name": "DR. H. SUSILO BAMBANG YUDHOYONO"}
    assert c["promulgated"] == {"place": "Jakarta", "date": "12 Januari 2009",
                                "office": "MENTERI HUKUM DAN HAK ASASI MANUSIA REPUBLIK INDONESIA",
                                "name": "ANDI MATTALATTA"}
    assert c["lembaran_negara"] == {"tahun": 2009, "nomor": 4}


def test_1956_closing_with_cosigner():
    c = parse(UU_25_1956)
    assert c["signed"]["office"] == "Presiden Republik Indonesia" and c["signed"]["name"] == "SOEKARNO"
    assert c["signed"]["cosigners"] == [{"office": "Menteri Dalam Negeri", "name": "SUNARJO"}]
    assert c["promulgated"] == {"date": "7 Desember 1956", "office": "Menteri Kehakiman", "name": "MULJATNO"}
    assert c["lembaran_negara"] == {"tahun": 1956, "nomor": 65}


def test_1947_closing():
    c = parse(UU_30_1947)
    assert c["signed"]["place"] == "Yogyakarta" and c["signed"]["date"] == "30 Agustus 1947"
    assert c["signed"]["name"] == "SOEKARNO"
    assert c["signed"]["cosigners"] == [{"office": "Menteri Keuangan", "name": "A.A. MARAMIS"}]
    assert c["promulgated"] == {"date": "30 Agustus 1947", "office": "Sekretaris Negara", "name": "A.G. PRINGGODIGDO"}
    assert "order" not in c and "lembaran_negara" not in c          # not printed: not invented


def test_nothing_invented_from_nothing():
    assert parse([]) == {}


def test_offices_without_comma_and_a_misprinted_disahkan():          # UU 19/1997, UU 31/1999
    c = parse(["Disahkan di Jakarta", "pada tanggal 23 Mei 1997", "PRESIDEN REPUBLIK INDONESIA", "ttd.", "SOEHARTO",
               "Diundangkan di Jakarta", "pada tanggal tanggal 23 Mei 1997", "MENTERI NEGARA SEKRETARIAT NEGARA",
               "REPUBLIK INDONESIA", "ttd.", "SOEHARTO"])
    assert c["signed"]["office"] == "PRESIDEN REPUBLIK INDONESIA" and c["signed"]["name"] == "SOEHARTO"
    assert c["promulgated"]["office"] == "MENTERI NEGARA SEKRETARIAT NEGARA REPUBLIK INDONESIA"
    assert c["promulgated"]["date"] == "tanggal 23 Mei 1997"                  # as printed
    c = parse(["Disahkan di Jakarta", "pada tanggal 16 Agustus 1999", "PRESIDEN REPUBLIK INDONESIA", "ttd.",
               "BACHARUDDIN JUSUF HABIBIE", "Disahkan di Jakarta", "pada tanggal 16 Agustus 1999",
               "MENTERI NEGARA SEKRETARIAT NEGARA", "REPUBLIK INDONESIA,", "ttd.", "MULADI"])
    assert c["promulgated"]["name"] == "MULADI" and "Disahkan" in c["promulgated"]["note"]


def test_line_breaks_and_blank_place():                                # UU 11/2008, UU 14/2008
    c = parse(["Disahkan di Jakarta pada", "tanggal 21 April 2008", "PRESIDEN REPUBLIK INDONESIA,", "ttd.", "X",
               "Diundangkan di Jakarta pada", "tanggal 21 April 2008", "MENTERI,", "Y"])
    assert c["signed"]["place"] == "Jakarta" and c["signed"]["date"] == "21 April 2008"
    assert c["promulgated"]["place"] == "Jakarta" and c["promulgated"]["date"] == "21 April 2008"
    c = parse(["Disahkan di", "pada tanggal 30 April 2008", "PRESIDEN REPUBLIK INDONESIA,", "ttd.", "X"])
    assert "place" not in c["signed"] and c["signed"]["date"] == "30 April 2008"


def test_old_place_and_date_line_is_the_signing():                   # UU 1/1945
    c = parse(["Djakarta, tanggal 23 Nopember 1945.", "PRESIDEN REPUBLIK INDONESIA,", "SOEKARNO."])
    assert c["signed"] == {"place": "Djakarta", "date": "23 Nopember 1945", "office": "PRESIDEN REPUBLIK INDONESIA",
                           "name": "SOEKARNO"}


def test_closing_lines_are_read_back_from_a_stored_text():
    from hukum_rapih.closing import conclusions

    text = "BODY\n  ART 1 -\n    x\nCONCLUSIONS\n  Disahkan di Jakarta\n\n  pada tanggal 1 Mei 2020\nATTACHMENT Penjelasan\n  y\n"
    assert conclusions(text) == ["Disahkan di Jakarta", "pada tanggal 1 Mei 2020"]
    assert conclusions("BODY\n  ART 1 -\n    x\n") == []


def kinds(doc, kind):
    return [b for b in doc.blocks if b.kind == kind]


@pytest.mark.parametrize("first", ["Dikeluarkan di Jakarta", "Disahkah di Jakarta", "Disjahkan di Djakarta",
                                   "Djakarta, tanggal 1 Djuli 1950", "Diumumkan pada tanggal 1 Djuli 1950."])
def test_closing_variants_end_the_last_pasal(first):                  # old spelling, OCR "Disahkah"
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "Isi.", first, "PRESIDEN,"])
    assert [b.text for b in kinds(doc, "closing")] == [first, "PRESIDEN,"]
    assert kinds(doc, "text")[-1].text == "Isi."


def test_closing_kept_line_by_line():                             # UU 4/2009
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1",
                       "Undang-Undang ini mulai berlaku pada tanggal diundangkan.",
                       "Agar setiap orang mengetahuinya, memerintahkan pengundangan",
                       "Undang-Undang ini dengan penempatannya dalam Lembaran Negara Republik Indonesia.",
                       "Disahkan di Jakarta", "pada tanggal 12 Januari 2009", "PRESIDEN REPUBLIK INDONESIA,",
                       "ttd.", "DR. H. SUSILO BAMBANG YUDHOYONO",
                       "LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN 2009 NOMOR 4"])
    assert kinds(doc, "pasal")[-1].label == "Pasal 1"
    assert "Agar" not in " ".join(b.text for b in doc.blocks if b.kind not in {"closing"})
    closing = [b.text for b in kinds(doc, "closing")]
    assert closing[0].startswith("Agar setiap orang") and closing[0].endswith("Indonesia.")
    assert closing[1:5] == ["Disahkan di Jakarta", "pada tanggal 12 Januari 2009",
                            "PRESIDEN REPUBLIK INDONESIA,", "ttd."]


def test_a_pasal_on_promulgation_is_not_the_closing():          # UU 12/2011 Pasal 81
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1",
                       "Agar setiap orang mengetahuinya, Peraturan Perundang-undangan harus diundangkan.",
                       "Pasal 2", "Isi.", "Agar setiap orang mengetahuinya, memerintahkan pengundangan.",
                       "Disahkan di Jakarta"])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 2"]
    assert kinds(doc, "closing")[0].text.endswith("memerintahkan pengundangan.")


def test_old_closing_formula():                                   # UU 25/1956
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.",
                       "Agar supaya setiap orang dapat mengetahuinya, memerintahkan", "pengundangan.",
                       "Disahkan di Jakarta"])
    assert [b.text for b in kinds(doc, "closing")][:2] == [
        "Agar supaya setiap orang dapat mengetahuinya, memerintahkan pengundangan.", "Disahkan di Jakarta"]


@pytest.mark.parametrize(("place", "line", "date"), [
    ("Ditetapkan di: Muara Sabak", "pada tanggal: 25 November 2013", "25 November 2013"),   # Perda Tanjung Jabung Timur 6/2013
    ("Ditetapkan di Sengkang", "pada tanggal, 30 Desember 2020", "30 Desember 2020"),       # Perda Wajo 11/2020
    ("Ditetapkan di: BUOL", "pada tanggal:.39..A4M5.. 2017", None),                         # misread: Perda Buol 5/2017
    ("Ditetapkan di Kudus", "pada tanggal", None),                                          # left blank: Perda Kudus 13/2008
    ("Ditetapkan di: Jambi", "pada tanggal: November 2008", None),                          # no day: Perda Jambi 13/2008
])
def test_a_marked_date_is_taken_only_when_it_reads_as_one(place, line, date):
    signed = parse([place, line, "BUPATI X,", "ttd", "NAMA"])["signed"]
    assert signed.get("date") == date
    assert signed["place"] == place.removeprefix("Ditetapkan di").removeprefix(":").strip()
    assert signed["name"] == "NAMA"                                    # not the blank date line


def test_a_promulgation_with_a_marked_place_and_date():
    c = parse(["Diundangkan di: Bungku", "pada tanggal: 11 Juni 2012"])
    assert c["promulgated"] == {"place": "Bungku", "date": "11 Juni 2012"}


@pytest.mark.parametrize(("lines", "place", "date"), [
    (["Semarang, 24 Maret 1990"], "Semarang", "24 Maret 1990"),                              # Perda Prov. Jawa Tengah 7/1990
    (["Ditetapkan di: Unaaha", "Pada tanggal: 10 - 7 - 2014"], "Unaaha", "10 - 7 - 2014"),   # Perda Kab. Konawe 1/2014
    (["Ditetapkan di Batam pada tanggal 20 November 2017"], "Batam", "20 November 2017"),    # Perda Kota Batam 7/2017
    (["Ditetapkan di Sukadana", "PARAF KOORDINASI pada tanggal 18 November 2011"],
     "Sukadana", "18 November 2011"),                                                        # Perda Kab. Lampung Timur 11/2011
    (["Ditetapkan di Natar", "BUPATI X,", "ttd", "NAMA", "TAHUN 2005 NOMOR 27 TANGGAL 05-01-2005"], "Natar", None),
    (["Ditetapkan di Buol", "pada tanggal: 39 - 14 - 2017"], "Buol", None),
])
def test_the_dates_of_regional_regulations(lines, place, date):
    signed = parse(["Agar setiap orang mengetahuinya, memerintahkan pengundangan.", *lines])["signed"]
    assert (signed["place"], signed.get("date")) == (place, date)


def test_the_date_of_the_approval_letter_is_not_the_signing():
    c = parse(["Ditetapkan di Kebumen", "Disahkan oleh Gubernur dengan Surat Keputusan tanggal 23 Desember 1986"])
    assert "date" not in c["signed"]


def test_a_place_and_date_after_the_last_pasal_is_the_signing():
    law = ["Menimbang : a. bahwa x;", "Pasal 1", "Rapat diadakan di", "Jakarta, 12 Desember 2003.", "Pasal 2",
           "Peraturan Daerah ini berlaku.", "Semarang, 24 Maret 1990", "GUBERNUR,", "ttd"]
    doc = parse_lines(law)
    assert [b.text for b in kinds(doc, "closing")] == ["Semarang, 24 Maret 1990", "GUBERNUR,", "ttd"]
    assert "Jakarta, 12 Desember 2003." in " ".join(b.text for b in kinds(doc, "text"))      # inside a pasal


def test_the_first_date_of_the_signing_stays():
    """2026-12-28: UU 14/1957 took the date of its promulgation, Perda Prov. Jawa Tengah 7/1990 its gazette's."""
    c = parse(["Semarang, 24 Maret 1990", "GUBERNUR,", "Tanggal 19 Pebruari 1991 Nomor 21 Tahun 1991"])
    assert c["signed"]["date"] == "24 Maret 1990"
    c = parse(["Ditetapkan di Jakarta", "pada tanggal 11", "pada tanggal 11 November 2003"])
    assert c["signed"]["date"] == "11 November 2003"
