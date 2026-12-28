"""Penjelasan, Lampiran and the copy certification after a law's closing."""

import pymupdf
import pytest

from hukum_rapih.pdf.structure import parse_lines, parse_pdf


def kinds(doc, kind):
    return [b for b in doc.blocks if b.kind == kind]


def pdf(path, lines):
    doc = pymupdf.open()
    page = doc.new_page()
    for i, ln in enumerate(lines):
        page.insert_text((72, 72 + 16 * i), ln, fontsize=10)
    doc.save(path)
    return path


def test_penjelasan_umum_on_one_line():                           # UU 25/1956
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "PENJELASAN UMUM", "Teks umum."])
    assert [b.kind for b in doc.blocks][-3:] == ["penjelasan", "umum", "text"]


def test_penjelasan_heading_with_a_full_stop():                     # UU 3/1949, UU 4/1956
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "MEMORI PENJELASAN.", "Teks."])
    assert any(b.kind == "penjelasan" for b in doc.blocks)


def test_penjelasan_with_lettered_sections():                       # UU 6/1967
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "PENJELASAN ATAS UNDANG-UNDANG No. 6 TAHUN 1967",
                       "A. PENJELASAN UMUM.", "Teks.", "B. PENJELASAN PASAL DEMI PASAL.", "Pasal 1", "Cukup jelas."])
    assert [b.kind for b in doc.blocks if b.kind in {"penjelasan", "umum", "pasal_demi_pasal", "p_pasal"}] == [
        "penjelasan", "umum", "pasal_demi_pasal", "p_pasal"]


def test_spaced_penjelasan_heading_after_a_copy_certification():     # UU 9/1990 (v22)
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "Diundangkan di Jakarta",
                       "pada tanggal 18 Oktober 1990", "Salinan sesuai dengan aslinya",
                       "SEKRETARIAT KABINET RI", "Kepala Biro Hukum", "P E N J E L A S A N", "A T A S",
                       "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 9 TAHUN 1990", "TENTANG",
                       "KEPARIWISATAAN", "UMUM", "Tuhan Yang Maha Esa telah menganugerahi bangsa.",
                       "PASAL DEMI PASAL", "Pasal 1", "Cukup jelas"])
    assert [b.kind for b in doc.blocks if b.kind in {"penjelasan", "umum", "pasal_demi_pasal", "p_pasal"}] == [
        "penjelasan", "umum", "pasal_demi_pasal", "p_pasal"]


def test_penjelasan_may_skip_pasal():
    from hukum_rapih.pdf.structure import parse_lines

    doc = parse_lines(["UNDANG-UNDANG", "NOMOR 2 TAHUN 1962", "TENTANG", "CONTOH"]
                      + [x for k in range(1, 14) for x in (f"Pasal {k}", f"Isi {k}.")]
                      + ["Disahkan di Jakarta", "pada tanggal 1 Januari 1962",
                         "PENJELASAN", "UMUM", "Umum.", "PASAL DEMI PASAL", "Pasal 1.", "Cukup jelas.",
                         "Pasal 5.", "Lihat juga", "Pasal 7.", "Pasal 12.", "Cukup jelas", "Pasal 13.", "Jelas."])
    assert [b.label for b in doc.blocks if b.kind == "p_pasal"] == ["Pasal 1", "Pasal 5", "Pasal 12", "Pasal 13"]


LAW = ["Menimbang : a. bahwa x;", "Pasal 1", "Satu.", "Pasal 2", "Dua.", "Pasal 3", "Tiga."]


def test_penjelasan_sections_with_the_numeral_on_its_own_line():
    doc = parse_lines(LAW + ["PENJELASAN", "I.", "UMUM", "Kalimat satu.", "Kalimat dua.", "II.", "PASAL DEMI PASAL",
                             "Pasal 1", "Cukup jelas."])
    start = [b.kind for b in doc.blocks].index("penjelasan")
    assert [(b.kind, b.text or b.label) for b in doc.blocks[start + 1:]] == [
        ("umum", "Umum"), ("text", "Kalimat satu."), ("text", "Kalimat dua."),   # one paragraph per sentence
        ("pasal_demi_pasal", "Pasal demi Pasal"), ("p_pasal", "Pasal 1"), ("text", "Cukup jelas.")]


