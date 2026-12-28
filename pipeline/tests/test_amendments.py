import pytest

from hukum_rapih.amendments import (
    Line,
    changes,
    delete_units,
    end_replaced_parts,
    instructions,
    lines,
    merged_lines,
    pasal_order,
)

AMENDING = """PREFACE
  UNDANG-UNDANG NOMOR 3 TAHUN 2020

BODY
  ART I -
    Beberapa ketentuan dalam Undang-Undang Nomor 4 Tahun 2009 diubah sebagai berikut:

    POINT 1.
      Ketentuan Pasal 4 diubah sehingga berbunyi sebagai berikut: Pasal 4

    PARA (1)
      Mineral dikuasai oleh negara.

    PARA (2)
      Penguasaan sebagaimana dimaksud dalam Pasal 4 ayat (1) diselenggarakan oleh:

    POINT a.
      Pemerintah Pusat; dan

    POINT b.
      Pemerintah Daerah. -12- 2. Pasal 7 dihapus.

    POINT 3.
      Di antara Pasal 27 dan Pasal 28 disisipkan 2 (dua) pasal, yakni Pasal 27A dan Pasal 278 sehingga berbunyi sebagai berikut: Pasal 27A Setiap orang wajib. Pasal 27B Ketentuan mengenai izin diatur dengan Peraturan Pemerintah.

    POINT 4.
      Ketentuan Pasal 5 tetap dengan perubahan penjelasan ayat (1) sehingga penjelasan Pasal 5 menjadi sebagaimana ditetapkan dalam penjelasan.

  ART II -
    Undang-Undang ini mulai berlaku pada tanggal diundangkan.

CONCLUSIONS
  Disahkan di Jakarta
"""


def test_instructions():
    found = instructions(AMENDING)
    assert [i.n for i in found] == [1, 2, 3, 4]
    p4 = found[0].pasal[0]
    assert (p4.num, p4.kind) == ("4", "diubah")
    assert p4.text.startswith("(1) Mineral dikuasai") and "-12-" not in p4.text
    assert [(ln.num, ln.indent) for ln in p4.lines] == [("(1)", 0), ("(2)", 0), ("a.", 1), ("b.", 1)]
    assert [(p.num, p.kind) for p in found[1].pasal] == [("7", "dihapus")]
    assert [(p.num, p.kind, p.text[:12]) for p in found[2].pasal] == [
        ("27A", "disisipkan", "Setiap orang"), ("27B", "disisipkan", "Ketentuan me")]
    assert found[3].pasal == []          # only the Penjelasan changed


def test_changes():
    assert changes(AMENDING) == {
        "diubah": ["4"], "disisipkan": ["27A", "27B"], "dihapus": ["7"]}


def test_definitions_are_numbered_lines():
    out = lines("Dalam Undang-Undang ini yang dimaksud dengan: 1. Mineral adalah senyawa. 2. Batubara "
                "adalah endapan. 3. Pertambangan adalah kegiatan.")
    assert [ln.num for ln in out] == [None, "1.", "2.", "3."]


def test_ocr_ayat_numbers_and_nested_definitions():
    out = lines("(1) Untuk kepentingan nasional. (21 Untuk melaksanakan. (3) Ketentuan ayat (l) diatur.")
    assert [(ln.num, ln.text[:12]) for ln in out] == [
        ("(1)", "Untuk kepent"), ("(2)", "Untuk melaks"), ("(3)", "Ketentuan ay")]
    assert out[2].text == "Ketentuan ayat (l) diatur."      # text itself is kept as read
    out = lines("Dalam Undang-Undang ini yang dimaksud dengan: 1. BUMN adalah badan usaha: "
                "a. seluruh modal; atau b. hak istimewa. 2. Anak Usaha adalah anak. 3. Persero.")
    assert [(ln.num, ln.indent) for ln in out] == [
        (None, 0), ("1.", 0), ("a.", 1), ("b.", 1), ("2.", 0), ("3.", 0)]


def law(pasal_i: str) -> str:
    """An amending law's stored text whose Pasal I reads ``pasal_i``."""
    return f"BODY\n  ART I -\n    {pasal_i}\n\n  ART II -\n    Undang-Undang ini mulai berlaku.\n"


def read(text: str) -> list[tuple[str, str, str]]:
    return [(p.num, p.kind, p.text) for i in instructions(text) for p in i.pasal]


def test_a_deleted_huruf_is_a_new_wording_of_its_pasal():         # UU 3/2020, instruction 51
    text = law("Beberapa ketentuan dalam Undang-Undang Nomor 4 Tahun 2009 diubah sebagai berikut: "
               "1. Ketentuan Pasal 65 diubah sehingga berbunyi sebagai berikut: Pasal 65 Badan Usaha wajib. "
               "2. Ketentuan huruf d Pasal 66 dihapus sehingga Pasal 66 berbunyi sebagai berikut: Pasal 66 "
               "Kegiatan dikelompokkan sebagai berikut: a. logam; b. bukan logam; c. batuan; dan d. Dihapus. "
               "3. Pasal 67 dihapus.")
    assert [(n, k) for n, k, _ in read(text)] == [("65", "diubah"), ("66", "diubah"), ("67", "dihapus")]
    assert read(text)[1][2].startswith("Kegiatan dikelompokkan")


