"""Amending laws (Pasal I/II): the law's own pasal vs the amended law's quoted pasal."""

import pytest

from hukum_rapih.pdf.structure import parse_lines


def kinds(doc, kind):
    return [b for b in doc.blocks if b.kind == kind]


def own_pasal(doc):
    return [b.label for b in kinds(doc, "pasal") if not b.quoted]


def test_amending_law_is_recognised_from_its_first_pasal():
    from hukum_rapih.pdf.structure import Block, Document

    assert Document([Block("pasal", "Pasal I"), Block("pasal", "Pasal II")]).amending
    assert not Document([Block("pasal", "Pasal 1"), Block("pasal", "Pasal 2")]).amending
    assert not Document([]).amending


def test_amending_law_keeps_quoted_pasal_inside_pasal_i():          # UU 18/2025, UU 14/2013
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal I",
                       "Beberapa ketentuan dalam Undang-Undang Nomor 10 Tahun 2009 diubah sebagai berikut:",
                       "1. Ketentuan Pasal 1 diubah sehingga berbunyi sebagai berikut:",
                       "Pasal 1", "Dalam Undang-Undang ini yang dimaksud dengan:",
                       "2. Di antara BAB IV dan BAB V disisipkan 1 (satu) bab, yakni BAB IVA sehingga berbunyi:",
                       "BAB IVA", "PARIWISATA BERKELANJUTAN", "Pasal 2", "isi",
                       "Pasal II", "Undang-Undang ini mulai berlaku pada tanggal diundangkan."])
    assert own_pasal(doc) == ["Pasal I", "Pasal II"]
    # the quoted wording keeps its own headings, marked as quoted (S42)
    assert [(b.kind, b.label, b.text) for b in doc.blocks if b.quoted] == [
        ("pasal", "Pasal 1", ""), ("text", "", "Dalam Undang-Undang ini yang dimaksud dengan:"),
        ("text", "", "BAB IVA PARIWISATA BERKELANJUTAN"), ("pasal", "Pasal 2", ""), ("text", "", "isi")]
    assert [b.label for b in kinds(doc, "item")] == ["a.", "1.", "2."]       # Menimbang, then the changes


def test_ocr_reads_pasal_i_as_pasal_1():                              # UU 18/2025 (scan)
    doc = parse_lines(["UNDANG-UNDANG NOMOR 18 TAHUN 2025 TENTANG PERUBAHAN KETIGA ATAS UNDANG-UNDANG",
                       "Menimbang : a. bahwa x;", "Pasal 1",
                       "Beberapa ketentuan dalam Undang-Undang Nomor 10 Tahun 2009 diubah sebagai berikut:",
                       "1. Ketentuan Pasal 1 diubah sehingga berbunyi sebagai berikut:", "Pasal 1", "isi",
                       "Pasal II", "Undang-Undang ini mulai berlaku."])
    assert own_pasal(doc) == ["Pasal I", "Pasal II"]
    assert any("Pasal I" in w for w in doc.warnings)


def test_own_pasal_2_after_amendments_in_pasal_i():                 # UU 2/1953, UU 12/1957
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal I", "Ordonansi Pajak Rumah tangga 1908 diubah sebagai berikut:",
                       "XXVI.Pasal 44 akan berbunyi sebagai berikut:", "Pasal 44", "(1) Di mana dalam ordonansi ini.",
                       "XXVII. Pasal 46 dihapuskan.", "Pasal 2", "(1) Pemungutan pajak tidak dilakukan.",
                       "Pasal 3", "Undang-undang ini mulai berlaku pada tanggal 1 Januari 1953."])
    assert own_pasal(doc) == ["Pasal I", "Pasal 2", "Pasal 3"]
    # an amending law that quotes Pasal 1 and Pasal 2 in one instruction keeps both quoted
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal I", "1. Ketentuan Pasal 1 dan Pasal 2 diubah sehingga berbunyi sebagai berikut:",
                       "Pasal 1", "Satu.", "Pasal 2", "Dua.", "Pasal II", "Berlaku."])
    assert own_pasal(doc) == ["Pasal I", "Pasal II"]


def test_quoted_pasal_of_an_amended_law_is_not_taken_as_a_skipped_number():
    """UU 7/2021 amends laws with Arabic pasal. The quoted heading after "... berbunyi sebagai
    berikut:" ("Pasal 4", "Pasal 5" of the amended law) continued the sequence after the law's own
    Pasal 2 (the skip tolerance of ``misprinted``) and the real Pasal 3 to 5 were lost."""
    from hukum_rapih.pdf.structure import parse_lines

    head = ["UNDANG-UNDANG", "NOMOR 7 TAHUN 2021", "TENTANG", "CONTOH"]
    doc = parse_lines(head + [
        "Pasal 1", "Satu.", "Pasal 2",
        "Beberapa ketentuan dalam Undang-Undang Nomor 6 Tahun 1983 diubah sebagai berikut:",
        "1. Ketentuan ayat (1) Pasal 4 diubah sehingga berbunyi sebagai berikut:", "Pasal 4", "(1) Kutipan empat.",
        "2. Ketentuan ayat (1) Pasal 5 diubah sehingga berbunyi sebagai berikut:", "Pasal 5", "(1) Kutipan lima.",
        "Pasal 3", "Tiga.", "Pasal 4", "Empat.", "Pasal 5", "Lima."])
    assert [b.label for b in doc.blocks if b.kind == "pasal"] == [f"Pasal {k}" for k in range(1, 6)]
    assert not any("belongs" in w for w in doc.warnings)


