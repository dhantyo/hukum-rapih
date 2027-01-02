"""The text store (decision 0033): the archive's PDFs read once into data/sources/text, each
judged, and loaded back as the parser would read the PDF."""

from __future__ import annotations

import hashlib
import io
import re
import shutil
import tarfile
from pathlib import Path

import httpx
import pytest
import yaml

from hukum_rapih import textstore, textstore_report
from hukum_rapih.cli import main
from hukum_rapih.pdf import extract as pdf_extract
from hukum_rapih.pdf.extract import Page, page_lines
from hukum_rapih.sources import dharmasastra

LAW = ["PERATURAN PEMERINTAH REPUBLIK INDONESIA", "NOMOR 5 TAHUN 2020", "TENTANG",
       "Menimbang bahwa untuk melaksanakan ketentuan Pasal 5 Undang-Undang",
       "perlu menetapkan Peraturan Pemerintah tentang pelaksanaan undang-undang"]
PROSE = ["bahwa", "untuk", "melaksanakan", "ketentuan", "dalam", "pasal", "undang", "undang", "perlu",
         "menetapkan", "peraturan", "pemerintah", "tentang", "pelaksanaan"]
JUNK = ["lWSj", "Ncgara", "Linto", "Jrnbvk"]    # a rotated table read as fragments


@pytest.fixture(autouse=True)
def lexicon_only(monkeypatch):
    """Hunspell stands aside: a word is known when our typed texts have it."""
    monkeypatch.setattr(textstore, "dictionary_words", lambda words, dictionaries="": set())


def pdf_of(path: Path, *pages: list[str]) -> Path:
    import pymupdf

    doc = pymupdf.open()
    for lines in pages:
        page = doc.new_page()
        for k, line in enumerate(lines):
            page.insert_text((72, 72 + 20 * k), line)
    doc.save(path)
    return path