def test_a_butir_printed_without_its_pasal_is_not_read():            # Perppu 3/2000
    text = law('Ketentuan Pasal 1 butir 1 diubah, sehingga berbunyi sebagai berikut: "1. Ketentuan Pasal 199 '
               'Undang-undang Nomor 25 Tahun 1997 mulai berlaku pada tanggal 1 Oktober 2002."')
    assert read(text) == [("1", "diubah", "")]


def test_the_pasal_named_after_sehingga_is_the_one_reworded():      # UU 10/2016, instruction 49
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Ketentuan ayat (2) dihapus sehingga Pasal 166 "
               "berbunyi sebagai berikut: Pasal 166 (1) Pendanaan dibebankan. (2) Dihapus. (3) Ketentuan lebih lanjut.")
    [p] = instructions(text)[0].pasal
    assert (p.num, p.kind, p.ayat) == ("166", "diubah", [])     # printed whole: all of it changes


def test_where_a_pasal_goes_names_no_changed_pasal():                # UU 5/2010, instruction 5
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Di antara Pasal 15 dan Bab VI disisipkan 1 (satu) "
               "pasal yakni Pasal 15A yang berbunyi sebagai berikut: Pasal 15A (1) Permohonan berdasarkan Pasal 15 "
               "Undang-Undang Nomor 22 Tahun 2002 diselesaikan. (2) Terhadap terpidana mati.")
    assert [(n, k, t[:14]) for n, k, t in read(text)] == [("15A", "disisipkan", "(1) Permohonan")]


def test_the_second_pasal_of_a_place_may_lack_its_word():             # UU 11/2020, UU 4/2009
    text = law("Di antara Pasal 128 dan 129 disisipkan 1 (satu) pasal, yakni Pasal 128A sehingga berbunyi "
               "sebagai berikut: Pasal 128A Perlakuan tertentu.")
    assert read(text) == [("128A", "disisipkan", "Perlakuan tertentu.")]


def test_a_pasal_put_in_before_another():                              # UU 28/2007, instruction 57
    text = law("Sebelum Pasal 44 dalam BAB IX disisipkan 1 (satu) pasal, yakni Pasal 43A yang berbunyi sebagai "
               "berikut: Pasal 43A Bukti permulaan.")
    assert read(text) == [("43A", "disisipkan", "Bukti permulaan.")]


def test_an_inserted_pasal_ends_in_a_letter_even_when_printed_as_a_digit():  # UU 1/2025, UU 35/2014
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Di antara Pasal 3L dan Pasal 4 disisipkan 3 (tiga) "
               "pasal, yakni Pasal 3N, Pasal 30, dan Pasal 3P sehingga berbunyi sebagai berikut: Pasal 3N Satu. "
               "Pasal 30 Dua. Pasal 3P Tiga. 2. Di antara Pasal 76H dan Pasal 77 disisipkan 1 (satu) pasal, yakni "
               "Pasal 761 sehingga berbunyi sebagai berikut: Pasal 761 Empat.")
    assert read(text) == [("3N", "disisipkan", "Satu."), ("3O", "disisipkan", "Dua."),
                          ("3P", "disisipkan", "Tiga."), ("76I", "disisipkan", "Empat.")]


def test_a_list_of_inserted_pasal_ends_at_a_count_and_a_letter_may_stand_apart():  # UU 18/2025, UU 3/2015
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Di antara Pasal 17 dan Pasal 18 disisipkan 1 (satu) "
               "pasal, yakni Pasal 17A dan 6 (enam) bab, yakni BAB VIA sampai BAB VIF sehingga berbunyi sebagai "
               "berikut: Pasal 17A Satu. 2. Di antara Pasal 23 dan Pasal 24 disisipkan 2 (dua) pasal yakni Pasal 23A "
               "dan Pasal 23B sehingga berbunyi sebagai berikut: Pasal 23A Dua. Pasal 23 B (1) Tiga.")
    assert read(text) == [("17A", "disisipkan", "Satu."), ("23A", "disisipkan", "Dua."),
                          ("23B", "disisipkan", "(1) Tiga.")]


def test_one_change_without_a_number():                             # Perppu 4/2009
    text = law("Ketentuan dalam Undang-Undang Nomor 30 Tahun 2002 tentang Komisi Pemberantasan Tindak Pidana "
               "Korupsi, diubah dengan menambahkan 2 (dua) pasal di antara Pasal 33 dan Pasal 34 yakni Pasal 33A "
               "dan Pasal 33B, yang berbunyi sebagai berikut: Pasal 33A (1) Dalam hal terjadi kekosongan. "
               "(2) Anggota sementara. Pasal 33B Masa jabatan.")
    assert [(n, k, t[:9]) for n, k, t in read(text)] == [("33A", "disisipkan", "(1) Dalam"),
                                                        ("33B", "disisipkan", "Masa jaba")]


def test_old_wording_and_a_quoted_pasal():                          # Perppu 14/1960
    text = law('Diantara pasal 5 dan pasal 6 dari Undang-undang No. 12 tahun 1951 (Lembaran-Negara tahun 1951 '
               'No. 80) tentang penghapusan Badan Hukum Algemene Volkscredietbank, ditambahkan satu pasal 5a yang '
               'berbunyi sebagai berikut: "Pasal 5a. Bank Rakyat Indonesia dapat memegang benda-benda menurut '
               'hukum adat".')
    assert read(text) == [("5a", "disisipkan", "Bank Rakyat Indonesia dapat memegang benda-benda menurut hukum adat.")]


