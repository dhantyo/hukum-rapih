"""What an MK ruling's PDF says that BPK's page leaves out: the day it was read out and the
court's own amar (hukum_rapih.ruling_pdfs, decisions 0028, 0068). The closings below follow the
form of the court's rulings; their dates and decisions are made up."""

from pathlib import Path

import pytest
import yaml
from recfactory import make_record

from hukum_rapih.ruling_pdfs import body, closing, fill, mengadili, reasoned, revivals, spoken_on

DELIBERATED = ("Demikian diputuskan dalam Rapat Permusyawaratan Hakim oleh sembilan Hakim "
               "Konstitusi pada hari Senin, tanggal 6 Desember 2004, dan ")


@pytest.mark.parametrize(("text", "date"), [
    (DELIBERATED + "diucapkan dalam Sidang Pleno Mahkamah Konstitusi yang terbuka untuk umum pada "
     "hari ini Rabu, 15 Desember 2004, oleh kami", "2004-12-15"),
    (("diucapkan dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Kamis, tanggal "
     "tiga belas, bulan Juli, tahun dua ribu dua puluh tiga, selesai diucapkan pukul 11.12 WIB"),
     "2023-07-13"),
    (("diucap-\nkan dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Selasa,\n"
     "tanggal dua puluh satu, bulan Nopember, tahun dua ribu sepuluh, oleh"), "2010-11-21"),
    (("diucapkan dalam Sidang Pleno pada hari Jumat, tanggal sebelas, bulan Mei, tahun dua ribu "
     "empat belas."), "2014-05-11"),
])
def test_the_date_after_diucapkan_is_read_in_digits_or_words(text, date):
    assert spoken_on(text) == date


@pytest.mark.parametrize("text", [
    DELIBERATED,                                       # only the day it was decided
    "diucapkan dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Rabu, tanggal",
    "putusan ini berlaku sejak selesai diucapkan",     # not the closing
])
def test_no_date_is_read_where_the_closing_gives_none(text):
    assert spoken_on(text) is None


@pytest.mark.parametrize(("text", "shown"), [
    ("Diucapkan dalam Sidang Pleno pada hari Rabu, tanggal",
     "after closing: ' pleno pada hari rabu, tanggal'"),
    ("telah diucapkan oleh Ketua", "around 'ucapkan': 'telah diucapkan oleh ketua'"),
    ("Demikian diputuskan.\nPANITERA", "no closing in 29 chars, ends: 'demikian diputuskan. panitera'"),
])
def test_a_ruling_with_no_date_shows_its_closing_or_its_end(text, shown):
    assert closing(text) == shown


NOTICE = "Untuk mendapatkan salinan resmi, hubungi Kepaniteraan"


ADDRESS = ("Merdeka Barat No.6, Jakarta 10110, Telp. (021) 23529000, Fax (021) 3520177, Email: "
           "sekretariat@mahkamahkonstitusi.go")


@pytest.mark.parametrize("notice", [
    f"Ji. {ADDRESS} id",                                     # OCR'd, after a dropped first line
    f"J. {ADDRESS}.id",
    ("Salinan putusan ini tidak untuk dan tidak dapat dipergunakan sebagai rujukan resmi atau alat "
     f"bukti. Untuk informasi lebih lanjut, hubungi Kepaniteraan, Jj. {ADDRESS}.id Diunduh dari "
     "laman : www.mahkamahkonstitusi.go.id"),
])
def test_the_courts_notice_inside_a_date_is_passed_over(notice):
    text = ("diucapkan dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Rabu, "
            f"tanggal sebelas, bulan Januari, tahun {notice} dua ribu tujuh belas, selesai diucapkan")
    assert spoken_on(text) == "2017-01-11"