def archive(monkeypatch, pdfs: dict[str, Path], originals: dict[str, Path] | None = None,
            bpk_url: str = "") -> list[str]:
    """The archive maps each PDF (``<jenis>/2020/<id>.yaml``) and archive.org serves it; returns the
    ids downloaded. ``originals``: BPK's own file of a PDF the archive repaired, by id;
    ``bpk_url``: the one zip at BPK that all the PDFs come from."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for id_, pdf in pdfs.items():
            m = {"id": id_, "bpk_url": bpk_url or f"https://peraturan.bpk.go.id/Download/1/{id_}.pdf",
                 "bpk_filename": f"{id_}.pdf", "archive_url": f"https://archive.org/download/x/{id_}.pdf",
                 "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(), "bytes": pdf.stat().st_size}
            if id_ in (originals or {}):
                m |= {"repaired": True, "bpk_sha256": hashlib.sha256(originals[id_].read_bytes()).hexdigest()}
            data = yaml.safe_dump(m).encode()
            info = tarfile.TarInfo(f"idn-dharmasastra-archive-main/data/mapping/{re.split('[-_]', id_)[0]}/2020/{id_}.yaml")
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    monkeypatch.setattr(dharmasastra, "tarball", lambda: buf.getvalue())
    fetched = []

    def download(client, m, to):
        fetched.append(m.id)
        to.write_bytes(pdfs[m.id].read_bytes())

    monkeypatch.setattr(textstore, "download", download)
    return fetched


def stored(root: Path, id_: str) -> textstore.StoredText:
    return textstore.StoredText.model_validate(yaml.safe_load((root / "pp/2020" / f"{id_}.yaml").read_text()))


# ---- reading and loading back --------------------------------------------------------------

def test_the_parser_reads_a_stored_pdf_as_it_reads_the_pdf_itself(tmp_path, monkeypatch):
    pdf = pdf_of(tmp_path / "pp_5_2020.pdf", LAW, ["Pasal 1", "Dalam Peraturan Pemerintah ini yang dimaksud"])
    archive(monkeypatch, {"pp_5_2020": pdf})
    root = tmp_path / "data/sources/text"
    out = list(textstore.run(root, ("pp",)))
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(root))

    stored: dict = {}
    read: dict = {}
    assert out[-2].startswith("ok pp_5_2020 ok 2 pages")
    assert textstore.stored_lines(pdf, stored) == page_lines(pdf, read)
    assert stored == read


def test_a_law_whose_files_the_store_holds_is_reparsed_without_a_download(tmp_path, monkeypatch):
    import urllib.request

    from recfactory import make_record

    from hukum_rapih.records import load_record, save_record
    from hukum_rapih.sources import peraturan_bpk as bpk
    from hukum_rapih.sources.peraturan_go_id import convert_pdf

    pdf = pdf_of(tmp_path / "pp_5_2020.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat."])
    archive(monkeypatch, {"pp_5_2020": pdf})
    data = tmp_path / "data"
    list(textstore.run(data / "sources/text", ("pp",)))
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(data / "sources/text"))
    sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
    rec = make_record("pp_5_2020", tanggal_penetapan="2020-05-01", bpk={"id": 1, "files": [
        {"url": "u", "bpk_file_id": 1, "filename": "f.pdf", "sha256": sha}]})     # no archive.org copy
    path = bpk.record_path(data, rec["id"])
    path.parent.mkdir(parents=True)
    save_record(path, rec)
    monkeypatch.setattr(urllib.request, "urlretrieve", lambda *a: pytest.fail("downloaded"))

    assert list(bpk.reparse(data)) == ["ok   pp_5_2020: reparsed, from the text store, 2 pasal"]
    version = load_record(path)["versions"][0]
    assert version["pdf_sha256"] == sha
    from_pdf = make_record("pp_5_2020", tanggal_penetapan="2020-05-01")
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", "off")
    convert_pdf(pdf, from_pdf, tmp_path / "from_pdf", source=bpk.SOURCE)
    assert (path.parent / version["text"]).read_text() == (tmp_path / "from_pdf" / version["text"]).read_text()


def test_a_file_whose_repaired_copy_the_store_holds_is_reparsed_from_that_copy(tmp_path, monkeypatch):
    """2026-12-18: UU 1/2021 was left out of the reparse without a word, as the store holds the
    archive's repaired copy of its English annex and the mirror lacks BPK's own file."""
    from recfactory import make_record

    from hukum_rapih.records import load_record, save_record
    from hukum_rapih.sources import peraturan_bpk as bpk

    copy = pdf_of(tmp_path / "copy.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat."])
    own = pdf_of(tmp_path / "own.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat.", ""])
    archive(monkeypatch, {"pp_5_2020": copy}, originals={"pp_5_2020": own})
    monkeypatch.setattr(bpk, "from_mirror", lambda name, data: None)
    data = tmp_path / "data"
    list(textstore.run(data / "sources/text", ("pp",)))
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(data / "sources/text"))
    rec = make_record("pp_5_2020", tanggal_penetapan="2020-05-01", bpk={"id": 1, "files": [
        {"url": "u", "bpk_file_id": 1, "filename": "f.pdf",
         "sha256": hashlib.sha256(own.read_bytes()).hexdigest()}]})
    path = bpk.record_path(data, rec["id"])
    path.parent.mkdir(parents=True)
    save_record(path, rec)

    assert list(bpk.reparse(data)) == ["ok   pp_5_2020: reparsed, from the text store, 2 pasal"]
    assert load_record(path)["versions"][0]["pdf_sha256"] == hashlib.sha256(copy.read_bytes()).hexdigest()


def test_a_repaired_copy_whose_original_the_store_holds_is_reparsed_from_the_original(tmp_path, monkeypatch):
    """2026-12-24: PP 28/1949 was imported from the archive's repaired copy, while the store read
    BPK's own file from the mirror, so the reparse found no text for it."""
    from recfactory import make_record

    from hukum_rapih.records import load_record, save_record
    from hukum_rapih.sources import peraturan_bpk as bpk

    copy = pdf_of(tmp_path / "copy.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat."])
    own = pdf_of(tmp_path / "own.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat.", ""])
    copy_sha = hashlib.sha256(copy.read_bytes()).hexdigest()
    archive(monkeypatch, {"pp_5_2020": copy}, originals={"pp_5_2020": own})
    monkeypatch.setattr(bpk, "from_mirror", lambda name, data: (own.read_bytes(), "mirror"))
    data = tmp_path / "data"
    list(textstore.run(data / "sources/text", ("pp",)))
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(data / "sources/text"))
    url = stored(data / "sources/text", "pp_5_2020").archive_url
    monkeypatch.setattr(dharmasastra, "copies", lambda: {"u": dharmasastra.Copy(url, copy_sha)})
    monkeypatch.setattr(dharmasastra.httpx, "get", lambda *a, **k: httpx.Response(
        200, content=copy.read_bytes(), request=httpx.Request("GET", url)))
    _, note = dharmasastra.fetch({"url": "u"})
    rec = make_record("pp_5_2020", tanggal_penetapan="2020-05-01", bpk={"id": 1, "files": [
        {"url": "u", "bpk_file_id": 1, "filename": "f.pdf", "sha256": copy_sha, "fetched_from": note}]})
    path = bpk.record_path(data, rec["id"])
    path.parent.mkdir(parents=True)
    save_record(path, rec)

    assert list(bpk.reparse(data)) == ["ok   pp_5_2020: reparsed, from the text store, 2 pasal"]
    assert load_record(path)["versions"][0]["pdf_sha256"] == hashlib.sha256(own.read_bytes()).hexdigest()


