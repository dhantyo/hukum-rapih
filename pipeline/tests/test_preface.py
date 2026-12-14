"""The Judul's type, number and name marked in the preface (akn/preface.py, decision 0037,
plan step 4)."""

import pytest
from test_pembukaan import TEXT, URI

from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.akn.pembukaan import mark
from hukum_rapih.akn.preface import spans
from hukum_rapih.corpus.reader_text import read_document


@pytest.mark.parametrize(("title", "expected"), [
    ("UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 12 TAHUN 2011 TENTANG PEMBENTUKAN PERATURAN",
     ["UNDANG-UNDANG", "NOMOR 12 TAHUN 2011", "PEMBENTUKAN PERATURAN"]),
    # a Perppu is no UU; "(PERPU)" and "(5/1962)" stay text (Perppu 5/1962)
    (("PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA (PERPU) NOMOR 5 TAHUN 1962 (5/1962) "
     "TENTANG PERUSAHAAN DAERAH"),
     ["PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG", "NOMOR 5 TAHUN 1962", "PERUSAHAAN DAERAH"]),
    # a page header read into the title stays before the type (UU 21/2009)
    ("PRESIDEN REPUBLIK INDONESIA UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 21 TAHUN 2009 TENTANG PENGESAHAN",
     ["UNDANG-UNDANG", "NOMOR 21 TAHUN 2009", "PENGESAHAN"]),
    # the year missing (Perppu 7/1963): left unmarked, as is the UUD 1945
    ("PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 7 TAHUN TENTANG BADAN PEMERIKSA KEUANGAN", []),
    ("UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945", []),
])
def test_the_title_is_cut_into_type_number_and_name(title, expected):
    assert [title[s.start:s.end] for s in spans(title)] == expected


def test_the_built_preface_holds_the_marks_and_reads_as_before():
    tree = to_akn_tree(mark(TEXT), URI)
    preface = next(tree.iter("{*}preface"))
    assert [(el.tag.split("}")[1], el.text) for el in preface.iter("{*}docType", "{*}docNumber", "{*}docTitle")] == [
        ("docType", "UNDANG-UNDANG"), ("docNumber", "NOMOR 12 TAHUN 2011"),
        ("docTitle", "PEMBENTUKAN PERATURAN PERUNDANG-UNDANGAN")]
    assert [n["text"] for n in read_document(tree).preface] == [
        "UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 12 TAHUN 2011 TENTANG PEMBENTUKAN PERATURAN PERUNDANG-UNDANGAN"]