def test_penjelasan_labels_for_ayat_huruf_and_angka():               # Lampiran II item 190
    doc = parse_lines(LAW + ["PENJELASAN", "II. PASAL DEMI PASAL", "Pasal 1", "Ayat (1)", "Cukup jelas.",
                             "Pasal 2", "Huruf a", "Cukup jelas.", "Angka 2 Yang dimaksud dengan “x” adalah y."])
    assert [(b.label, b.text) for b in kinds(doc, "p_label")] == [
        ("Ayat (1)", "Cukup jelas."), ("Huruf a", "Cukup jelas."), ("Angka 2", "Yang dimaksud dengan “x” adalah y.")]


def test_lists_and_ayat_printed_alone_in_the_penjelasan_are_valid_akoma_ntoso():   # UU 13/1997, UU 1/1974
    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.akn.build import to_akn

    doc = parse_lines(LAW + [
        "PENJELASAN", "I. UMUM", "Arah penyempurnaan meliputi:", "1. persyaratan:", "a. kebaruan;", "b. jangka waktu.",
        "2. penghapusan.", "Dengan latar belakang itu.", "Selain itu:", "a. satu;", "b. dua.",
        "II. PASAL DEMI PASAL", "Pasal 1", "(1) Undang-undang ini menganut asas monogami.",
        "(2) Pengadilan memberi izin apabila:", "a. isteri tidak dapat menjalankan kewajiban;", "b. isteri sakit.",
        "Pasal 2", "Cukup jelas.", "Pasal 3", "Cukup jelas."])
    text = to_bluebell(doc)
    umum = text.partition("PART I - UMUM\n")[2].partition("PART II")[0]
    assert umum.split("\n")[:8] == ["    Arah penyempurnaan meliputi:", "", "    BLOCKLIST", "      ITEM 1.",
                                    "        persyaratan:", "", "        BLOCKLIST", "          ITEM a."]
    assert "    Dengan latar belakang itu.\n\n    Selain itu:\n\n    BLOCKLIST\n      ITEM a." in umum
    assert "      PARA (2)\n        Pengadilan memberi izin apabila:\n\n        BLOCKLIST\n          ITEM a." in text
    to_akn(text, "/akn/id/act/uu/1974/1", "act")                        # valid Akoma Ntoso


def test_an_old_penjelasan_keeps_its_title_apart_from_its_paragraphs():   # UU 13/1952: one block before
    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.akn.build import to_akn

    doc = parse_lines(LAW + ["PENJELASAN ATAS UNDANG UNDANG NO 13 TAHUN 1952", "TENTANG", "PERUBAHAN BERSELANG",
                             "Seperti telah diterangkan.", "Bea-bea spesifik belum disesuaikan."])
    text = to_bluebell(doc)
    assert text.partition("ATTACHMENT Penjelasan\n")[2] == (
        "  PART - PENJELASAN\n    PENJELASAN ATAS UNDANG UNDANG NO 13 TAHUN 1952 TENTANG PERUBAHAN BERSELANG\n\n"
        "    Seperti telah diterangkan.\n\n    Bea-bea spesifik belum disesuaikan.\n")
    to_akn(text, "/akn/id/act/uu/1952/13", "act")


def test_misprinted_pasal_in_the_penjelasan_is_kept_when_the_next_one_confirms_it():
    doc = parse_lines(LAW + ["PENJELASAN", "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.",
                             "Pasal 9", "Cukup jelas.", "Pasal 3", "Cukup jelas."])
    assert [b.label for b in kinds(doc, "p_pasal")] == ["Pasal 1", "Pasal 9", "Pasal 3"]