def reparsed(monkeypatch, data: Path, files: list[dict], **over) -> tuple[list[str], dict]:
    """The lines of a reparse of PP 5/2020 with these BPK files, and its record after it."""
    from recfactory import make_record

    from hukum_rapih.records import load_record, save_record
    from hukum_rapih.sources import peraturan_bpk as bpk

    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(data / "sources/text"))
    rec = make_record("pp_5_2020", tanggal_penetapan="2020-05-01", bpk={"id": 1, "files": files}, **over)
    path = bpk.record_path(data, rec["id"])
    path.parent.mkdir(parents=True, exist_ok=True)
    save_record(path, rec)
    return list(bpk.reparse(data)), load_record(path)


def test_the_law_is_found_among_the_files_of_a_zip(tmp_path, monkeypatch):
    """2026-12-24: Perpres 54/2010 is one of 55 files in BPK's zip, and its record held the hash
    of another one."""
    law = ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat."]
    annex = pdf_of(tmp_path / "annex.pdf", ["LAMPIRAN PERATURAN PEMERINTAH", "NOMOR 5 TAHUN 2020", "Menimbang", *law])
    pdfs = {"pp_5_2020_1_1": annex, "pp_5_2020_1_2": pdf_of(tmp_path / "law.pdf", LAW, law)}
    archive(monkeypatch, pdfs, bpk_url="https://peraturan.bpk.go.id/Download/1/PP%20No.5.zip")
    data = tmp_path / "data"
    list(textstore.run(data / "sources/text", ("pp",)))

    out, rec = reparsed(monkeypatch, data, [
        {"url": "https://peraturan.bpk.go.id/Download/1/PP No.5.zip", "bpk_file_id": 1, "filename": "PP No.5.zip",
         "sha256": hashlib.sha256(annex.read_bytes()).hexdigest()}])

    assert out == ["ok   pp_5_2020: reparsed, from the text store, 2 pasal"]
    assert rec["versions"][0]["pdf_sha256"] == hashlib.sha256(pdfs["pp_5_2020_1_2"].read_bytes()).hexdigest()


def test_a_lampiran_stored_as_the_laws_text_is_replaced_by_the_law(tmp_path, monkeypatch):
    """2026-12-24: Perpres 173/2014 showed its Lampiran, which has more words than the law and
    so would be kept as the richer text."""
    from recfactory import make_version

    from hukum_rapih.pdf.structure import PARSER_VERSION

    pdfs = {"pp_5_2020": pdf_of(tmp_path / "annex.pdf", ["Pasal 1", *["Kata " * 12] * 30]),
            "pp_5_2020_2": pdf_of(tmp_path / "law.pdf", LAW, ["Pasal 1", "Satu ayat.", "Pasal 2", "Dua ayat."])}
    shas = {k: hashlib.sha256(p.read_bytes()).hexdigest() for k, p in pdfs.items()}
    archive(monkeypatch, pdfs)
    data = tmp_path / "data"
    list(textstore.run(data / "sources/text", ("pp",)))
    folder = data / "peraturan/pp/2020/pp_5_2020"
    folder.mkdir(parents=True)
    version = make_version("pp_5_2020", "2020-05-01", pdf_sha256=shas["pp_5_2020"], pdf_source="peraturan.bpk.go.id",
                           parser_version=PARSER_VERSION)
    (folder / version["text"]).write_text("BODY\n  ART 1 -\n    " + "Kata " * 360)

    out, rec = reparsed(monkeypatch, data, [
        {"url": "a", "bpk_file_id": 1, "filename": "PP Nomor 5 Tahun 2020 - Lampiran.pdf", "sha256": shas["pp_5_2020"]},
        {"url": "b", "bpk_file_id": 2, "filename": "PP Nomor 5 Tahun 2020.pdf", "sha256": shas["pp_5_2020_2"]},
    ], versions=[version])

    assert out == ["ok   pp_5_2020: reparsed, from the text store, 2 pasal"]
    assert rec["versions"][0]["pdf_sha256"] == shas["pp_5_2020_2"]


def docx_of(path: Path, lines: list[str]) -> Path:
    import zipfile

    body = "".join(f"<w:p><w:r><w:t>{line}</w:t></w:r></w:p>" for line in lines)
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                   '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                   '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-'
                   'officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr("_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
                   'officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/'
                   f'2006/main"><w:body>{body}</w:body></w:document>')
    return path


