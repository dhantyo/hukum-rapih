"""The file orders ``scripts/order_by_name.py`` reads from BPK's file names (decision 0023)."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1] / "scripts"))
from order_by_name import PENJELASAN, in_order


@pytest.mark.parametrize("names", [
    ["Perpres Nomor 66 Tahun 2022 - Lampiran I, IIA.pdf", "Perpres Nomor 66 Tahun 2022 - Lampiran IIB.pdf",
     "Perpres Nomor 66 Tahun 2022 - Lampiran IV.pdf"],
    ["Perpres Nomor 57 Tahun 2014 - Lampiran I Papua.pdf", "Perpres Nomor 57 Tahun 2014 - Lampiran I.A Papua.pdf",
     "Perpres Nomor 57 Tahun 2014 - Lampiran I.B.1 Papua.pdf", "Perpres Nomor 57 Tahun 2014 - Lampiran I.B.2 Papua.pdf",
     "Perpres Nomor 57 Tahun 2014 - Lampiran II Papua.pdf"],
    ["Perpres Nomor 33 Tahun 2015 - Lampiran 1 - 2.pdf", "Perpres Nomor 33 Tahun 2015 - Lampiran 2 - 1.pdf"],
    ["Perpres Nomor 201 Tahun 2024 - Lamp. Va.pdf", "Perpres Nomor 201 Tahun 2024 - Lamp. Vb.pdf",
     "Perpres Nomor 201 Tahun 2024 - Lamp. VI.pdf"],
    ["4.1. Lampiran III Salinan Perpres.pdf", "4.2. Lampiran III Salinan Perpres.pdf", "10. Lampiran IX.pdf"],
    ["lampiran1.pdf", "lampiran2.pdf", "lampiran10.pdf"],
])
def test_numbered_names_are_read_in_the_order_of_their_numbers(names):
    assert [f["filename"] for f in in_order([{"filename": n} for n in reversed(names)])] == names


def test_names_without_a_number_keep_the_order_of_bpk():
    files = [{"filename": "Perpres Nomor 2 Tahun 2021 - Terjemahan.pdf"},
             {"filename": "Perpres Nomor 2 Tahun 2021 - Naskah Resmi.pdf"}]
    assert in_order(files) == files


@pytest.mark.parametrize("names", [
    ["Lampiran 1.pdf", "daftar lampiran.pdf"],            # Perpres 39/2014: one has no number
    ["Lampiran 1.pdf", "Lampiran 1 (rev).pdf"],
])
def test_names_that_do_not_settle_the_order_give_none(names):
    assert in_order([{"filename": n} for n in names]) is None


def test_a_treatys_own_explanation_is_not_the_laws_penjelasan():           # Perpres 71/2014
    assert PENJELASAN.search("pjl PP 47 Tahun 2008.pdf") and PENJELASAN.search("PP Nomor 53 Tahun 2017 - penj.pdf")
    assert not PENJELASAN.search("Perpres Nomor 71 Tahun 2014 - Naskah Penjelasan Protokol.pdf")