def test_separate_penjelasan_pdf_is_read_after_the_law(tmp_path):
    law = pdf(tmp_path / "law.pdf", [
        "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 19 TAHUN 2003", "TENTANG", "BADAN USAHA MILIK NEGARA",
        "4/3/24, 9:34 AM UNDANG",
        "Pasal 1", "Dalam Undang-undang ini yang dimaksud dengan BUMN.",
        "Pasal 2", "Undang-undang ini mulai berlaku pada tanggal diundangkan.",
        "https://jdih.kemenkeu.go.id/FullText/2003/19Tahun2003UU.HTM 1/2",
        "Disahkan di Jakarta", "pada tanggal 19 Juni 2003",
    ])
    penj = pdf(tmp_path / "penj.pdf", [
        "PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 19 TAHUN 2003",
        "I. UMUM", "Badan Usaha Milik Negara mempunyai peranan penting dalam perekonomian nasional.",
        "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.", "Pasal 2", "Cukup jelas.",
    ])
    alone = parse_pdf(law)
    assert alone.pasal_count == 2
    assert not any(b.kind == "penjelasan" for b in alone.blocks)
    doc = parse_pdf(law, [penj])
    assert doc.pasal_count == 2
    kinds = {b.kind for b in doc.blocks}
    assert "penjelasan" in kinds
    text = " ".join(b.text for b in doc.blocks if b.text)
    assert "9:34" not in text and "kemenkeu" not in text
    assert "peranan penting" in text


def test_lampiran_after_the_penjelasan():                         # UU 14/2013
    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.akn.build import to_akn

    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "Disahkan di Jakarta",
                       "PENJELASAN", "I. UMUM", "Teks.", "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.",
                       "TAMBAHAN LEMBARAN NEGARA REPUBLIK INDONESIA NOMOR 5416",
                       "LAMPIRAN", "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 14 TAHUN 2013",
                       "PRESIDEN REPUBLIK INDONESIA,", "ttd.", "DR. H. SUSILO BAMBANG YUDHOYONO",
                       "Salinan sesuai dengan aslinya", "KEMENTERIAN SEKRETARIAT NEGARA RI", "Wisnu Setiawan"])
    assert [b.label for b in kinds(doc, "lampiran")] == ["LAMPIRAN"]
    assert [b.text for b in kinds(doc, "lampiran_text")][:2] == ["UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 14 TAHUN 2013"]
    assert "Wisnu Setiawan" not in " ".join(b.text for b in doc.blocks)      # copy certification left out
    text = to_bluebell(doc)
    assert "ATTACHMENT Lampiran" in text and text.index("ATTACHMENT Penjelasan") < text.index("ATTACHMENT Lampiran")
    to_akn(text, "/akn/id/act/uu/2013/14", "act")                         # valid Akoma Ntoso


def test_penjelasan_quoted_in_a_lampiran_after_the_penjelasan_stays_in_the_lampiran():
    from hukum_rapih.pdf.structure import parse_lines

    doc = parse_lines([
        "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 13 TAHUN 2022", "TENTANG", "CONTOH",
        "Pasal 1", "Isi pasal satu.", "Pasal 2", "Undang-Undang ini mulai berlaku.",
        "Disahkan di Jakarta", "pada tanggal 16 Juni 2022",
        "PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "I. UMUM", "Umum sekali.",
        "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.", "Pasal 2", "Cukup jelas.",
        "LAMPIRAN I", "TEKNIK PENYUSUNAN", "Contoh:", "PENJELASAN ATAS UNDANG-UNDANG NOMOR 7 TAHUN 2021",
        "Pasal 1", "Cukup jelas.",
    ])
    assert sum(b.kind == "penjelasan" for b in doc.blocks) == 1
    lamp = [b.text for b in doc.blocks if b.kind == "lampiran_text"]
    assert "PENJELASAN ATAS UNDANG-UNDANG NOMOR 7 TAHUN 2021" in lamp and lamp[-1] == "Cukup jelas."