@pytest.mark.skipif(not shutil.which("soffice"), reason="LibreOffice is not installed")
def test_a_word_file_is_read_as_the_pdf_of_it(tmp_path, monkeypatch):
    """2026-12-24: BPK lists the Perpres of 1959 as .doc."""
    archive(monkeypatch, {"pp_5_2020": docx_of(tmp_path / "law.docx", LAW)})
    root = tmp_path / "data/sources/text"
    out = list(textstore.run(root, ("pp",)))
    assert out[-2].startswith("ok pp_5_2020 ok 1 pages")
    assert "NOMOR 5 TAHUN 2020" in (root / "pp/2020/pp_5_2020.txt").read_text()


def test_only_word_files_go_to_libreoffice(tmp_path):
    from hukum_rapih.pdf.word import OLE, WORD_STREAM, is_word

    doc, xls = tmp_path / "a.doc", tmp_path / "b.xls"
    doc.write_bytes(OLE + b"\0" * 512 + WORD_STREAM)
    xls.write_bytes(OLE + b"\0" * 512 + "Workbook".encode("utf-16-le"))
    rtf = tmp_path / "e.rtf"
    rtf.write_bytes(rb"{\rtf1\ansi Pasal 1}")      # perda-kota-banjarmasin_25_2008, 2026-12-25
    files = [doc, xls, docx_of(tmp_path / "c.docx", LAW), pdf_of(tmp_path / "d.pdf", LAW), rtf]
    assert [is_word(f) for f in files] == [True, False, True, False, True]


def test_a_text_stored_by_an_older_extraction_is_not_used(tmp_path, monkeypatch):
    pdf = pdf_of(tmp_path / "pp_5_2020.pdf", LAW)
    archive(monkeypatch, {"pp_5_2020": pdf})
    root = tmp_path / "data/sources/text"
    monkeypatch.setattr(textstore, "EXTRACT_VERSION", pdf_extract.EXTRACT_VERSION - 1)
    list(textstore.run(root, ("pp",)))
    monkeypatch.setattr(textstore, "EXTRACT_VERSION", pdf_extract.EXTRACT_VERSION)
    monkeypatch.setenv("HUKUM_RAPIH_TEXT_STORE", str(root))

    assert textstore.stored_lines(pdf, {}) is None


def test_header_and_footer_rows_of_a_scan_stay_in_the_text_and_out_of_the_parser_lines(tmp_path):
    root = tmp_path / "data/sources/text"
    m = dharmasastra.Mapping("pp_5_2020", "pp", "2020", "https://archive.org/x", "ab" * 32,
                             "https://bpk/x", None, 1)
    page = {"rows": ["PRESIDEN", *LAW, "- 2 -"], "gone": [0, 6], "ocr": True, "head_cut": True}
    textstore.store(root, m, textstore.Read(pages=[page], pictures=[0], stats={"ocr_engine": "indra"}))

    stats: dict = {}
    lines = textstore.lines_of(root / "pp/2020/pp_5_2020.yaml", stats)

    assert (root / "pp/2020/pp_5_2020.txt").read_text() == "\n".join(page["rows"]) + "\n\f\n"
    assert lines == [LAW]
    assert stats["edge_lines"] == ["PRESIDEN", "- 2 -"]
    assert (stats["ocr_scanned"], stats["edge_head"], stats["ocr_engine"]) == ([0], [0], "indra")


def test_a_row_holding_a_form_feed_is_stored_as_failed_without_text(tmp_path):
    root = tmp_path / "data/sources/text"
    m = dharmasastra.Mapping("pp_5_2020", "pp", "2020", "https://archive.org/x", "ab" * 32,
                             "https://bpk/x", None, 1)
    page = {"rows": ["Pasal 1\fPasal 2"], "gone": [], "ocr": False, "head_cut": False}

    s = textstore.store(root, m, textstore.Read(pages=[page], pictures=[], stats={}))

    assert s.verdict == "failed" and "form feed" in s.problems[0]
    assert not (root / "pp/2020/pp_5_2020.txt").exists()


def test_a_file_not_read_in_time_is_stopped_and_reported(tmp_path):
    pdf = pdf_of(tmp_path / "x.pdf", LAW)
    with pytest.raises(TimeoutError):
        textstore.extract(pdf, minutes=0.001)


# ---- judging -------------------------------------------------------------------------------

def page(*words: str) -> Page:
    return Page((" ".join(words),))


def mix(known: int, junk: int) -> Page:
    """A page of ``known`` words the lexicon has and ``junk`` it lacks."""
    return page(*(PROSE * 40)[:known], *(JUNK * 10)[:junk])


