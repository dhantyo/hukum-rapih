"""The self-checks on a law's text (checks.py, decision 0026): each passes on a sound text and
fails on one with the fault it looks for."""
import pytest

from hukum_rapih.checks import (
    OCR_UNKNOWN_MAX,
    TITLE_WORDS_MAX,
    WORD_COVERAGE_MIN,
    read_words,
    run_checks,
    words,
)

REC = {"akn": "/akn/id/act/uu/2020/1"}
CLOSING = "CONCLUSIONS\n  Disahkan di Jakarta\n\n  pada tanggal 1 Mei 2020\n"
SOUND_BODY = (
    "  ART 1 -\n"
    "    PARA (1)\n      Setiap orang wajib:\n\n"
    "      POINT a.\n        membayar pajak;\n\n"
    "      POINT b.\n        melapor.\n\n"
    "    PARA (2)\n      Cukup.\n\n"
    "  ART 2 -\n    Undang-Undang ini mulai berlaku pada tanggal diundangkan.\n\n"
)
# the same law as printed in its PDF
PRINTED = ("Pasal 1 (1) Setiap orang wajib: a. membayar pajak; b. melapor. (2) Cukup. Pasal 2 "
           "Undang-Undang ini mulai berlaku pada tanggal diundangkan. "
           "Disahkan di Jakarta pada tanggal 1 Mei 2020")


TITLE = "PREFACE\n  UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 1 TAHUN 2020 TENTANG UJI COBA\n\n"
OPENING = "PREAMBLE\n  DENGAN RAHMAT TUHAN YANG MAHA ESA\n\n  PRESIDEN REPUBLIK INDONESIA,\n\n"


def law(body: str = SOUND_BODY, after: str = "", front: str = TITLE + OPENING) -> str:
    return front + "BODY\n" + body + CLOSING + after


def failed(text: str, **kw) -> dict[str, str]:
    return run_checks(REC, text, **kw).failed


def test_a_sound_text_fails_no_check():
    checks = run_checks(REC, law(), words(PRINTED), ocr_unknown=0)
    assert checks.failed == {}
    assert checks.word_coverage == 1.0 and checks.ocr_unknown_rate == 0.0


def test_markup_left_in_the_text_is_invalid_akoma_ntoso():
    leaked = "  ART 1 -\n    Teks:\n\n      POINT a.\n        x\n"
    assert list(failed(law(leaked))) == ["invalid_akn"]


@pytest.mark.parametrize(("body", "detail"), [
    ("  ART 1 -\n    satu.\n\n  ART 3 -\n    tiga.\n", "1->3"),
    ("  ART 2 -\n    dua.\n", "starts 2"),
    ("  PARA (1)\n    tanpa pasal.\n", "no pasal"),
])
def test_pasal_numbered_with_a_gap(body, detail):
    assert failed(law(body))["pasal_gap"] == detail


def test_a_pasal_heading_glued_into_the_text_is_missed():
    body = SOUND_BODY.replace("Cukup.", "Cukup. Pasal 3 Setiap orang dilarang merokok.")
    assert failed(law(body))["missed_heading"] == "body 1"


def test_a_missed_heading_in_the_penjelasan_is_found():
    penjelasan = ("ATTACHMENT Penjelasan\n  PART II - PASAL DEMI PASAL\n    ART 1 -\n"
                  "      Cukup jelas. Pasal 2 Cukup jelas.\n")
    assert failed(law(after=penjelasan))["missed_heading"] == "penjelasan 1"


def test_a_reference_to_another_law_is_no_missed_heading():
    body = SOUND_BODY.replace("Cukup.", "Sebagaimana berikut: Pasal 33 Undang-Undang Dasar 1945.")
    assert "missed_heading" not in failed(law(body))


def test_page_furniture_in_the_text():
    body = SOUND_BODY.replace("Cukup.", "Cukup. Diunduh dari peraturan.go.id - 2 -")
    assert failed(law(body))["page_furniture"] == "page no. 1, watermark 1"


@pytest.mark.parametrize("line", [
    "pada tanggal 6 - 2 - 2012",                            # Perda Kab. Kediri 2/2012
    "Golongan IV - - - 53 - 53",                            # a row of a table
    "LEMBARAN DAERAH KOTA SIBOLGA TAHUN 2010 NOMOR...",     # a number left to fill in
])
def test_dates_tables_and_blanks_are_no_page_furniture(line):
    assert "page_furniture" not in failed(law(SOUND_BODY.replace("Cukup.", f"Cukup.\n\n      {line}\n")))


