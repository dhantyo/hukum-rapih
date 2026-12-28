"""Title, preamble, BAB and Pasal headings as printed, including old numbering and OCR misreads."""

import pytest

from hukum_rapih.pdf.lines import normalise
from hukum_rapih.pdf.structure import parse_lines


def kinds(doc, kind):
    return [b for b in doc.blocks if b.kind == kind]


def test_crest_caption_is_not_the_title():
    doc = parse_lines(["PRESIDEN", "REPUBLIK INDONESIA", "UNDANG-UNDANG REPUBLIK INDONESIA",
                       "NOMOR 6 TAHUN 1964", "Menimbang : a. bahwa x;", "Pasal 1", "isi"])
    assert kinds(doc, "title")[0].text == "UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 6 TAHUN 1964"


def test_preamble_lists_on_the_label_line_and_after_a_colon():    # UU 14/2013, UU 6/1964
    doc = parse_lines(["UNDANG-UNDANG", "Menimbang : a. bahwa satu;", "b. bahwa dua;",
                       "Mengingat", ": 1. Pasal-pasal 5, 20 dan 33 ayat 2 Undang-undang Dasar;",
                       "2. Undang-undang No. 10 Prp tahun 1960.",
                       "Dengan persetujuan Dewan Perwakilan Rakyat Gotong Royong;",
                       "MEMUTUSKAN :", "Menetapkan : UNDANG-UNDANG TENTANG X.", "Pasal 1", "isi"])
    items = [(b.label, b.text[:20]) for b in kinds(doc, "item")]
    assert items == [("a.", "bahwa satu;"), ("b.", "bahwa dua;"),
                     ("1.", "Pasal-pasal 5, 20 da"), ("2.", "Undang-undang No. 10")]
    labels = [b.label for b in kinds(doc, "preamble")]
    assert "Dengan persetujuan" in labels


@pytest.mark.parametrize("head", [
    "Menimbang 1 a. bahwa satu;",       # 2026-12-20: UU 62/2024, the colon read as "1"
    "Menimbang. a. bahwa satu;",        # 2026-12-20: UU 9/2023, read as a full stop
])
def test_a_misread_colon_after_the_head_does_not_hide_the_first_point(head):
    doc = parse_lines(["UNDANG-UNDANG", head, "b. bahwa dua;", "Mengingat: 1. Pasal 5;",
                       "MEMUTUSKAN:", "Menetapkan: UNDANG-UNDANG TENTANG X.", "Pasal 1", "isi"])
    assert [(b.label, b.text) for b in kinds(doc, "item")] == [
        ("a.", "bahwa satu;"), ("b.", "bahwa dua;"), ("1.", "Pasal 5;")]


def test_headings_with_a_full_stop_and_old_numbering():          # UU 25/1956, UU 6/1964
    doc = parse_lines(["UNDANG-UNDANG NOMOR 25 TAHUN 1956", "Menimbang : a. bahwa x;",
                       "BAB I.", "Ketentuan Umum.", "Pasal 1.", "Isi satu.",
                       "BAGIAN II.", "Pasal 2.", "Isi dua.",
                       "BAB II.", "Tentang Urusan Rumah-Tangga", "dan Kewajiban-Kewajiban Propinsi.",
                       "Pasal 3.", "Isi tiga."])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 2", "Pasal 3"]
    assert [b.text for b in kinds(doc, "bab")] == [
        "Ketentuan Umum.", "Tentang Urusan Rumah-Tangga dan Kewajiban-Kewajiban Propinsi."]


def test_bab_printed_twice_is_kept_as_printed():                   # UU 19/1997: BAB VII twice
    # same shape: BAB I, II, II (a misprint for III), IV
    doc = parse_lines(["Menimbang : a. bahwa x;", "BAB I", "SATU", "Pasal 1", "x", "BAB II", "DUA",
                       "Pasal 2", "y", "BAB II", "TIGA", "Pasal 3", "z", "BAB IV", "EMPAT", "Pasal 4", "w"])
    assert [(b.label, b.text) for b in kinds(doc, "bab")] == [
        ("BAB I", "SATU"), ("BAB II", "DUA"), ("BAB II", "TIGA"), ("BAB IV", "EMPAT")]


def test_pasal_number_on_its_own_line():                          # scans: "Pasal" / "4"
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal", "1", "satu", "Pasal", "2", "dua"])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 2"]