@pytest.mark.parametrize(("pages", "pictures", "verdict", "problem"), [
    ([mix(18, 2)], set(), "ok", None),                                  # 0.90 known: POOR is not reached
    ([mix(18, 3)], set(), "poor", "86% of the words are known"),
    ([mix(14, 6)], set(), "poor", "70% of the words are known"),        # 0.70: BAD is not reached
    ([mix(14, 7)], set(), "bad", "67% of the words are known"),
    ([mix(420, 0), mix(0, 19)], set(), "ok", None),                     # under MIN_WORDS: not judged
    ([mix(420, 0), mix(0, 20)], set(), "poor", "page 2: under 70% of its words known"),
    ([mix(40, 0), Page(())], {1}, "poor", "page 2: a picture and no text"),
    ([mix(40, 0), Page(())], set(), "ok", None),                        # a blank page with no picture
    ([mix(40, 0), Page(("31 2.014.901 s.d. 2.029.900",))], {1}, "ok", None),   # numbers are read (pp_20_2019_2)
    ([Page(())], {0}, "bad", "no text read"),
])
def test_a_text_is_judged_by_the_share_of_its_words_that_are_known(pages, pictures, verdict, problem):
    _, got, problems = textstore.judge(pages, pictures, set())
    assert got == verdict
    assert (problem in problems) if problem else problems == []


# Indra's dotless i, as the store holds it (perpres_104_2021_5: 6,092 of them)
DOTLESS = ["Informası", "Penıngkatan", "darı", "Provinsı", "Lokası", "Teknıs", "Fasılitas", "Negerı"]


@pytest.mark.parametrize(("ocr", "low"), [(True, []), (False, [2])])
def test_look_alike_letters_of_an_ocrd_page_are_read_as_the_parser_reads_them(ocr, low):
    quality, _, _ = textstore.judge([mix(80, 0), Page((" ".join(DOTLESS * 3),), ocr=ocr)], set(), set())
    assert quality.low_pages == low


@pytest.mark.parametrize(("token", "low"), [
    ("MFN", []), ("KBLI", []),         # 2 to 4 capitals: an abbreviation (UU 1/2021's tariff schedules)
    ("KBLIX", [2]),                    # 5: a word read wrong ("REPUBUK") is not taken for one
    ("Mfn", [2]),
])
def test_an_abbreviation_in_capitals_counts_as_known(token, low):
    table = page(*[token, "0302.11", "5%", "NT"] * 25)
    quality, _, _ = textstore.judge([mix(80, 0), table], set(), set())
    assert quality.low_pages == low


SPANISH = ["contratantes", "acuerdo", "miembros", "entre"]
PORTUGUESE = ["contratantes", "acordo", "membros", "entre"]


def dictionaries_knowing(**words: list[str]):
    """Hunspell, where ``words[lang]`` are the only words the dictionary of LANGUAGES[lang] knows."""
    by_name = {textstore.LANGUAGES[lang]: set(ws) for lang, ws in words.items()}
    return lambda ask, dictionaries="": ask & by_name.get(dictionaries, set())


@pytest.mark.parametrize(("foreign", "language"), [
    (SPANISH, "es"),
    (PORTUGUESE, "pt"),        # each language's dictionary knows "contratantes" and "entre"
    (JUNK, None),
])
def test_a_page_in_another_language_is_not_judged_poorly_read(monkeypatch, foreign, language):
    monkeypatch.setattr(textstore, "dictionary_words", dictionaries_knowing(es=SPANISH, pt=PORTUGUESE))
    quality, verdict, _ = textstore.judge([mix(80, 0), page(*foreign * 5)], set(), set())
    assert quality.languages == ({language: [2]} if language else {})
    assert (verdict, quality.low_pages) == (("ok", []) if language else ("poor", [2]))


PLACES = ["kec", "web", "sota", "waris"]    # district names a too-eager dictionary accepts


def test_a_dictionary_knowing_only_a_few_words_of_a_page_does_not_make_it_foreign(monkeypatch):
    # 2026-12-10: Czech's dictionary took perpres_18_2020_4's tables of districts for Czech
    monkeypatch.setattr(textstore, "dictionary_words", dictionaries_knowing(cs=PLACES))
    names = page(*PROSE[:12], *PLACES * 2, *JUNK)           # 20 of 24 known with Czech, 8 by Czech alone
    quality, _, _ = textstore.judge([mix(80, 0), names], set(), set())
    assert (quality.languages, quality.low_pages) == ({}, [2])


def test_a_page_in_chinese_is_known_by_its_script():
    # 2026-12-10: perpres_18_2019_3, a maritime convention in Chinese; Hunspell has no Chinese
    chinese = Page(("船员通过欺诈或伪造文件得以受聘，履行这些条款要求由持有证书或豁免证书的船员履行。",) * 30)
    quality, verdict, _ = textstore.judge([mix(80, 0), chinese], set(), set())
    assert (verdict, quality.languages, quality.known) == ("ok", {"zh": [2]}, 1.0)