def test_copy_notes_left_in_the_penjelasan_fail_and_pass_in_their_attachment():    # UU 5/1968
    note = "CATATAN Di dalam dokumen ini terdapat lampiran dalam format gambar. Kutipan: LEMBARAN NEGARA"
    penjelasan = "ATTACHMENT Penjelasan\n  PART II - PASAL DEMI PASAL\n    ART 1 -\n      Cukup jelas.{}\n"
    assert failed(law(after=penjelasan.format(" -------------------------------- " + note)))["copy_notes"] == "3 note(s)"
    assert "copy_notes" not in failed(law(after=penjelasan.format("") + f"\nATTACHMENT Catatan\n  {note}\n"))


@pytest.mark.parametrize(("front", "detail"), [
    ("", "no title"),
    # files joined in the wrong order: the Penjelasan or a Lampiran first, or a body's second
    # half, which runs into the title until the law's opening
    ("PREFACE\n  PENJELASAN ATAS UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 1 TAHUN 2020\n\n",
     "title is a Penjelasan"),
    ("PREFACE\n  LAMPIRAN UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 1 TAHUN 2020\n\n" + OPENING,
     "title is a Lampiran"),
    ("PREFACE\n  " + "kata " * (TITLE_WORDS_MAX + 1) + "\n\n" + OPENING,
     f"title of {TITLE_WORDS_MAX + 1} words > {TITLE_WORDS_MAX}"),
    (TITLE, "title followed by BODY"),
])
def test_a_text_that_does_not_open_with_the_law_has_no_front_matter(front, detail):
    assert failed(law(front=front))["front_matter"] == detail


def test_the_uud_prints_its_pembukaan_in_the_title():
    front = ("PREFACE\n  UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945 PEMBUKAAN "
             "(P r e a m b u l e) Bahwa sesungguhnya kemerdekaan itu ialah hak segala bangsa\n\n")
    assert "front_matter" not in failed(law(front=front))


def test_a_closing_without_a_date_of_signing():
    assert failed("BODY\n" + SOUND_BODY)["no_closing_date"] == "no date of signing"


@pytest.mark.parametrize(("ayat", "detail"), [
    (["(1)", "(3)"], "Pasal 1 (1)->(3)"),
    (["(2)", "(3)"], "Pasal 1 starts (2)"),
])
def test_ayat_out_of_order(ayat, detail):
    body = "  ART 1 -\n" + "".join(f"    PARA {a}\n      Teks.\n\n" for a in ayat)
    assert failed(law(body))["ayat_order"] == detail


def test_an_inserted_ayat_keeps_the_order():
    body = "  ART 1 -\n" + "".join(f"    PARA {a}\n      Teks.\n\n" for a in ["(1)", "(1a)", "(2)"])
    assert "ayat_order" not in failed(law(body))


def items(*labels: str, depth: int = 6) -> str:
    return "".join(f"{' ' * depth}POINT {label}\n{' ' * (depth + 2)}teks;\n\n" for label in labels)


@pytest.mark.parametrize(("labels", "detail"), [
    (["a.", "c."], "Pasal 1 a.->c."),
    (["b.", "c."], "Pasal 1 starts b."),
])
def test_list_letters_out_of_order(labels, detail):
    body = "  ART 1 -\n    PARA (1)\n      Meliputi:\n\n" + items(*labels)
    assert failed(law(body))["list_order"] == detail


@pytest.mark.parametrize("body", [
    # a nested numbered list between a. and b.
    "  ART 1 -\n    Meliputi:\n\n" + items("a.", depth=4) + items("1.", "2.", depth=6) + items("b.", depth=4),
    # a second list in the same ayat, after text
    "  ART 1 -\n    Meliputi:\n\n" + items("a.", "b.", depth=4) + "    Dan:\n\n" + items("a.", depth=4),
    # text between two items does not end the list
    "  ART 1 -\n    Meliputi:\n\n" + items("a.", depth=4) + "    sambungan.\n\n" + items("b.", depth=4),
    # Roman numerals
    "  ART 1 -\n    Meliputi:\n\n" + items("i.", "ii.", "iii.", depth=4),
])
def test_lists_in_order(body):
    assert "list_order" not in failed(law(body))