def test_misprinted_pasal_i_in_an_ordinary_law():                  # UU 16/1953
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal I.", "Peraturan ini berlaku.", "Pasal 2", "dua", "Pasal 3", "tiga"])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal I", "Pasal 2", "Pasal 3"]


def test_misprinted_heading_numbers_confirmed_by_the_next_heading():
    from hukum_rapih.pdf.structure import parse_lines

    head = ["UNDANG-UNDANG", "NOMOR 19 TAHUN 1948", "TENTANG", "CONTOH"]
    doc = parse_lines(head + ["Pasal 1", "Satu.", "Pasal 2", "Dua.", "Pasal 2", "Tiga.", "Pasal 4", "Empat.",
                              "Pasal II", "Lima.", "Pasal 6", "sebagaimana dimaksud dalam", "Pasal 9",
                              "ayat (1).", "Pasal 7", "Tujuh."])
    labels = [b.label for b in doc.blocks if b.kind == "pasal"]
    assert labels == ["Pasal 1", "Pasal 2", "Pasal 2", "Pasal 4", "Pasal II", "Pasal 6", "Pasal 7"]
    assert any("printed where Pasal 3 belongs" in w for w in doc.warnings)


def test_an_amending_laws_pasal_i_printed_as_pasal_ii_is_its_first_pasal():  # 2026-12-24: PP 6/1997
    doc = parse_lines(["Menimbang : bahwa x;", "MEMUTUSKAN :", "Menetapkan : PERATURAN PEMERINTAH TENTANG PERUBAHAN;",
                       "Pasal II", "Mengubah skala gaji pokok.", "Pasal II",
                       "Peraturan Pemerintah ini mulai berlaku."])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal II", "Pasal II"]


def test_ocr_speck_before_a_pasal_heading():
    from hukum_rapih.pdf.lines import normalise

    assert normalise(["' Pasal 8", "‘Pasal 9", ". Pasal 10."]) == ["Pasal 8", "Pasal 9", "Pasal 10"]
    assert normalise(["Pasal 4 :", "Pasal 6'", "Pasal IV :"]) == ["Pasal 4", "Pasal 6", "Pasal IV"]
    assert normalise(["— Pasal 7", "- Pasal 7", "• Pasal 7"]) == ["Pasal 7"] * 3
    assert normalise(["(Pasal 7)"]) == ["(Pasal 7)"]
    assert normalise(["Pasal 5,", "Pasal 5;"]) == ["Pasal 5,", "Pasal 5;"]       # references
    assert normalise(["'Pasal 8 menyatakan bahwa"]) == ["'Pasal 8 menyatakan bahwa"]


def test_ocr_letters_for_digits_and_spaced_marks_in_headings():
    from hukum_rapih.pdf.lines import normalise

    assert normalise(["Pasal S1", "Pasal 1lA", "Pasal 1O", "Pasal 84 ,", "Pasal 9 ;"]) == [
        "Pasal 51", "Pasal 11A", "Pasal 10", "Pasal 84", "Pasal 9"]
    assert normalise(["Pasal II", "Pasal 5B", "Pasal 84,"]) == ["Pasal II", "Pasal 5B", "Pasal 84,"]


@pytest.mark.parametrize(("lines", "read"), [
    (["Pasal l", "x.", "Pasal 2"], "Pasal 1"),                        # 2026-12-24: PP 46/2005
    (["Pasal !", "x.", "Pasal 2"], "Pasal 1"),                        # 2026-12-27: UU 5/1999
    (["Pasal l", "x.", "Pasal Il"], "Pasal l"),                       # 2026-12-24: UU 2/1968's Pasal I
    (["Pasal. 1", "x.", "Pasal 2"], "Pasal 1"),                       # 2026-12-24: PP 46/1974
])
def test_a_misread_first_pasal_heading_is_read_by_the_next_heading(lines, read):
    from hukum_rapih.pdf.lines import normalise

    assert normalise(lines)[0] == read


def test_ocr_glued_or_capital_pasal_heading_is_read_as_pasal_n():
    from hukum_rapih.pdf.lines import normalise

    assert normalise(["PasalI", "PASAL 3", "Pasal12"]) == ["Pasal I", "Pasal 3", "Pasal 12"]