MARKS = ["110° 22' 40\" BT", "110° 23' 0\" BT"]
SHEET = Page(("LEMBAR : I.a - 007", *MARKS, "Desa Semanget", "KABUPATEN SANGGAU"))   # perpres_66_2023_2 page 10
BOUNDARY = Page((" ".join(PROSE), "batas wilayah 105° 30' BT sampai 106° BT", " ".join(PROSE)))


@pytest.mark.parametrize(("pages", "maps", "verdict"), [
    ([mix(40, 0), SHEET], [2], "map"),                             # half the pages with text are maps
    ([mix(40, 0), mix(40, 0), SHEET], [3], "ok"),                  # a third: the rest is judged
    ([mix(40, 0), mix(40, 0), Page((MARKS[0], "Desa Semanget"))], [], "ok"),  # one mark: not a map
    ([mix(40, 0), mix(40, 0), Page((*MARKS, " ".join(JUNK * 6)))], [3], "ok"),      # junk around marks
    ([mix(40, 0), BOUNDARY], [], "ok"),                            # prose with coordinates is judged
    ([mix(14, 7), SHEET, SHEET], [2, 3], "map"),                   # its poor prose does not matter
    ([mix(40, 0), Page((*MARKS, "SWP IAB LQX Nekan " * 6))], [2], "map"),        # labels in capitals too
])
def test_map_sheets_are_left_out_of_the_judging(pages, maps, verdict):
    # 2026-12-10: 102 of the 112 bad Perpres were border-area spatial plans read as map labels
    quality, got, _ = textstore.judge(pages, set(), set())
    assert (quality.maps, got) == (maps, verdict)


@pytest.mark.parametrize("missing", ["id_ID,en_US", "nl_NL"])
def test_without_a_dictionary_nothing_is_downloaded(tmp_path, monkeypatch, missing):
    monkeypatch.setattr(textstore, "dictionary_words",
                        lambda words, dictionaries="id_ID,en_US": None if dictionaries == missing else set())
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW)})
    with pytest.raises(RuntimeError, match="Hunspell"):
        list(textstore.run(tmp_path / "data/sources/text", ("pp",)))
    assert fetched == []


def test_a_text_judged_by_an_older_version_is_judged_again_without_a_download(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW + [" ".join(PROSE)] * 4,
                                                                  [" ".join(PORTUGUESE)] * 5)})
    list(textstore.run(root, ("pp",)))
    assert stored(root, "pp_5_2020").verdict == "poor"
    fetched.clear()

    monkeypatch.setattr(textstore, "dictionary_words", dictionaries_knowing(pt=PORTUGUESE))
    monkeypatch.setattr(textstore, "JUDGE_VERSION", textstore.JUDGE_VERSION + 1)
    out = list(textstore.run(root, ("pp",)))
    assert out[0] == "rejudged 1 stored text(s)"
    s = stored(root, "pp_5_2020")
    assert (s.verdict, s.quality.languages, s.judge_version, fetched) == ("ok", {"pt": [2]}, textstore.JUDGE_VERSION, [])


# ---- what a run reads ----------------------------------------------------------------------

@pytest.mark.parametrize("in_mirror", [True, False])
def test_for_a_repaired_copy_bpks_own_file_is_read_when_the_mirror_has_it(tmp_path, monkeypatch, in_mirror):
    from hukum_rapih.sources import peraturan_bpk

    copy = pdf_of(tmp_path / "copy.pdf", LAW)
    own = pdf_of(tmp_path / "own.pdf", LAW, ["Pasal 1"])
    fetched = archive(monkeypatch, {"pp_5_2020": copy}, originals={"pp_5_2020": own})
    monkeypatch.setattr(peraturan_bpk, "from_mirror",
                        lambda name, data: (own.read_bytes(), "mirror") if in_mirror and name == "pp_5_2020.pdf" else None)
    root = tmp_path / "data/sources/text"

    list(textstore.run(root, ("pp",)))

    s = stored(root, "pp_5_2020")
    if in_mirror:
        assert (s.original, s.pages, fetched) == ("mirror", 2, [])
        assert s.sha256 == hashlib.sha256(own.read_bytes()).hexdigest()
    else:
        assert (s.original, s.pages, fetched) == ("missing", 1, ["pp_5_2020"])
    fetched.clear()
    list(textstore.run(root, ("pp",)))
    assert fetched == []



def test_a_second_run_reads_only_what_changed_since(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW),
                                    "pp_6_2020": pdf_of(tmp_path / "b.pdf", LAW)})
    list(textstore.run(root, ("pp",)))
    fetched.clear()

    list(textstore.run(root, ("pp",)))
    assert fetched == []

    monkeypatch.setattr(textstore, "EXTRACT_VERSION", pdf_extract.EXTRACT_VERSION + 1)
    list(textstore.run(root, ("pp",), limit=1))
    assert len(fetched) == 1