def test_an_old_law_with_arabic_pasal_and_one_change():             # UU 2/1967
    text = ('BODY\n  ART 1 -\n    Menyetujui perubahan pasal 2 Undang-undang No. 9 tahun 1966 sehingga berbunyi '
            'sebagai berikut: "Pelaksanaan tersebut pada pasal 1 diatur sesuai dengan Articles of Agreement."\n\n'
            '  ART 2 -\n    Undang-undang ini mulai berlaku pada hari diundangkan.\n')
    assert read(text) == [("2", "diubah", "Pelaksanaan tersebut pada pasal 1 diatur sesuai dengan Articles of Agreement.")]


def test_an_old_list_is_not_read_in_part():                         # UU 21/1948
    text = ('BODY\n  ART 1 -\n    Undang-undang pajak radio (Undang-undang No. 12 tahun 1947) diubah dan ditambah '
            'sebagai berikut: I. Semua perkataan "pesawat penerimaan radio" harus dibaca "pesawat penerima radio". '
            'II. Pasal 3 diubah sebagai berikut: (1) Dibebaskan dari pajak.\n\n'
            '  ART 2 -\n    Undang-undang ini mulai berlaku pada hari diundangkan.\n')
    assert instructions(text) == []                     # so the amendment stays marked unread
    text = ('BODY\n  ART 1 -\n    Pada huruf c dari pasal 1 ayat 1 Undang-undang Nomor 21 tahun 1952, ditambah kata '
            '"Ketua".\n\n  ART 2 -\n    Huruf g dari pasal 1 ayat 1 dicabut dan diganti dengan huruf g baru yang '
            'berbunyi sebagai berikut: g. "Ketua Majelis".\n\n'
            '  ART 3 -\n    Undang-undang ini mulai berlaku pada hari diundangkan.\n')   # UU 17/1961
    assert instructions(text) == []
    text = ('BODY\n  ART 1 -\n    PARA (1)\n      Pasal 21 Undang-undang No. 11 tahun 1966 ditambah dengan ayat (2) '
            'baru, yang berbunyi sebagai berikut: Dengan berlakunya Undang-undang ini maka tidak berlaku.\n\n'
            '    PARA (2)\n      Ayat (2) Pasal 21 Undang-undang No. 11 tahun 1966 menjadi ayat (3).\n\n'
            '  ART 2 -\n    Undang-undang ini mulai berlaku pada hari diundangkan.\n')   # UU 4/1967
    assert instructions(text) == []


def test_an_instruction_not_recognised_is_kept_unread():            # UU 5/1975
    text = law('Beberapa ketentuan diubah sebagai berikut: 1. Pada Pasal 1 ayat (3) huruf b, perkataan "utusan" '
               'dihapus. 2. Pasal 44 dihapus. 3. Ketentuan Pasal 45 diganti dengan ketentuan yang berbunyi sebagai '
               'berikut: "Semua Anggota berakhir keanggotaannya". 4. Pada Pasal 46 kata "lama" diganti "baru". '
               '5. Pasal 47 dihapus.')
    found = instructions(text)
    assert [(i.header[:14], [(p.num, p.kind, p.text) for p in i.pasal]) for i in found] == [
        ("1. Pada Pasal ", []), ("Pasal 44 dihap", [("44", "dihapus", "")]),
        ("Ketentuan Pasa", [("45", "diubah", "Semua Anggota berakhir keanggotaannya.")]),
        ("4. Pada Pasal ", []), ("Pasal 47 dihap", [("47", "dihapus", "")])]
    assert all(i.affects_wording for i in found)
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Pasal 3 dihapus. 2. Pasal 4 dihapus. 2. Pasal 5 dihapus. "
               "4. Pasal 6 dihapus.")                   # UU 2/2018 prints "4." twice
    assert [p.num for i in instructions(text) for p in i.pasal] == ["3", "4", "5", "6"]
    assert all(i.pasal for i in instructions(text))


def test_the_other_ways_an_instruction_starts():   # found by numbers skipped, 2026-11-28 (HEAD's comment)
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Pasal 79 diubah sehingga berbunyi sebagai berikut: "
               "Pasal 79 Putusan. 2. Di antara ketentuan Pasal 80C dan Pasal 81 disisipkan 1 (satu) pasal, yakni "
               "Pasal 80D yang berbunyi sebagai berikut: Pasal 80D Kode etik. 3. Menambah dua ketentuan baru di antara "
               "Pasal 17 dan Pasal 18 yang dijadikan Pasal 17A dan Pasal 17B, yang masing-masing berbunyi sebagai "
               "berikut: Pasal 17A Satu. Pasal 17B Dua. 4. Ketentuan Pasal 1 disempurnakan, sehingga berbunyi sebagai "
               "berikut: Pasal 1 Pajak. 5. Mengubah judul Bab IV sehingga judul Bab IV berbunyi sebagai berikut: BAB IV "
               "PIALANG BERJANGKA 6. Frasa Bagian Pertama Pengertian pada BAB I KETENTUAN UMUM dihapus. 7. Bab VI dihapus.")
    assert [([(p.num, p.kind, p.text) for p in i.pasal], i.affects_wording) for i in instructions(text)] == [
        ([("79", "diubah", "Putusan.")], True), ([("80D", "disisipkan", "Kode etik.")], True),
        ([("17A", "disisipkan", "Satu."), ("17B", "disisipkan", "Dua.")], True), ([("1", "diubah", "Pajak.")], True),
        ([], False), ([], False), ([], True)]           # a heading, a heading, a BAB with its pasal
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Menambah 1 (satu) bagian dalam Bab IV, yakni Bagian "
               "Ketiga sehingga berbunyi sebagai berikut: Bagian Ketiga Pedagang Berjangka Pasal 35A (1) Kegiatan "
               "usaha. Pasal 35B Pedagang. 2. Menambah dua ketentuan baru di antara Pasal 44 dan Pasal 45 yang "
               "dijadikan Pasal 44A, yang masing-masing berbunyi berikut: Pasal 44A Penyidik.")
    assert [(n, k, t) for n, k, t in read(text)] == [     # UU 10/2011, UU 9/1994
        ("35A", "disisipkan", "(1) Kegiatan usaha."), ("35B", "disisipkan", "Pedagang."),
        ("44A", "disisipkan", "Penyidik.")]