def test_a_misread_pasal_heading_does_not_swallow_the_pasal_after_it():
    """2026-12-24: PP 22/2021's scan reads "Pasai 385" and "Pasai 387", and Pasal 385 to 534
    became text of 384; its "Fasal 521" and "Fasal 522" did the same."""
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "Satu.", "Pasai 2", "Dua.", "Pasal 3", "Tiga.",
                       "Fasal 4", "Empat.", "Pasal 5", "Lima."])
    assert [b.label for b in kinds(doc, "pasal")] == [f"Pasal {n}" for n in range(1, 6)]


@pytest.mark.parametrize(("printed", "number"), [
    ("Pasal 12 8", 128),                     # UU 8/2016
    ("Pasa 42", 42),                         # Perda Kab. Kutai Kertanegara 4/2019
    ("1 Pasal 39", 39),                      # Perda Kota Sibolga 5/2014: a margin number
    ("Pasa19", 9),                           # Perda Kab. Bengkayang 8/2018: the l read as a 1
    ("PasalS", 5),                           # Perda Prov. Sumatera Selatan 16/2010
    ("Pasal, 23", 23),
    ("asal 3", 3),
    ("Pasal 7 I", 7),                        # Perda Prov. Gorontalo 13/2013: the page's border
    ("Pasal 15 1", 15),
])
def test_a_misread_heading_is_restored_between_the_headings_around_it(printed, number):
    lines = [f"Pasal {number - 2}", f"Pasal {number - 1}", "Isi.", printed, "Isi.", f"Pasal {number + 1}"]
    assert normalise(lines)[3] == f"Pasal {number}"


@pytest.mark.parametrize("printed", [
    "Pasal 4",                               # reads as it stands: the l of "Pasal" is no 1
    "Pasal I",                               # an amending law's own pasal
    "Pasal 2 A",                             # inserted
    "dalam Pasal 2", "Pasal 2,", "Pasal 2 ayat (1)", "pasal 2",       # references
])
def test_a_line_that_is_no_misread_heading_stays_as_printed(printed):
    assert normalise(["Pasal 1", printed, "Pasal 3", "Pasal 4"])[1] == printed


def test_of_two_lost_headings_the_legible_one_is_restored():
    assert normalise(["Pasal 1", "Pxx 2", "Pasa 3", "Pasal 4", "Pasal 5"]) == [
        "Pasal 1", "Pxx 2", "Pasal 3", "Pasal 4", "Pasal 5"]


def test_the_pasal_after_a_lost_heading_are_read():
    """2026-12-28: Perda Kab. Sintang 3/2009 lost the heading of Pasal 48, and all later pasal became
    text of Pasal 47."""
    lines = ["Menimbang : a. bahwa x;", "BAB I", "UMUM", "Pasal 1", "Satu.", "Bagian Kedua", "Perubahan Status",
             "Pasal 3", "(1) Tiga.", "Pasal 4", "Empat."]
    doc = parse_lines(lines)
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 3", "Pasal 4"]
    assert "no heading read between Pasal 1 and Pasal 3" in doc.warnings


@pytest.mark.parametrize("lines", [
    ["Pasal 1", "Lihat.", "Pasal 7", "dan pasal lain.", "Pasal 8", "Isi."],                 # a reference goes on
    ["Pasal 1", "Lihat.", "Pasal 7", "Isi.", "Pasal 8", "Isi.", "Pasal 2", "Isi."],         # Pasal 2 is still to come
    ["Pasal 1", "Ketentuan ini diubah.", "Pasal 7", "Isi.", "Pasal 8", "Isi."],             # another law's wording
])
def test_a_later_pasal_that_does_not_follow_a_lost_heading_is_text(lines):
    doc = parse_lines(["Menimbang : a. bahwa x;", *lines])
    assert "Pasal 7" not in [b.label for b in kinds(doc, "pasal")]


def test_titles_without_a_number_do_not_hide_the_pasal_after_a_lost_heading():
    """PP 102/1961 prints "Pasal 16," and a title over each pasal: Pasal 17 to 22 were lost with it."""
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "Satu.", "Kepegawaian", "Pasal 2,", "Dua.", "Tahun Buku",
                       "Pasal 3", "Tiga.", "Anggaran", "Pasal 4", "Empat.", "Laba", "Pasal 5", "Lima."])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 3", "Pasal 4", "Pasal 5"]