def test_perda_are_read_only_when_asked_for(tmp_path, monkeypatch):
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW),
                                    "perda-kab-kudus_5_2020": pdf_of(tmp_path / "b.pdf", LAW)})
    here, perda = tmp_path / "here", tmp_path / "perda"

    assert main(["--data-dir", str(here), "text-store"]) == 0
    assert fetched == ["pp_5_2020"]

    fetched.clear()
    assert main(["--data-dir", str(perda), "text-store", "--jenis", "perda"]) == 0
    assert fetched == ["perda-kab-kudus_5_2020"]
    assert (perda / "sources/text/perda/2020/perda-kab-kudus_5_2020.txt").exists()


def test_a_file_named_is_read_again_though_it_is_stored_well(tmp_path, monkeypatch):    # 2026-12-27: PP 18/2026's slanted pages
    root = tmp_path / "data/sources/text"
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW),
                                    "pp_6_2020": pdf_of(tmp_path / "b.pdf", LAW)})
    list(textstore.run(root, ("pp",)))
    fetched.clear()

    out = list(textstore.run(root, ("pp",), only={"pp_5_2020"}))
    assert len(fetched) == 1 and [line.split()[1] for line in out if line.startswith("ok ")] == ["pp_5_2020"]


def test_a_file_named_that_cannot_be_read_again_keeps_its_stored_text(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW)})
    list(textstore.run(root, ("pp",)))
    before = {f.name: f.read_text() for f in (root / "pp/2020").iterdir()}
    monkeypatch.setattr(textstore, "extract", lambda pdf: (_ for _ in ()).throw(TimeoutError("not read in 30 min")))

    out = list(textstore.run(root, ("pp",), only={"pp_5_2020"}))
    assert any(line.startswith("skip pp_5_2020") and "TimeoutError" in line for line in out)
    assert {f.name: f.read_text() for f in (root / "pp/2020").iterdir()} == before


def test_a_failed_file_is_read_again_only_when_asked(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    fetched = archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW)})
    real = textstore.extract
    monkeypatch.setattr(textstore, "extract", lambda pdf: (_ for _ in ()).throw(TimeoutError("not read in 30 min")))
    assert list(textstore.run(root, ("pp",)))[-2].startswith("FAIL pp_5_2020 failed")
    monkeypatch.setattr(textstore, "extract", real)

    list(textstore.run(root, ("pp",)))
    assert stored(root, "pp_5_2020").verdict == "failed"
    list(textstore.run(root, ("pp",), retry_failed=True))
    assert stored(root, "pp_5_2020").verdict == "ok" and len(fetched) == 2


def test_a_run_stops_when_archive_org_stops_answering(tmp_path, monkeypatch):
    pdfs = {f"pp_{n}_2020": pdf_of(tmp_path / f"{n}.pdf", LAW) for n in range(textstore.STOP_AFTER + 2)}
    archive(monkeypatch, pdfs)

    def down(client, m, to):
        raise httpx.ConnectError("archive.org")

    monkeypatch.setattr(textstore, "download", down)
    out = list(textstore.run(tmp_path / "data/sources/text", ("pp",)))

    assert out[-1].startswith("STOP") and sum(line.startswith("skip") for line in out) == textstore.STOP_AFTER
    assert not (tmp_path / "data/sources/text").exists()


def test_the_progress_page_counts_each_type_and_lists_files_to_read_again_worst_first(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", LAW),
                          "pp_6_2020": pdf_of(tmp_path / "b.pdf", [" ".join(JUNK)] * 12),
                          "pp_7_2020": pdf_of(tmp_path / "c.pdf", [" ".join(PROSE)] * 12, [" ".join(JUNK)] * 5),
                          "pp_8_2020": pdf_of(tmp_path / "d.pdf", list(SHEET.lines))})
    list(textstore.run(root, ("pp",)))

    page = textstore_report.progress(root, {"pp": 5, "uu": 2}, "https://x/text")

    assert "| [PP](https://x/text/pp/INDEX.md) | ████████░░ 80% | 4 / 5 | ✅ 1 · 🟡 1 · 🔴 1 · 🗺️ 1 · ⛔ 0 |" in page
    assert "| [UU](https://x/text/uu/INDEX.md) | ░░░░░░░░░░ 0% | 0 / 2 |" in page
    assert page.index("[pp_6_2020](https://x/text/pp/2020/pp_6_2020.txt)") < page.index("[pp_7_2020]")
    assert "[pp_5_2020]" not in page and "[pp_8_2020]" not in page    # ok, and a map: nothing to read again