def test_a_long_header_is_one_instruction():                        # UU 3/2020, instruction 1
    angka = ", ".join(f"angka {k}" for k in range(1, 60))
    text = law(f"Beberapa ketentuan diubah sebagai berikut: 1. Ketentuan Pasal 1 {angka} diubah, angka 8 dihapus, "
               "di antara angka 35 dan angka 36 disisipkan 1 (satu) angka, yakni angka 35a, sehingga Pasal 1 berbunyi "
               "sebagai berikut: Pasal 1 Dalam Undang-Undang ini yang dimaksud dengan: 1. Mineral. 2. Batubara. "
               "3. Tambang. 2. Pasal 7 dihapus.")
    assert [(n, k, t[:10]) for n, k, t in read(text)] == [("1", "diubah", "Dalam Unda"), ("7", "dihapus", "")]


def test_the_colon_after_sebagai_berikut_may_be_missing():          # UU 19/2019, instruction 2
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Ketentuan Pasal 1 diubah sehingga berbunyi "
               "sebagai berikut: Pasal 1 Satu. 2. Ketentuan Pasal 3 diubah sehingga berbunyi sebagai berikut "
               "Pasal 3 Komisi adalah lembaga negara.")
    assert read(text)[1] == ("3", "diubah", "Komisi adalah lembaga negara.")


def test_headings_and_the_penjelasan_are_not_pasal_wording():      # UU 1/2025, UU 5/2018
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Setelah Bagian Kesatu ditambahkan 1 (satu) "
               "bagian, yakni Bagian Kedua sehingga berbunyi sebagai berikut: Bagian Kedua Organ "
               "2. Di antara Pasal 3L dan Pasal 4 disisipkan 1 (satu) pasal, yakni Pasal 3M sehingga berbunyi "
               "sebagai berikut: Pasal 3M Organ terdiri atas Menteri. 3. Ketentuan Pasal 43 tetap, penjelasan "
               "Pasal 43 diubah sebagaimana tercantum dalam penjelasan pasal demi pasal.")
    found = instructions(text)
    assert [(i.pasal == [], i.affects_wording) for i in found] == [(True, False), (False, True), (True, False)]
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Ketentuan Pasal 3 ayat (2) dan ayat (3) diubah, ayat (4) "
               "tetap, dan penjelasan ayat (4) diubah, sehingga Pasal 3 berbunyi sebagai berikut: Pasal 3 (1) Satu. "
               "(2) Dua. (3) Tiga. (4) Empat. 2. Ketentuan Pasal 71 tetap, dengan perubahan penjelasan Pasal 71 "
               "ayat (2), sehingga penjelasan Pasal 71 menjadi sebagaimana ditetapkan dalam penjelasan.")
    assert [(i.pasal[0].num if i.pasal else None, i.affects_wording) for i in instructions(text)] == [
        ("3", True), (None, False)]                     # UU 2/2010, UU 8/2015


def test_a_chapter_with_its_pasal():                                # UU 2/2022, instruction 42
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Ketentuan Bab VII diubah sehingga Bab VII berbunyi "
               "sebagai berikut: BAB VII PARTISIPASI MASYARAKAT Pasal 62 (1) Masyarakat berhak memberi masukan. "
               "(2) Ketentuan sebagaimana dimaksud dalam Pasal 62 ayat (1) diatur. Pasal 63 Masyarakat wajib menjaga.")
    assert [(n, k, t[:15]) for n, k, t in read(text)] == [("62", "diubah", "(1) Masyarakat "),
                                                         ("63", "diubah", "Masyarakat waji")]


