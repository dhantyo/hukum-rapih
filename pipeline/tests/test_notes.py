"""Notes about the copy (plan section 4, rule S41): BPK's "CATATAN", "Kutipan:" and "Sumber: LN"
lines, a picture Lampiran's menu text and an erratum are kept apart from the law text."""

import pytest

from hukum_rapih.akn.bluebell import to_bluebell
from hukum_rapih.pdf.structure import parse_lines

LAW = ["Menimbang : a. bahwa x;", "Pasal 1", "Isi pasal.", "PENJELASAN", "PASAL DEMI PASAL", "Pasal 1",
       "Cukup jelas."]


def notes(doc):
    return [b.text for b in doc.blocks if b.kind == "catatan"]


@pytest.mark.parametrize(("end", "kept"), [
    # UU 5/1968: the rule, CATATAN, the menu text over two lines, Kutipan, Sumber
    (["--------------------------------", "CATATAN", "Di dalam dokumen ini terdapat lampiran dalam format gambar.",
      "Halaman 1-25", "Kutipan:LEMBARAN NEGARA TAHUN 1968", "YANG TELAH DICETAK ULANG", "Sumber: LN 1968/32"],
     ["CATATAN", "Di dalam dokumen ini terdapat lampiran dalam format gambar. Halaman 1-25",
      "Kutipan:LEMBARAN NEGARA TAHUN 1968 YANG TELAH DICETAK ULANG", "Sumber: LN 1968/32"]),
    # UU 14/1969: Kutipan alone opens the note
    (["Kutipan : LEMBARAN NEGARA DAN TAMBAHAN LEMBARAN NEGARA TAHUN", "1969 YANG TELAH DICETAK ULANG"],
     ["Kutipan: LEMBARAN NEGARA DAN TAMBAHAN LEMBARAN NEGARA TAHUN 1969 YANG TELAH DICETAK ULANG"]),
    # UU 15/1958: the picture Lampiran is in the printed copy, with the DPR's approval under it
    (["LAMPIRAN GAMBAR LIHAT FISIK", "*) Disetujui D.P.R. dalam rapat pleno terbuka ke-20"],
     ["LAMPIRAN GAMBAR LIHAT FISIK", "*) Disetujui D.P.R. dalam rapat pleno terbuka ke-20"]),
    # UU 1/1950: an erratum quoting a pasal; its "Pasal 126" is no heading of the law
    (["CATATAN", "RALAT.", "Dalam Undang-undang Nomor 1 Tahun 1950 pasal 126 harus berbunyi:", "Pasal 126",
      "(1) Selambat-lambatnya satu bulan."],
     ["CATATAN", ("RALAT. Dalam Undang-undang Nomor 1 Tahun 1950 pasal 126 harus berbunyi: Pasal 126 "
                   "(1) Selambat-lambatnya satu bulan.")]),
])
def test_copy_notes_leave_the_law_text(end, kept):
    doc = parse_lines(LAW + end)
    assert notes(doc) == kept
    assert doc.blocks[-len(kept) - 1].text == "Cukup jelas."
    assert to_bluebell(doc).split("ATTACHMENT ")[-1].startswith("Catatan\n")


def test_catatan_above_a_numbered_list_stays_penjelasan_text():                    # UU 27/1954
    doc = parse_lines(LAW + ["CATATAN:", "1. Bea masuk dari alkohol sulingan sama besarnya dengan cukai."])
    assert notes(doc) == []


def test_a_note_gives_way_to_a_lampiran_heading():                                  # UU 4/1951
    doc = parse_lines(LAW + ["CATATAN", "LAMPIRAN", "Daftar barang."])
    assert notes(doc) == ["CATATAN"]
    assert [b.kind for b in doc.blocks][-2:] == ["lampiran", "lampiran_text"]