def test_the_index_lists_every_stored_file_by_year_newest_first(tmp_path, monkeypatch):
    root = tmp_path / "data/sources/text"
    m = {i: dharmasastra.Mapping(i, "pp", i[-4:], "https://archive.org/x", "ab" * 32, "https://bpk/x", None, 1)
         for i in ("pp_10_2019", "pp_9_2020", "pp_10_2020")}
    for mapping in m.values():
        textstore.store(root, mapping, TimeoutError("not read in 30 min"))

    index = textstore_report.index(root, "pp", 5)

    by_year = index[index.index("## 2020"):]
    assert "3 of 5 files read" in index
    assert by_year.index("## 2020 (2)") < by_year.index("- ⛔ [pp_9_2020](2020/pp_9_2020.yaml) · not read") \
        < by_year.index("- ⛔ [pp_10_2020]") < by_year.index("## 2019 (1)")


def test_a_records_file_the_archive_lacks_is_read_from_the_mirror(tmp_path, monkeypatch):
    import json

    from hukum_rapih.sources import peraturan_bpk

    root = tmp_path / "data/sources/text"
    archived = pdf_of(tmp_path / "a.pdf", LAW)
    own = pdf_of(tmp_path / "b.pdf", LAW, ["Pasal 1"])
    fetched = archive(monkeypatch, {"pp_5_2020": archived})
    files = [{"url": f"https://peraturan.bpk.go.id/Download/{n}/{name}", "bpk_file_id": n, "filename": name,
              "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest()}
             for n, (name, pdf) in enumerate([("PP 6 2020.pdf", own), ("PP 5 2020.pdf", archived)], 1)]
    for id_, f in (("pp_6_2020", files[0]), ("pp_5_2020", files[1])):
        rec = tmp_path / f"data/peraturan/pp/2020/{id_}/{id_}.yaml"
        rec.parent.mkdir(parents=True)
        rec.write_text(yaml.safe_dump({"id": id_, "type": "pp", "year": 2020, "bpk": {"files": [f]}}))
    index = tmp_path / "data/sources/mirrors/id_reg.json"
    index.parent.mkdir(parents=True)
    index.write_text(json.dumps({"files": {"PP_6_2020.pdf": ["z.zip", 1], "PP_5_2020.pdf": ["z.zip", 1]}}))
    monkeypatch.setattr(peraturan_bpk, "from_mirror", lambda name, data: (own.read_bytes(), "mirror")
                        if name == "PP 6 2020.pdf" else None)

    out = list(textstore.run(root, ("pp",)))

    assert out[0] == "due 2 of 2 mapped file(s)"          # the archive's file is not listed twice
    s = stored(root, "pp_6_2020")
    assert (s.original, s.archive_url, s.pages, fetched) == ("mirror", None, 2, ["pp_5_2020"])


def test_a_sheet_with_two_pages_is_stored_whole_and_read_back_as_two(tmp_path, monkeypatch):
    """2026-12-28: Perda Kab. Tegal 16/2009; the store keeps the PDF's own pages (rule P31)."""
    from test_spreads import TEXT, sheets

    pdf = sheets(tmp_path / "a.pdf", [(["- 1 -", "Pasal 1", *TEXT], ["- 2 -", "Pasal 2", *TEXT]),
                                      (["- 3 -", "Pasal 3", *TEXT], ["- 4 -", "Pasal 4", *TEXT])])
    root = tmp_path / "data/sources/text"
    archive(monkeypatch, {"pp_5_2020": pdf})
    list(textstore.run(root, ("pp",)))

    meta = root / "pp/2020/pp_5_2020.yaml"
    stored, pages = textstore.stored_pages(meta)
    assert stored.pages == len(pages) == 2 and stored.sheets == {1: len(TEXT) + 2, 2: len(TEXT) + 2}
    assert [lines[1] for lines in textstore.lines_of(meta, {})] == [f"Pasal {n}" for n in range(1, 5)]


def test_the_parser_gets_a_stored_lampirans_paragraphs(tmp_path, monkeypatch):
    """2027-01-02: the annexes of UU 18/2023 were shown a printed line at a time (rule S56)."""
    from hukum_rapih.pdf.paragraphs import PageParagraphs, Paragraphs, write_paragraphs

    root = tmp_path / "data/sources/text"
    archive(monkeypatch, {"pp_5_2020": pdf_of(tmp_path / "a.pdf", ["Aset per 31", "Desember 2022", "Rincian:"])})
    list(textstore.run(root, ("pp",)))
    kept = PageParagraphs(page=1, rows=3, paragraphs=[[0, 1]])
    write_paragraphs(tmp_path / "data/sources/paragraphs", "pp", "2020",
                     Paragraphs(id="pp_5_2020", sha256=stored(root, "pp_5_2020").sha256, pages=[kept]))

    [lines] = textstore.lines_of(root / "pp/2020/pp_5_2020.yaml", {})

    assert [line for line in lines if line] == ["Aset per 31 Desember 2022", "Rincian:"]