def test_a_change_of_one_ayat_is_read_as_that_ayat():               # Perppu 5/2008, Perppu 2/2008
    text = law("Ketentuan Pasal 37A ayat (1) Undang-Undang Nomor 6 Tahun 1983 sebagaimana telah beberapa kali "
               "diubah dengan Undang-Undang: a. Nomor 9 Tahun 1994; b. Nomor 28 Tahun 2007, diubah sehingga berbunyi "
               "sebagai berikut: Pasal 37A (1) Wajib Pajak dapat diberikan pengurangan sanksi.")
    [p] = instructions(text)[0].pasal
    assert (p.num, p.ayat, [(ln.num, ln.text[:10]) for ln in p.lines]) == ("37A", ["(1)"], [("(1)", "Wajib Paja")])
    text = law("Ketentuan Pasal 11 ayat (2) dan ayat (5) Undang-Undang Nomor 23 Tahun 1999 tentang Bank Indonesia "
               "diubah sehingga berbunyi sebagai berikut: Pasal 11 (1) Bank Indonesia dapat memberikan kredit. "
               "(2) Pemberian kredit wajib dijamin. (5) Dalam hal krisis.")
    assert instructions(text)[0].pasal[0].ayat == []    # the pasal printed whole
    text = law('Pasal 41 ayat (1) Undang-undang Darurat No. 7 tahun 1955 diubah sehingga berbunyi sebagai berikut: '
               '"Pada tiap-tiap Pengadilan Tinggi diadakan Pengadilan Tinggi Ekonomi".')
    [p] = instructions(text)[0].pasal                   # Perppu 36/1960: the one ayat, unnumbered
    assert (p.num, p.ayat, [(ln.num, ln.text[:12]) for ln in p.lines]) == ("41", ["(1)"], [("(1)", "Pada tiap-ti")])
    text = law("Pasal 2, Pasal 3 ayat (2), Pasal 9, diubah dan ditambah sehingga berbunyi sebagai berikut: Pasal 2 "
               "Tugas Dewan. Pasal 3 ayat (2) Jumlah Anggota 45 orang. Pasal 9 Sebelum memangku jabatannya.")
    assert [(p.num, p.ayat, p.lines[0].num) for p in instructions(text)[0].pasal] == [
        ("2", [], None), ("3", ["(2)"], "(2)"), ("9", [], None)]           # UU 4/1978


def test_new_ayat_replace_or_join_those_of_the_pasal():
    old = [Line("(1)", "Negara Indonesia ialah Negara Kesatuan.", 0), Line("(2)", "Kedaulatan di tangan rakyat.", 0),
           Line("a.", "huruf", 1)]
    new = [Line("(2)", "Kedaulatan berada di tangan rakyat.", 0), Line("(3)", "Negara hukum.", 0)]
    assert [(ln.num, ln.text[:10]) for ln in merged_lines(old, new, ["(2)", "(3)"])] == [
        ("(1)", "Negara Ind"), ("(2)", "Kedaulatan"), ("(3)", "Negara huk")]
    assert [ln.num for ln in merged_lines(old, [Line("(1a)", "Sisipan.", 0)], ["(1a)"])] == ["(1)", "(1a)", "(2)", "a."]
    single = [Line(None, "Presiden menyatakan perang.", 0)]   # a pasal without ayat takes the new ones
    assert merged_lines(single, new, ["(2)", "(3)"]) == new
    assert merged_lines(old, new, []) == new


UUD_AMENDMENT = """PREFACE
  PERUBAHAN KETIGA UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945

PREAMBLE
  Majelis Permusyawaratan Rakyat, berdasarkan Pasal 37 Undang-Undang Dasar Negara Republik Indonesia Tahun 1945, \
mengubah dan/atau menambah Pasal 1 Ayat (2) dan (3); Pasal 3 Ayat (1), (3) dan (4); Pasal 7A, Bab VIIA, Pasal 22C \
Ayat (1) dan (2); dan Pasal 23 D Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 sehingga selengkapnya \
menjadi berbunyi sebagai berikut:

BODY
  ART 1 -
    (2) Kedaulatan berada di tangan rakyat. (3) Negara Indonesia adalah negara hukum. Pasal 3

    PARA (1)
      Majelis berwenang mengubah Undang-Undang Dasar. (3) Majelis melantik Presiden. (4) Majelis \
memberhentikan Presiden. Pasal 7A Presiden dapat diberhentikan. BAB VIIA DEWAN PERWAKILAN DAERAH Pasal 22C (1) \
Anggota dipilih. (2) Jumlahnya sama. Pasal 23D Negara memiliki suatu bank sentral. Naskah perubahan ini merupakan \
bagian tak terpisahkan.

CONCLUSIONS
  Ditetapkan di Jakarta
"""


def test_an_ayat_named_in_a_sentence_starts_no_ayat():               # Perppu 2/2022, UU 13/2003 Pasal 88D
    text = law("Ketentuan Pasal 88 diubah sehingga berbunyi sebagai berikut: Pasal 88 (1) Upah sebagaimana "
               "dimaksud dalam Pasal 87 ayat (1) dan ayat (2) dihitung dengan formula. (2) Formula memuat inflasi.")
    lines = instructions(text)[0].pasal[0].lines
    assert [(line.num, line.text) for line in lines] == [
        ("(1)", "Upah sebagaimana dimaksud dalam Pasal 87 ayat (1) dan ayat (2) dihitung dengan formula."),
        ("(2)", "Formula memuat inflasi.")]