def test_the_notice_and_number_on_each_page_are_dropped_from_a_date_that_runs_over_a_page():
    pages = [["PUTUSAN", "Nomor 1/PUU-I/2003", NOTICE, "1"], ["2", "Duduk Perkara", NOTICE],
             ["3", "diucapkan dalam Sidang Pleno pada hari Rabu, tanggal sebelas,", NOTICE],
             ["4", "bulan Januari, tahun dua", "ribu tujuh belas, oleh kami", NOTICE]]
    assert spoken_on(body(pages)) == "2017-01-11"


def test_a_short_ruling_keeps_every_line():
    pages = [["diucapkan dalam Sidang Pleno pada hari Rabu,"], ["15 Desember 2004"]]
    assert body(pages) == "diucapkan dalam Sidang Pleno pada hari Rabu,\n15 Desember 2004"


CLOSING = ("Demikian diputuskan dalam Rapat Permusyawaratan Hakim, dan diucapkan dalam Sidang "
           "Pleno pada hari Rabu, 15 Desember 2004.")


def test_each_ruling_gets_the_date_and_the_amar_its_pdf_prints(tmp_path: Path):
    folder = tmp_path / "data" / "peraturan" / "uu" / "2002" / "uu_20_2002"
    folder.mkdir(parents=True)
    rulings = [{"putusan": "1/PUU-I/2003", "url": "https://example.org/a.pdf", "amar": None},
               {"putusan": "2/PUU-I/2003", "url": "https://example.org/b.pdf", "amar": None},
               {"putusan": "3/PUU-I/2003", "url": "https://example.org/c.pdf", "amar": None,
                "date": "2003-01-02", "mengadili": "Menolak permohonan Pemohon."}]
    (folder / "uu_20_2002.yaml").write_text(yaml.safe_dump(make_record(
        "uu_20_2002", uji_materi=rulings)))
    texts = {"https://example.org/a.pdf": f"MENGADILI: Mengabulkan permohonan Pemohon. {CLOSING}",
             "https://example.org/b.pdf": ""}
    fetched = []

    def fetch(url: str) -> bytes:
        fetched.append(url)
        return texts[url].encode()

    lines = list(fill(tmp_path / "data", fetch, lambda pdf: [pdf.read_text().splitlines()]))
    stored = yaml.safe_load((folder / "uu_20_2002.yaml").read_text())["uji_materi"]
    assert [(r.get("date"), r.get("mengadili")) for r in stored] == [
        ("2004-12-15", "Mengabulkan permohonan Pemohon."), (None, None),
        ("2003-01-02", "Menolak permohonan Pemohon.")]
    assert fetched == ["https://example.org/a.pdf", "https://example.org/b.pdf"]
    assert [line.split()[:2] for line in lines] == [
        ["ok", "uu_20_2002"], ["amar", "ok"], ["none", "uu_20_2002"], ["amar", "none"]]
    assert lines[-1].endswith("no 'demikian diputus', before closing: ''")


@pytest.mark.parametrize(("text", "amar"), [
    ((f"Mahkamah berwenang mengadili permohonan a quo. M E N G A D I L I : Menyatakan "
     f"Undang-Undang Nomor 1 Tahun 2002 tidak mempunyai kekuatan hukum mengikat. {CLOSING}"),
     "Menyatakan Undang-Undang Nomor 1 Tahun 2002 tidak mempunyai kekuatan hukum mengikat."),
    ("MENGADILI: Menolak permohonan Pemohon. Demikianlah diputuskan dalam Rapat",
     "Menolak permohonan Pemohon."),                                 # the first years' closing
    ("Mahkamah berwenang mengadili permohonan a quo.", None),        # no closing
    (CLOSING, None),                                                 # no MENGADILI
])
def test_the_amar_is_the_text_under_the_last_mengadili_before_the_closing(text, amar):
    assert mengadili(text) == amar