def test_penjelasan_of_an_enacted_perppu_stays_in_the_lampiran_and_the_laws_own_follows():
    # UU 9/2017: the Lampiran prints Perppu 1/2017 whole, its Penjelasan too; BPK gives the law's
    # own Penjelasan as a separate PDF, read after the Lampiran
    from hukum_rapih.akn.bluebell import to_bluebell

    doc = parse_lines([
        "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 9 TAHUN 2017", "TENTANG",
        "PENETAPAN PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 1 TAHUN 2017",
        "Pasal 1", "Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2017 ditetapkan menjadi Undang-Undang.",
        "Pasal 2", "Undang-Undang ini mulai berlaku pada tanggal diundangkan.",
        "Disahkan di Jakarta", "pada tanggal 23 Agustus 2017",
        "LAMPIRAN", "PERATURAN PEMERINTAH", "PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 1 TAHUN 2017",
        "PENJELASAN", "ATAS", "PERATURAN PEMERINTAH", "PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA",
        "NOMOR 1 TAHUN 2017", "I. UMUM", "Dalam rangka melaksanakan pembangunan nasional.",
        "II. PASAL DEMI PASAL", "Pasal 1", "Yang dimaksud dengan perjanjian internasional.", "Pasal 10", "Cukup jelas.",
        "PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 9 TAHUN 2017", "I. UMUM",
        "Presiden telah menetapkan Peraturan Pemerintah Pengganti Undang-Undang Nomor 1 Tahun 2017.",
        "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.", "Pasal 2", "Cukup jelas.",
    ])
    lamp = [b.text for b in kinds(doc, "lampiran_text")]
    assert lamp[3:5] == ["PENJELASAN", "ATAS"] and lamp[-2:] == ["Pasal 10", "Cukup jelas."]
    assert [b.text for b in kinds(doc, "penjelasan")] == ["PENJELASAN ATAS UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 9 TAHUN 2017"]
    assert [b.label for b in kinds(doc, "p_pasal")] == ["Pasal 1", "Pasal 2"]
    penjelasan = to_bluebell(doc).partition("ATTACHMENT Penjelasan")[2].partition("ATTACHMENT Lampiran")[0]
    assert "Presiden telah menetapkan" in penjelasan and "Dalam rangka" not in penjelasan


ORDER = "Agar setiap orang mengetahuinya, memerintahkan pengundangan …"


@pytest.mark.parametrize(("after", "closing"), [
    (["Agar setiap orang mengetahuinya, memerintahkan", "Disahkan di Jakarta", "pada tanggal …"], [ORDER, "Disahkan di Jakarta"]),
    (["Diundangkan di Jakarta"], [ORDER, "Disahkan di Jakarta", "Diundangkan di Jakarta"]),   # not read yet: the law's
    (["LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN ... NOMOR ..."], [ORDER, "Disahkan di Jakarta"]),   # blanks: a sample
])
def test_closing_formula_quoted_in_a_lampiran_stays_in_the_lampiran(after, closing):
    # 2026-12-19, rule S47: UU 12/2011 Lampiran II items 161-173 (52 lines), UU 13/2022's Lampiran II
    # examples, UU 17/2016's attached Perppu
    doc = parse_lines(LAW + [ORDER, "Disahkan di Jakarta", "LAMPIRAN II", "161. Rumusan perintah pengundangan:",
                             "Contoh:", *after])
    assert [b.text for b in kinds(doc, "closing")] == closing


def test_numbered_lampiran_after_the_signatures_are_read_one_by_one():   # UU 5/2003's maps, rule S43
    from hukum_rapih.akn.bluebell import to_bluebell

    doc = parse_lines(LAW + ["Disahkan di Jakarta", "MEGAWATI SOEKARNOPUTRI", "LAMPIRAN 1", "PETA KABUPATEN BANGKA SELATAN",
                             "LAMPIRAN 3", "LAMPIRAN 2", "PETA KABUPATEN BANGKA TENGAH"])
    assert [b.text for b in kinds(doc, "closing")][-1] == "MEGAWATI SOEKARNOPUTRI"
    assert [b.label for b in kinds(doc, "lampiran")] == ["LAMPIRAN 1", "LAMPIRAN 2"]   # "LAMPIRAN 3" is no next one
    heads = [ln for ln in to_bluebell(doc).splitlines() if ln.startswith("ATTACHMENT")]
    assert heads == ["ATTACHMENT Lampiran 1", "ATTACHMENT Lampiran 2"]