@pytest.mark.parametrize(("printed", "labels"), [
    # Perppu 2/2022, UU 13/2003: Pasal 37, Pasal 156, Pasal 154A
    ("terdiri atas: a instansi pemerintah; dan b lembaga swasta.", ["a.", "b."]),
    ("yaitu: a. satu; b. dua; c. tiga; d. empat; e. lima; f. enam; 8 masa kerja; h. delapan.", list("abcdefgh")),
    ("yaitu: " + " ".join(f"{c}. isi;" for c in "abcdefghijk") + " 1. ditahan; m. sakit.", list("abcdefghijklm")),
    # UU 30/2009 Pasal 5, UU 31/2004 Pasal 7, UU 2/2012 Pasal 10, UU 32/2009 Pasal 63
    ("yaitu: " + " ".join(f"{c}. isi;" for c in "abcdefghi") + " 3. harga; k. sewa.", list("abcdefghijk")),
    ("yaitu: " + " ".join(f"{c}. isi;" for c in "abcdefghijklmn") + " dan 0. cemar.", list("abcdefghijklmno")),
    ("yaitu: " + " ".join(f"{c}. isi;" for c in "abcdefghijklmnopqrstu") + " V. wisata.", list("abcdefghijklmnopqrstuv")),
    ("yaitu: " + " ".join(f"{c}. isi;" for c in "abcdefghijklmnopqrstuvwxyz") + " dan aa. hukum.",
     [*"abcdefghijklmnopqrstuvwxyz", "aa"]),
])
def test_a_point_without_its_dot_or_read_as_a_digit_keeps_its_place(printed, labels):
    text = law("Ketentuan Pasal 37 diubah sehingga berbunyi sebagai berikut: Pasal 37 Pelaksana " + printed)
    assert [line.num.rstrip(".") for line in instructions(text)[0].pasal[0].lines if line.num] == \
        [label.rstrip(".") for label in labels]


def test_a_misprinted_inserted_pasal_takes_the_number_of_its_heading():     # UU 11/2020, UU 40/2007
    text = law("Di antara Pasal 153 dan Pasal 154 disisipkan 2 (dua) pasal, yakni Pasal 153A dan Pasal 152B "
               "sehingga berbunyi sebagai berikut: Pasal 153A Satu. Pasal 153B Dua.")
    assert read(text) == [("153A", "disisipkan", "Satu."), ("153B", "disisipkan", "Dua.")]


@pytest.mark.parametrize(("header", "expected"), [
    # UU 11/2020: UU 30/2014, UU 41/2009; Perppu 2/2022: UU 40/2004
    (("Di antara Pasal 1 angka 19 dan Pasal 1 angka 20 disisipkan 1 (satu) angka baru, yakni angka 19a schingga "
     "berbunyi: Pasal 1 Izin."), [("1", "diubah", "Izin.")]),
    ("Ketentuan Pasal 73 diubah sehingga berbunyi sebagai berkut: Pasal 73 Setiap.", [("73", "diubah", "Setiap.")]),
    (("Di antara Pasal 46 dan Pasal 47 disisipkan 1 (satu) Bagian yakni Bagian Ketujuh Jaminan sehingga berbunyi "
     "sebagai berikut: Bagian Ketujuh Jaminan Pasal 46A Satu. Pasal 46B Dua."),
     [("46A", "disisipkan", "Satu."), ("46B", "disisipkan", "Dua.")]),
    # Perppu 2/2022, UU 17/2019: the heading is printed twice
    ("Ketentuan Pasal 73 diubah sehingga berbunyi sebagai berikut: Pasal 73 Pasal 73 Setiap Orang.",
     [("73", "diubah", "Setiap Orang.")]),
])
def test_wordings_of_cipta_kerja(header, expected):
    assert read(law(header)) == expected


def test_a_heading_changed_by_its_small_letters_is_an_instruction_of_its_own():     # UU 30/2014, twice
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Pasal 38 dihapus. 2. Judul bagian kelima dalam BAB VII "
               "diubah sehingga berbunyi sebagai berikut: Bagian Kelima Izin 3. Pasal 39 dihapus.")
    assert [(i.n, [p.num for p in i.pasal], i.affects_wording) for i in instructions(text)] == [
        (1, ["38"], True), (2, [], False), (3, ["39"], True)]


def test_a_letter_read_as_a_digit_is_told_by_the_order_of_the_list():             # UU 11/2020, UU 27/2007
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Pasal 22 dihapus. 2. Ketentuan Pasal 228 diubah "
               "sehingga berbunyi sebagai berikut: Pasal 228 Laut. 3. Pasal 23 dihapus.")
    assert [num for num, _, _ in read(text)] == ["22", "22B", "23"]


def test_pasal_named_after_the_bab_they_come_with_are_inserted():                 # Perppu 2/2022, UU 33/2014
    text = law("Di antara BAB VII dan BAB VIII disisipkan 2 (dua) bab dan 2 (dua) pasal, yakni BAB VIIA dan BAB VIIB "
               "serta Pasal 52A dan Pasal 52B sehingga berbunyi sebagai berikut: BAB VIIA LAYANAN Pasal 52A Satu. "
               "BAB VIIB DANA Pasal 52B Dua.")
    assert read(text) == [("52A", "disisipkan", "Satu."), ("52B", "disisipkan", "Dua.")]


def test_a_skipped_instruction_on_the_penjelasan_only_leaves_the_text_complete():    # UU 39/2007, instruction 4
    text = law("Beberapa ketentuan diubah sebagai berikut: 1. Pasal 3 dihapus. 2. Pasal 4 tetap dengan perubahan "
               "penjelasan Pasal 4 ayat (2) sehingga penjelasan Pasal 4 menjadi lain. 3. Pasal 5 dihapus.")
    assert [(i.n, i.affects_wording) for i in instructions(text)] == [(1, True), (2, False), (3, True)]