def test_a_law_said_to_apply_again_is_marked_by_where_it_stands():
    """The same law in the reasoning and in the amar (as 28/PUU-XI/2013 says UU 25/1992 twice)."""
    text = ("Menimbang bahwa demi kepastian hukum UU No. 1 Tahun 1985 berlaku kembali. MENGADILI: "
            f"Undang-Undang Nomor 1 Tahun 1985 berlaku kembali. {CLOSING}")
    found = revivals(text, mengadili(text))
    assert [line.split(":")[0] for line in found] == ["uu_1_1985 in reasoning", "uu_1_1985 in amar"]


def test_a_file_that_cannot_be_fetched_is_reported_and_the_others_go_on(tmp_path: Path):
    folder = tmp_path / "data" / "peraturan" / "uu" / "2002" / "uu_20_2002"
    folder.mkdir(parents=True)
    rulings = [{"putusan": "1/PUU-I/2003", "url": "https://example.org/gone.pdf", "amar": None},
               {"putusan": "2/PUU-I/2003", "url": "https://example.org/b.pdf", "amar": None}]
    (folder / "uu_20_2002.yaml").write_text(yaml.safe_dump(make_record(
        "uu_20_2002", uji_materi=rulings)))

    def fetch(url: str) -> bytes:
        if url.endswith("gone.pdf"):
            raise FileNotFoundError(url)
        return b"diucapkan dalam Sidang Pleno pada hari Rabu, 15 Desember 2004."

    lines = list(fill(tmp_path / "data", fetch, lambda pdf: [pdf.read_text().splitlines()]))
    assert [line.split()[0] for line in lines] == ["FAIL", "ok", "amar"]


REASONING = ("2. DUDUK PERKARA Menimbang bahwa Pemohon mendalilkan UU No. 1 Tahun 1985 berlaku "
             "kembali. 3. PERTIMBANGAN HUKUM [3.1] Menimbang bahwa Mahkamah berwenang. Menimbang "
             "bahwa guna menghindari kekosongan hukum, maka Undang-Undang Nomor 1 Tahun 1985 "
             "tentang Ketenagalistrikan berlaku kembali. MENGADILI: Mengabulkan permohonan. "
             f"{CLOSING}")


def test_the_courts_reasoning_that_a_law_applies_again_is_kept_and_a_partys_is_not():
    assert reasoned(REASONING) == [
        ("Menimbang bahwa guna menghindari kekosongan hukum, maka Undang-Undang Nomor 1 Tahun 1985 "
        "tentang Ketenagalistrikan berlaku kembali")]


@pytest.mark.parametrize("text", [
    REASONING.replace("3. PERTIMBANGAN HUKUM", ""),         # no heading: no word is the court's
    REASONING.replace("MENGADILI:", ""),                     # no amar to stand before
    REASONING.replace("Undang-Undang Nomor 1 Tahun 1985 tentang Ketenagalistrikan", "ketentuan "
                      "lama"),                               # no law named
])
def test_no_sentence_is_kept_without_the_courts_heading_an_amar_or_a_law(text):
    assert reasoned(text) == []


def test_naming_a_law_reads_its_rulings_again_for_the_courts_reasoning(tmp_path: Path):
    folder = tmp_path / "data" / "peraturan" / "uu" / "2002" / "uu_20_2002"
    folder.mkdir(parents=True)
    rulings = [{"putusan": "1/PUU-I/2003", "url": "https://example.org/a.pdf", "amar": None,
                "date": "2004-12-15", "mengadili": "Mengabulkan permohonan."}]
    (folder / "uu_20_2002.yaml").write_text(yaml.safe_dump(make_record(
        "uu_20_2002", uji_materi=rulings)))

    lines = list(fill(tmp_path / "data", lambda url: REASONING.encode(),
                      lambda pdf: [pdf.read_text().splitlines()], only={"uu_20_2002"}))
    stored = yaml.safe_load((folder / "uu_20_2002.yaml").read_text())["uji_materi"][0]
    assert len(stored["berlaku_kembali"]) == 1
    assert lines[-1].startswith("kept uu_20_2002 1/PUU-I/2003")