def test_a_law_whose_pasal_1_lost_its_heading_opens_at_pasal_2():
    """2026-12-28: Perda Kota Depok 5/2015 gave no pasal at all."""
    lines = ["Menimbang : a. bahwa x;", "Menetapkan : PERATURAN DAERAH TENTANG X.", "Dalam Peraturan ini:", "Isi.",
             "Pasal 2", "Dua.", "Pasal 3", "Tiga."]
    assert [b.label for b in kinds(parse_lines(lines), "pasal")] == ["Pasal 2", "Pasal 3"]
    amending = [*lines, "Pasal II", "Peraturan ini berlaku."]
    assert "Pasal 3" not in [b.label for b in kinds(parse_lines(amending), "pasal")]


def test_the_heading_without_its_number_is_the_one_missing():
    assert normalise(["Pasal", "Satu.", "Pasal 2", "Pasal ⟦?⟧", "Tiga.", "Pasal 4"]) == [
        "Pasal 1", "Satu.", "Pasal 2", "Pasal 3", "Tiga.", "Pasal 4"]


def test_a_gap_after_the_m_does_not_hide_a_pembukaan_head():
    doc = parse_lines(["PERATURAN DAERAH", "M enimbang : a. bahwa x;", "M engingat : 1. Undang-Undang X;",
                       "M EM UTUSKAN :", "M enetapkan : PERATURAN DAERAH.", "Pasal 1", "Isi."])
    assert [b.label for b in kinds(doc, "preamble")] == ["Menimbang", "Mengingat", "MEMUTUSKAN", "Menetapkan"]


def test_a_misread_roman_pasal_opens_an_amending_law():                 # Perda Kab. Kendal 7/2005
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasai I", "Beberapa ketentuan diubah sebagai berikut:", "Pasai II",
                       "Peraturan ini berlaku."])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal I", "Pasal II"]


def test_bab_numbered_in_words():                                     # 1950s: "Bab Pertama"
    doc = parse_lines(["Menimbang : a. bahwa x;", "Bab Pertama", "Ketentuan Umum", "Pasal 1", "x.",
                       "Bab Kedua", "Pajak", "Pasal 2", "y."])
    assert [(b.label, b.text) for b in kinds(doc, "bab")] == [("BAB Pertama", "Ketentuan Umum"),
                                                               ("BAB Kedua", "Pajak")]


def test_bagian_and_paragraf_have_one_title_line_and_need_a_bab():
    # UU 12/2011 Lampiran II items 70, 73-76: Bagian Kesatu / title, Paragraf 1 / title, inside a BAB
    doc = parse_lines(["Menimbang : a. bahwa x;", "Bagian Kesatu", "Umum", "Pasal 1", "x.",
                       "BAB I", "KETENTUAN", "Bagian Kesatu", "Susunan dan Kedudukan",
                       "Paragraf 1", "Ketua, Wakil Ketua, dan Hakim", "Pasal 2", "y."])
    assert [(b.label, b.text) for b in kinds(doc, "bagian")] == [("Bagian Kesatu", "Susunan dan Kedudukan")]
    assert [(b.label, b.text) for b in kinds(doc, "paragraf")] == [("Paragraf 1", "Ketua, Wakil Ketua, dan Hakim")]


def test_enacting_formula_lines_are_preamble_not_title():
    doc = parse_lines(["UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 1 TAHUN 2020", "DENGAN RAHMAT TUHAN YANG MAHA ESA",
                       "PRESIDEN REPUBLIK INDONESIA,", "Menimbang : a. bahwa x;", "Pasal 1", "x."])
    assert [b.text for b in kinds(doc, "title")] == ["UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 1 TAHUN 2020"]
    assert [b.text for b in kinds(doc, "preamble")][:2] == ["DENGAN RAHMAT TUHAN YANG MAHA ESA",
                                                            "PRESIDEN REPUBLIK INDONESIA,"]


def test_a_jabatan_in_small_letters_is_no_part_of_the_title():                  # UU 7/1951
    doc = parse_lines(["UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 7 TAHUN 1951", "TENTANG", "LALU-LINTAS JALAN",
                       "Presiden Republik Indonesia,", "Menimbang : bahwa x;", "Pasal 1", "x."])
    assert [b.text for b in kinds(doc, "title")] == [
        "UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 7 TAHUN 1951 TENTANG LALU-LINTAS JALAN"]
    assert next(b.text for b in kinds(doc, "preamble")) == "Presiden Republik Indonesia,"