BASE_WITH_UNITS = """BODY

  CHAPTER I - UMUM

    ART 1 -
      Satu.

  CHAPTER II - TARIF

    PART Kesatu - Umum

      ART 2 -
        Dua.

    PART Kedua - Denda

      ART 3 -
        Tiga.

      SUBPART 1 - Bunga

        ART 4 -
          Empat.

  CHAPTER III - PIDANA

    PART Kedua - Penyidikan

      ART 5 -
        Lima.

  CHAPTER IV - PENUTUP

    ART 6 -
      Enam.

ATTACHMENT
  HEADING PENJELASAN

  ART 5 -
    Cukup jelas.
"""


@pytest.mark.parametrize("list_of_changes, expected", [
    ("1. Pasal 1 dihapus. 2. BAB II dihapus. 3. Pasal 6 dihapus.", ["2", "3", "4"]),                  # UU 18/2025
    ("1. Pasal 1 dihapus. 2. Bagian Kedua BAB II dihapus. 3. Pasal 6 dihapus.", ["3", "4"]),         # UU 18/2025
    ("1. Pasal 1 dihapus. 2. Bagian Kedua Bab III dihapus. 3. Pasal 6 dihapus.", ["5"]),
    ("1. Pasal 4 dihapus. 2. Ketentuan Bagian Kedua dihapus. 3. Pasal 6 dihapus.", ["5"]),            # UU 39/2007
    ("1. Pasal 1 dihapus. 2. BAB II dihapus. 3. Pasal 3 dihapus.", ["2", "4"]),
    ("1. Pasal 1 dihapus. 2. Judul Bagian Kedua Bab II dihapus. 3. Pasal 6 dihapus.", []),           # UU 18/2025
])
def test_a_unit_deleted_whole_deletes_its_pasal(list_of_changes, expected):
    found = delete_units(instructions(law(f"Beberapa ketentuan diubah sebagai berikut: {list_of_changes}")),
                         BASE_WITH_UNITS)
    assert [(p.num, p.kind) for p in found[1].pasal] == [(num, "dihapus") for num in expected]
    assert found[1].affects_wording is bool(expected)


@pytest.mark.parametrize("list_of_changes, unread", [
    ("1. Pasal 1 dihapus. 2. BAB III dihapus. 3. Pasal 5 dihapus.", False),      # UU 14/2025: only the heading is left
    ("1. BAB IX dihapus. 2. Pasal 5 dihapus.", False),                           # UU 8/2015: a heading not in the text
    ("1. BAB IX dihapus. 2. BAB III dihapus.", True),                            # nothing says what it held
])
def test_a_deleted_unit_without_pasal_of_its_own(list_of_changes, unread):
    found = delete_units(instructions(law(f"Beberapa ketentuan diubah sebagai berikut: {list_of_changes}")),
                         BASE_WITH_UNITS)
    first = next(i for i in found if "BAB" in i.header)
    assert (first.pasal, first.affects_wording) == ([], unread)


def test_pasal_go_from_z_to_aa():                                        # UU 1/2025, UU 19/2003
    assert sorted(["4", "3B", "3AA", "3", "3Z", "3A"], key=pasal_order) == ["3", "3A", "3B", "3Z", "3AA", "4"]


def test_the_mpr_names_what_it_changes_then_prints_only_that():     # UUD 1945, Perubahan Ketiga
    lead, chapter = instructions(UUD_AMENDMENT)
    assert [(p.num, p.kind, p.ayat) for p in lead.pasal] == [
        ("1", "diubah", ["(2)", "(3)"]), ("3", "diubah", ["(1)", "(3)", "(4)"]), ("7A", "diubah", []),
        ("22C", "diubah", ["(1)", "(2)"]), ("23D", "diubah", [])]
    assert lead.pasal[2].text == "Presiden dapat diberhentikan."         # the BAB heading is not its text
    assert lead.pasal[4].text == "Negara memiliki suatu bank sentral."
    assert (chapter.header, chapter.pasal, chapter.affects_wording) == ("Bab VIIA", [], False)


def test_the_first_two_amendments_of_the_uud_word_their_lead_in_their_own_way():     # Perubahan Pertama, Kedua
    text = ("PREAMBLE\n  P. Majelis Permusyawaratan Rakyat mengubah Pasal 5 Ayat (1), Pasal19, pasal 28I, dan Pasal 30 "
            "Undang-Undang Dasar Negara Republik Indonesia 1945 sehingga selengkapnya berbunyi sebagai berikut:\n\n"
            "BODY\n  ART 5 -\n    PARA (1)\n      Presiden berhak mengajukan.\n\n  ART 19 -\n    Anggota dipilih.\n\n"
            "  ART 281 -\n    Hak untuk hidup.\n\n  ART 30 -\n    Usaha pertahanan.\n")
    assert [(p.num, p.ayat, p.text) for p in instructions(text)[0].pasal] == [
        ("5", ["(1)"], "(1) Presiden berhak mengajukan."), ("19", [], "Anggota dipilih."),
        ("28I", [], "Hak untuk hidup."), ("30", [], "Usaha pertahanan.")]