@pytest.mark.parametrize(("cover", "labels", "heading_as_text"), [
    (6, ["LAMPIRAN", "LAMPIRAN II"], 1),               # a cover page, then the same Lampiran
    (7, ["LAMPIRAN", "LAMPIRAN", "LAMPIRAN II"], 0),   # more than a cover: read as printed
])
def test_a_lampiran_heading_printed_again_after_its_cover_page_is_the_same_lampiran(cover, labels, heading_as_text):
    # 2026-12-19: UU 1/2021 printed each annex's heading on its cover page and again over the
    # annex, and listed each annex twice (rule S45; a numbered heading is S52's at any distance)
    title = ["SEBAGAIMANA DIRUJUK DALAM PASAL 2.4", *["KETENTUAN ASAL BARANG"] * (cover - 1)]
    doc = parse_lines(LAW + ["Disahkan di Jakarta", "LAMPIRAN", *title, "LAMPIRAN",
                             "MENGACU PADA PASAL 2.4", "LAMPIRAN II", "PENJADWALAN KOMITMEN TARIF"])
    assert [b.label for b in kinds(doc, "lampiran")] == labels
    assert [b.text for b in kinds(doc, "lampiran_text")].count("LAMPIRAN") == heading_as_text


@pytest.mark.parametrize(("label", "name"), [
    ("LAMPIRAN II", "Lampiran II"),                         # was "Lampiran Ii" (UU 12/2011)
    ("LAMPIRAN. 1", "Lampiran 1"),                          # UU 12/1953
    ("LAMPIRAN UNDANG-UNDANG 1950 No. 12", "Lampiran"),     # UU 12/1950: the heading is the PART under it
])
def test_lampiran_is_named_by_its_printed_number(label, name):
    from hukum_rapih.akn.bluebell import attachment_name

    assert attachment_name(label) == name


def test_lampiran_heading_quoted_as_an_example_does_not_start_a_lampiran():
    # UU 12/2011 Lampiran II items 194-195 ("Contoh: LAMPIRAN I" / "LAMPIRAN II", "Contoh:" / "LAMPIRAN I"):
    # 4 Lampiran instead of 2 (rule S46)
    items = [f"{n}. Ketentuan teknik penyusunan." for n in range(187, 194)]   # far into Lampiran II
    doc = parse_lines(LAW + ["Disahkan di Jakarta", "LAMPIRAN I", "Naskah akademik.", "LAMPIRAN II", *items,
                             "194. Tiap lampiran diberi nomor urut.", "Contoh: LAMPIRAN I", "LAMPIRAN II",
                             "195. Judul lampiran.", "Contoh:", "LAMPIRAN I", "UNDANG-UNDANG REPUBLIK INDONESIA",
                             "196. Nama lampiran."])
    assert [b.label for b in kinds(doc, "lampiran")] == ["LAMPIRAN I", "LAMPIRAN II"]
    assert [b.text for b in kinds(doc, "lampiran_text")][-6:] == [
        "LAMPIRAN II", "195. Judul lampiran.", "Contoh:", "LAMPIRAN I", "UNDANG-UNDANG REPUBLIK INDONESIA",
        "196. Nama lampiran."]