def test_an_amending_law_is_not_checked_for_the_order_it_quotes():
    body = "  ART I -\n    Diubah:\n\n" + items("c.", depth=4) + "    PARA (3)\n      Teks.\n\n"
    assert not {"ayat_order", "list_order", "missed_heading"} & set(failed(law(body)))


def words_text(n: int) -> str:
    """A text of ``n`` words: three of markup, the rest "kata"."""
    return "BODY\n  ART 1 -\n    " + "kata " * (n - 3) + "\n"


AT_MIN = round(WORD_COVERAGE_MIN * 1000)
AT_MAX = round(OCR_UNKNOWN_MAX * 1000)


@pytest.mark.parametrize(("found", "fails"), [(AT_MIN, False), (AT_MIN - 1, True)])
def test_word_coverage_fails_below_its_minimum(found, fails):
    checks = run_checks(REC, words_text(found + 3), words("kata " * 1000))
    assert checks.word_coverage == found / 1000
    assert ("word_coverage" in checks.failed) is fails


def test_the_copys_certification_the_parser_leaves_out_is_not_a_lost_word():
    # 2026-12-23: PP 104/2012 lost 3% of its words to "Salinan sesuai dengan aslinya …" (rule S25)
    from hukum_rapih.pdf.structure import parse_lines

    certification = ["Salinan sesuai dengan aslinya", "KEMENTERIAN SEKRETARIAT NEGARA RI",
                     "Asisten Deputi Bidang Perundang-undangan"]
    lines = ["Menimbang : a. bahwa x;", "Pasal 1", "Satu.", "Disahkan di Jakarta", *certification]
    doc = parse_lines(lines)
    assert doc.left_out == certification
    assert read_words(lines, doc.left_out) == words("Menimbang : a. bahwa x; Pasal 1 Satu. Disahkan di Jakarta")


def test_word_coverage_is_not_run_without_the_pdf():
    checks = run_checks(REC, law())
    assert checks.word_coverage is None and "word_coverage" not in set(checks.failed) | checks.passed


@pytest.mark.parametrize(("unknown", "fails"), [(AT_MAX, False), (AT_MAX + 1, True)])
def test_ocr_unknown_fails_above_its_maximum(unknown, fails):
    checks = run_checks(REC, words_text(1000), ocr_unknown=unknown)
    assert checks.ocr_unknown_rate == unknown / 1000
    assert ("ocr_unknown" in checks.failed) is fails


def test_a_check_the_stored_text_could_not_run_is_no_worse():
    # a text OCR'd before the spell fix (parser < 15) has no unknown-word count to compare with
    stored = run_checks(REC, law())
    new = run_checks(REC, law(), ocr_unknown=30)
    assert new.worse_than(stored) == []
    assert new.worse_than(run_checks(REC, law(), ocr_unknown=0)) == ["ocr_unknown"]


@pytest.mark.parametrize(("ayat", "fails"), [(["(3)", "(5)"], False), (["(3)", "(2)"], True)])
def test_an_amendment_of_the_uud_prints_only_the_ayat_it_changes(ayat, fails):      # Perubahan Ketiga, Keempat
    front = TITLE + "PREAMBLE\n  (c) Pengubahan penomoran menjadi ayat (3); Pasal 25E Perubahan Kedua menjadi Pasal 25A.\n\n"
    body = "  ART 6A -\n" + "".join(f"    PARA {a}\n      Teks.\n\n" for a in ayat)
    amendment = run_checks({**REC, "type": "uud-perubahan"}, law(body, front=front)).failed
    assert ("ayat_order" in amendment, "missed_heading" in amendment) == (fails, False)


def test_a_restored_heading_is_not_a_word_the_text_lost():
    """2026-12-28: Perpres 113/2017's "Pasal 1 1" is read as Pasal 11; its "1 1" counted as lost words."""
    lines = ["Pasal 1", "Satu.", "Pasa 2", "Dua.", "Pasal 3", "Tiga."]
    assert read_words(lines, []) == words("Pasal 1 Satu. Pasal 2 Dua. Pasal 3 Tiga.")