def test_amending_penjelasan_puts_angka_above_ayat():
    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.akn.build import to_akn
    from hukum_rapih.pdf.structure import Block, Document

    doc = Document([
        Block("title", text="UNDANG-UNDANG"), Block("pasal", "Pasal I"), Block("text", text="Beberapa ketentuan diubah."),
        Block("pasal", "Pasal II"), Block("text", text="Berlaku."),
        Block("penjelasan", text="PENJELASAN"), Block("pasal_demi_pasal"), Block("p_pasal", "Pasal I"),
        Block("p_label", "Angka 9", "Pasal 77"), Block("p_label", "Ayat (5)", "Cukup jelas."),
        Block("p_label", "Angka 10", "Pasal 78"), Block("p_label", "Ayat (1)", "Cukup jelas."),
    ])
    text = to_bluebell(doc)
    assert "      PARA Angka 10" in text and "        PARA Ayat (1)" in text
    to_akn(text, "/akn/id/act/uu/2022/13", "act")


def test_quoted_wording_is_written_as_a_quote_under_its_change():               # UU 16/2019
    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.akn.build import to_akn_tree
    from hukum_rapih.akn.quotes import drop_quotes
    from hukum_rapih.corpus.reader_text import reader_text
    from hukum_rapih.sources.peraturan_go_id import measure

    doc = parse_lines(["UNDANG-UNDANG NOMOR 16 TAHUN 2019", "Menimbang : a. bahwa x;", "Pasal I",
                       "Beberapa ketentuan dalam Undang-Undang Nomor 1 Tahun 1974 diubah sebagai berikut:",
                       "1. Ketentuan Pasal 7 diubah sehingga berbunyi sebagai berikut:", "Pasal 7",
                       "(1) Perkawinan hanya diizinkan.", "(2) Dispensasi.", "2. Pasal 9 dihapus.",
                       "Pasal II", "Undang-Undang ini mulai berlaku pada tanggal diundangkan."])
    text = to_bluebell(doc)
    body = text[text.index("BODY"):]
    assert "      Ketentuan Pasal 7 diubah sehingga berbunyi sebagai berikut:\n\n      QUOTE\n        ART 7 -\n" \
           "          PARA (1)\n" in body
    assert "    POINT 2.\n      Pasal 9 dihapus." in body
    assert "ART 7" not in drop_quotes(text) and measure(text).pasal == 2
    read = reader_text(to_akn_tree(text, "/akn/id/act/uu/2019/16"))
    point = read["body"][0]["children"][1]["children"][0]
    assert [n["tag"] for n in point["children"]] == ["p", "quote"]
    assert point["children"][1]["children"][0]["num"] == "7"
    assert read["anchors"] == {"art_I": "pasal-i", "art_II": "pasal-ii"}     # Pasal 7 is the amended law's



LATE_VERB = ["2. Ketentuan huruf D Bab II sebagaimana tercantum", "dalam Lampiran I Undang-Undang Nomor 12 Tahun",
             "2011 tentang Pembentukan Peraturan Perundang-", "undangan sebagaimana telah diubah dengan Undang-",
             "Undang Nomor 15 Tahun 2019 tentang Perubahan atas", "Undang-Undang Nomor 12 Tahun 2011 tentang",
             "Pembentukan Peraturan Perundang-undangan diubah,", "sehingga menjadi sebagaimana tercantum dalam",
             "Lampiran I yang merupakan bagian tidak terpisahkan", "dari Undang-Undang ini."]
MISPRINTED_VERB = ["2. Pasal 31 ayat (5) di hapus.", "3. Ketentuan Pasal 31A diubah sehingga berbunyi sebagai berikut:",
                   "Pasal 31A", "Hakim wajib memeriksa."]


@pytest.mark.parametrize(("changes", "items"), [
    (LATE_VERB, ["a.", "1.", "2."]),            # 2026-12-19: UU 13/2022's point 18, "diubah" on its 7th line
    (MISPRINTED_VERB, ["a.", "1.", "2.", "3."]),   # UU 3/2009's point 10, "di hapus": the next line's verb
])
def test_a_change_whose_verb_comes_late_in_its_sentence_is_the_next_change(changes, items):
    # 2026-12-19: UU 13/2022's points 18 and 19 were read into the quoted Pasal 99 (rule S42)
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal I", "1. Ketentuan Pasal 99 diubah sehingga berbunyi sebagai berikut:",
                       "Pasal 99", "Ketentuan lebih lanjut diatur dengan Peraturan Presiden.", *changes,
                       "Pasal II", "Undang-Undang ini mulai berlaku pada tanggal diundangkan."])
    assert [b.label for b in kinds(doc, "item")] == items