@pytest.mark.parametrize(("sentence", "labels"), [
    (["Contoh 2 rumusan norma perubahan Lampiran dalam Lampiran suatu", "Peraturan Perundang-undangan:"],
     ["LAMPIRAN II"]),                                                      # UU 13/2022: the example
    (["Contoh 2 rumusan norma perubahan Lampiran.", "Peraturan Perundang-undangan."],
     ["LAMPIRAN II", "LAMPIRAN I"]),                                        # no colon: not shown as one
    (["Contoh 2 rumusan norma", "perubahan Lampiran dalam Lampiran", "suatu", "Peraturan Perundang-undangan:"],
     ["LAMPIRAN II", "LAMPIRAN I"]),                                        # longer than a sentence shows
])
def test_a_lampiran_heading_after_an_example_over_lines_is_the_example(sentence, labels):
    # 2026-12-19: UU 13/2022 Lampiran II, "Contoh 2 rumusan norma perubahan Lampiran …" (rule S46)
    doc = parse_lines(LAW + ["Disahkan di Jakarta", "LAMPIRAN II", "24. Perubahan Lampiran.", *sentence,
                             "LAMPIRAN I", "PERATURAN PRESIDEN REPUBLIK INDONESIA"])
    assert [b.label for b in kinds(doc, "lampiran")] == labels


def test_penjelasan_after_the_copy_certification_is_kept():          # UU 2/2025 lost it before
    lines = (["Menimbang : a. bahwa x;", "Pasal I", "1. Ketentuan Pasal 1 diubah sehingga berbunyi sebagai berikut:",
              "Pasal 1", "isi.", "Pasal II", "Berlaku.", "Disahkan di Jakarta", "PRABOWO SUBIANTO",
              "LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN 2025 NOMOR 29",
              "Salinan sesuai dengan aslinya", "KEMENTERIAN SEKRETARIAT NEGARA", "Or MS dia Silyanna Djaman",
              "PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "1. UMUM", "Mineral dan Batubara adalah kekayaan.",
              "II. PASAL DEMI PASAL", "Pasal I", "Angka 1", "Pasal 1", "Cukup jelas.", "Pasal II", "Cukup jelas.",
              "TAMBAHAN LEMBARAN NEGARA REPUBLIK INDONESIA NOMOR 7100"])
    doc = parse_lines(lines)
    text = " ".join(b.text for b in doc.blocks)
    assert "Mineral dan Batubara adalah kekayaan." in text and "Silyanna" not in text
    assert [b.label for b in kinds(doc, "p_pasal")] == ["Pasal I", "Pasal II"]
    assert any(b.kind == "umum" for b in doc.blocks)


def test_a_runaway_copy_certification_skip_is_capped():
    lines = ["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "Disahkan di Jakarta", "Salinan sesuai dengan aslinya"] + \
            [f"baris {k}" for k in range(40)]
    doc = parse_lines(lines)
    assert "baris 39" in " ".join(b.text for b in doc.blocks)
    assert any("no end found" in w for w in doc.warnings)


def test_an_explanation_on_the_line_of_its_pasal_is_read_under_it():
    doc = parse_lines(["Menimbang : a. bahwa x;", "Pasal 1", "isi.", "Pasal 2", "isi.", "Pasal 3", "isi.",
                       "PENJELASAN", "I. UMUM :", "Teks umum.", "II. PENJELASAN PASAL DEMI PASAL :",
                       "Pasal 1 : Cukup jelas.", "Pasal 2 ayat (1) : Cukup jelas.",
                       "Pasal 2 ayat (2) huruf a : Yang dimaksud dengan izin adalah izin menurut",
                       "Pasal 3 ayat (1) Peraturan Daerah ini.", "Pasal 2 ayat (2) huruf b : Cukup jelas.",
                       "Pasal 3 Cukup jelas."])
    start = next(i for i, b in enumerate(doc.blocks) if b.kind == "pasal_demi_pasal")
    assert [(b.kind, b.label, b.text) for b in doc.blocks[start + 1:]] == [
        ("p_pasal", "Pasal 1", ""), ("text", "", "Cukup jelas."),
        ("p_pasal", "Pasal 2", ""), ("p_label", "Ayat (1)", "Cukup jelas."),
        ("p_label", "Ayat (2)", ""),                                  # printed twice, one label
        ("p_label", "Huruf a", "Yang dimaksud dengan izin adalah izin menurut Pasal 3 ayat (1) Peraturan Daerah ini."),
        ("p_label", "Huruf b", "Cukup jelas."),
        ("p_pasal", "Pasal 3", ""), ("text", "", "Cukup jelas.")]