def test_inserted_pasal_with_a_letter_follows_its_number():          # Lampiran II item 234: Pasal 128A
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "Satu.", "Pasal 2", "Dua.", "Pasal 2A",
                       "Sisipan.", "Pasal 3", "Tiga."])
    assert [b.label for b in kinds(doc, "pasal")] == ["Pasal 1", "Pasal 2", "Pasal 2A", "Pasal 3"]


def test_fatsal_run_into_its_text_is_a_pasal():                    # UU 1/1945's Penjelasan
    from hukum_rapih.akn.bluebell import to_bluebell

    doc = parse_lines(["Pasal 1", "Satu.", "Pasal 2", "Dua.", "PENDJELASAN UNDANG-UNDANG 1945 NO. 1",
                       "Didalam menjalankan Undang-Undang ini.", "B. Pendjelasan sefasal-sefasal",
                       "Fatsal pertama. Komite Nasional Daerah diadakan.", "Fatsal kedua. Badan Perwakilan",
                       "Fatsal 2 dimaksudkan untuk memberi tempat."])
    assert [(b.label, b.text) for b in doc.blocks if b.kind in {"p_pasal", "text"}][-4:] == [
        ("Pasal pertama", ""), ("", "Komite Nasional Daerah diadakan."), ("Pasal kedua", ""),
        ("", "Badan Perwakilan Fatsal 2 dimaksudkan untuk memberi tempat.")]
    assert "    ART pertama -" + chr(10) + "      Komite Nasional Daerah diadakan." in to_bluebell(doc)


def test_a_pasal_named_by_words_is_a_pasal_without_a_number():       # 2026-12-24: UU 9/1949, PP 8/1946
    from hukum_rapih.akn.bluebell import to_bluebell

    doc = parse_lines(["Menimbang : bahwa x;", "Memutuskan:", "Satu-satunya pasal.", "Peraturan ini disahkan.",
                       "Pasal penutup.", "Peraturan ini mulai berlaku pada hari diumumkan."])
    text = to_bluebell(doc)
    assert "  ART - Satu-satunya pasal." + chr(10) + "    Peraturan ini disahkan." in text
    assert "  ART - Pasal penutup" + chr(10) in text


def test_a_closing_pasal_named_by_words_does_not_open_the_body():
    doc = parse_lines(["Menimbang : bahwa x;", "Memutuskan:", "Pasal penutup", "y."])
    assert kinds(doc, "pasal") == []


def test_a_body_of_diktum_units_is_read_as_its_units():              # 2026-12-24: PP 13/1958
    doc = parse_lines(["Menimbang : bahwa x;", "Memutuskan :", "Pertama:", "Usaha pertambangan dilanjutkan.",
                       "Kedua : Menteri diberi kuasa:", "a. segala peraturan tetap berlaku;",
                       "Ketiga: Peraturan ini mulai berlaku."])
    assert [b.text for b in kinds(doc, "pasal")] == ["Pertama", "Kedua", "Ketiga"]
    assert [b.kind for b in doc.blocks][-4:] == ["text", "item", "pasal", "text"]


def test_a_body_of_roman_units_is_read_as_its_units():             # 2026-12-24: PP 28/1949, PP 25/1947
    doc = parse_lines(["Menimbang : bahwa x;", "Memutuskan:", "Menetapkan Peraturan sebagai berikut:",
                       "I. Pasal 2 sub B dibaca:", "a. Kantor Pusat.", "II. Pasal 2 sub C ditambah:",
                       "Kedua:", "Peraturan ini mulai berlaku."])
    assert [b.text for b in kinds(doc, "pasal")] == ["I", "II"]
    assert "Kedua:" in doc.blocks[-1].text                            # not the next unit of I, II


@pytest.mark.parametrize(("first", "second", "heading"), [
    ("Pertama: Mencabut Undang-undang No. 1.", "Kedua: Menetapkan Undang-undang tentang Pajak.", "Pasal 1"),  # UU 2/1964
    ("I. Membatalkan segala peraturan.", "II. Menetapkan peraturan sebagai berikut:", "Pasal I"),  # PP 15/1954
])
def test_a_numbered_decision_over_pasal_1_is_not_a_diktum(first, second, heading):
    doc = parse_lines(["Menimbang : bahwa x;", "Memutuskan:", first, second, heading, "x.", "Pasal 2", "y."])
    assert [b.label for b in kinds(doc, "pasal")] == [heading, "Pasal 2"]