@pytest.mark.parametrize("lead, printed, changed", [
    ("Pasal 27 Ayat (3)", "PARA (1)\n      Bela negara.", [("(3)", "Bela negara.")]),              # Perubahan Kedua
    ("Pasal 13 ayat (2)", "PARA (3)\n      Mengangkat duta.\n\n    PARA (4)\n      Menerima duta.",    # Pertama
     [("(2)", "Mengangkat duta."), ("(3)", "Menerima duta.")]),
    ("Pasal 26 Ayat (2) dan Ayat (3)", "PARA (2)\n      Penduduk.\n\n    PARA (3)\n      Hal-hal.",
     [("(2)", "Penduduk."), ("(3)", "Hal-hal.")]),
])
def test_an_ayat_printed_under_another_number_is_the_one_the_mpr_names(lead, printed, changed):
    pasal = lead.split()[1]
    text = (f"PREAMBLE\n  P. Majelis Permusyawaratan Rakyat mengubah {lead} Undang-Undang Dasar Negara Republik "
            f"Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut:\n\nBODY\n  ART {pasal} -\n    {printed}\n")
    [change] = instructions(text)[0].pasal
    assert change.ayat == [label for label, _ in changed]
    assert [(line.num, line.text) for line in change.lines] == changed


def test_pasal_23_of_the_uud_is_changed_whole():      # Perubahan Ketiga: its ayat (4) and (5) moved to 23C and 23E
    text = ("PREAMBLE\n  P. Majelis Permusyawaratan Rakyat mengubah dan/atau menambah Pasal 23 Ayat (1) dan (2) "
            "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut:\n\n"
            "BODY\n  ART 23 -\n    PARA (1)\n      Anggaran.\n\n    PARA (2)\n      Rancangan.\n")
    [change] = instructions(text)[0].pasal
    assert (change.ayat, [line.num for line in change.lines]) == ([], ["(1)", "(2)"])


def test_a_part_without_a_number_is_not_the_text_of_the_pasal_before_it():        # Perubahan Keempat, Pasal 37
    text = ("PREAMBLE\n  P. Pengubahan dan/atau penambahan Pasal 37 ayat (1) Undang-Undang Dasar Negara Republik "
            "Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut.\n\nBODY\n  ART 37 -\n    PARA (1)\n"
            "      Usul perubahan.\n\n  CHAPTER - ATURAN PERALIHAN\n\n    ART I -\n      Peraturan yang ada berlaku.\n")
    [change] = instructions(text)[0].pasal
    assert change.text == "(1) Usul perubahan."


KEEMPAT = """PREAMBLE
  P. menetapkan: (c) Pengubahan penomoran Pasal 3 ayat (3) dan ayat (4) Perubahan Ketiga Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 menjadi Pasal 3 ayat (2) dan ayat (3); Pasal 25E Perubahan Kedua Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 menjadi Pasal 25A. (e) Pengubahan dan/atau penambahan Pasal 16; Aturan Peralihan Pasal I dan II; Aturan Tambahan Pasal I dan II Undang-Undang Dasar Negara Republik Indonesia Tahun 1945 sehingga selengkapnya berbunyi sebagai berikut.

BODY
  ART 16 -
    Presiden membentuk suatu dewan.

  CHAPTER - ATURAN PERALIHAN

    ART I -
      Peraturan yang ada berlaku.

    ART II -
      Lembaga yang ada berfungsi.

  CHAPTER - ATURAN TAMBAHAN

    ART I -
      Majelis ditugasi meninjau.

    ART III -
      Undang-Undang Dasar terdiri atas Pembukaan dan pasal-pasal.

      Perubahan tersebut diputuskan dalam rapat paripurna.
"""


def test_the_aturan_of_the_uud_are_named_with_their_part():        # Perubahan Keempat, "Pasal III" for Tambahan II
    lead = instructions(KEEMPAT)[0]
    assert [(p.num, p.kind, p.text) for p in lead.pasal] == [
        ("16", "diubah", "Presiden membentuk suatu dewan."),
        ("I (Aturan Peralihan)", "diubah", "Peraturan yang ada berlaku."),
        ("II (Aturan Peralihan)", "diubah", "Lembaga yang ada berfungsi."),
        ("I (Aturan Tambahan)", "diubah", "Majelis ditugasi meninjau."),
        ("II (Aturan Tambahan)", "diubah", "Undang-Undang Dasar terdiri atas Pembukaan dan pasal-pasal.")]


def test_a_pasal_or_ayat_that_only_gets_another_number():          # Perubahan Keempat, 25E and Pasal 3
    renumbered = instructions(KEEMPAT)[1]
    assert [(p.num, p.kind, p.ayat, p.renumbered) for p in renumbered.pasal] == [
        ("3", "dinomori", ["(3)", "(4)"], {"(3)": "(2)", "(4)": "(3)"}), ("25E", "dinomori", [], {"25E": "25A"})]
    assert "25E" not in changes(KEEMPAT)["diubah"]


def test_a_part_printed_anew_ends_the_pasal_it_leaves_out():        # the Aturan Peralihan of 1945 had four
    base = ("BODY\n  ART 37 -\n    Isi.\n\n  CHAPTER - ATURAN PERALIHAN\n\n    ART I -\n      Satu.\n\n"
            "    ART II -\n      Dua.\n\n    ART III -\n      Tiga.\n")
    lead = end_replaced_parts(instructions(KEEMPAT), base)[0]
    assert [p.num for p in lead.pasal if p.kind == "dihapus"] == ["III (Aturan Peralihan)"]


def test_the_aturan_come_after_the_numbered_pasal():
    nums = ["I (Aturan Tambahan)", "II (Aturan Peralihan)", "37", "I (Aturan Peralihan)", "5A"]
    assert sorted(nums, key=pasal_order) == [
        "5A", "37", "I (Aturan Peralihan)", "II (Aturan Peralihan)", "I (Aturan Tambahan)"]
