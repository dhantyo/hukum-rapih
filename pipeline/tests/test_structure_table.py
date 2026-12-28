"""The structure state machine cell by cell: a state, its counters and lines printed in the law
the rule names go in; the blocks, warnings and the state after come out. The ids are the
rules of docs/parser-rules.md; the last tests check that each id sits in the cells the
inventory says."""

import re
from pathlib import Path

import pytest

from hukum_rapih.pdf import structure
from hukum_rapih.pdf.lines import classify, normalise
from hukum_rapih.pdf.structure import TABLE, Block, Context, State, View, parse_lines, step

RULES = Path(__file__).parents[2] / "docs" / "parser-rules.md"
S = State


def read(state: State, lines: list[str], blocks=(), part: State | None = None, **counters):
    """Read ``lines`` from ``state``; the blocks written, the warnings and the state after."""
    ctx = Context(state=state, part=part or state, **counters)
    ctx.doc.blocks.extend(Block(*b) for b in blocks)
    classified, i = [classify(text) for text in normalise(lines)], 0
    while i < len(classified):
        i += step(ctx, View(classified, i))
    new = [(b.kind, b.label, b.text) for b in ctx.doc.blocks[len(blocks):]]
    return new, ctx.doc.warnings, ctx.state


PASAL_I = [("pasal", "Pasal I")]
CLOSED = [("pasal", "Pasal 9"), ("closing", "", "Disahkan di Jakarta")]
EXPLAINED = [("pasal", "Pasal 2"), ("penjelasan", "", "PENJELASAN"), ("closing", "", "Disahkan di Jakarta")]
# a law enacting a Perppu prints the Perppu whole, its Penjelasan too, as its Lampiran; BPK may
# give the law's own Penjelasan as a separate PDF, read after it
ENACTING_PERPPU = [("title", "", "UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 9 TAHUN 2017 TENTANG PENETAPAN"),
                   ("pasal", "Pasal 2"), ("lampiran", "LAMPIRAN")]


@pytest.mark.parametrize(("rule", "law", "state", "setup", "lines", "blocks", "warned", "after"), [
    ("S1", "UU 4/2009", S.BODY, {"last_pasal": 4, "blocks": [("pasal", "Pasal 4"), ("text", "", "sebagaimana")]},
     ["dimaksud dalam", "Pasal 7", "ayat (1)."], [], [], S.BODY),
    ("S1", "UU 4/2009", S.BODY, {"last_pasal": 4}, ["Pasal 5", "Isi."],
     [("pasal", "Pasal 5", ""), ("text", "", "Isi.")], [], S.BODY),
    ("S2", "Lampiran II item 234", S.BODY, {"last_pasal": 2}, ["Pasal 2A"], [("pasal", "Pasal 2A", "")], [], S.BODY),
    ("S3", "UU 19/1948", S.BODY, {"last_pasal": 9, "blocks": [("pasal", "Pasal 9")]},
     ["Isi.", "Pasal 9", "Isi.", "Pasal 11"],
     [("text", "", "Isi."), ("pasal", "Pasal 9", ""), ("text", "", "Isi."), ("pasal", "Pasal 11", "")],
     ["'Pasal 9' printed where Pasal 10 belongs; kept as printed"], S.BODY),
    ("S4", "UU 7/2021", S.BODY, {"last_pasal": 4, "blocks": [("pasal", "Pasal 4")]},
     ["sehingga berbunyi sebagai berikut:", "Pasal 7", "Isi.", "Pasal 8"],
     [("text", "", "sehingga berbunyi sebagai berikut: Pasal 7 Isi. Pasal 8")], [], S.BODY),
    ("S5", "UU 19/1997", S.BODY, {"last_pasal": 8, "last_bab": 3}, ["BAB III", "KETENTUAN PIDANA", "Pasal 9"],
     [("bab", "BAB III", "KETENTUAN PIDANA"), ("pasal", "Pasal 9", "")], [], S.BODY),
    ("S6", "UU 25/1956", S.PREAMBLE, {"blocks": [("preamble", "Menetapkan")]},
     ["BAB I.", "Tentang Urusan Rumah-Tangga", "dan Kewajiban-Kewajiban", "Pasal 1."],
     [("bab", "BAB I", "Tentang Urusan Rumah-Tangga dan Kewajiban-Kewajiban"), ("pasal", "Pasal 1", "")], [],
     S.BODY),
    ("S7", "Lampiran II item 70", S.BODY, {"last_pasal": 3, "blocks": [("pasal", "Pasal 3")]},
     ["Bagian Kesatu", "Umum"], [("text", "", "Bagian Kesatu Umum")], [], S.BODY),
    ("S7", "Lampiran II item 70", S.BODY, {"last_pasal": 3, "last_bab": 1}, ["Bagian Kesatu", "Umum", "Pasal 4"],
     [("bagian", "Bagian Kesatu", "Umum"), ("pasal", "Pasal 4", "")], [], S.BODY),
    ("S8", "UU 4/2009", S.BODY, {"last_pasal": 1, "blocks": [("pasal", "Pasal 1")]},
     ["(2) Dalam hal", "(1) Setiap orang."], [("text", "", "(2) Dalam hal"), ("ayat", "(1)", "Setiap orang.")], [],
     S.BODY),
    ("S10", "UU 4/2009", S.BODY, {"last_pasal": 1, "blocks": [("pasal", "Pasal 1")]},
     ["huruf b dan", "c. bahwa"], [("text", "", "huruf b dan c. bahwa")], [], S.BODY),
    ("S13", "UU 6/1964", S.FRONT, {}, ["PRESIDEN", "REPUBLIK INDONESIA", "UNDANG-UNDANG No. 6 TAHUN 1964"],
     [("title", "", "UNDANG-UNDANG No. 6 TAHUN 1964")], [], S.FRONT),
    ("S14", "UU 6/1964", S.PREAMBLE, {"blocks": [("preamble", "Mengingat")]}, [": 1. Pasal 5 ayat (1);"],
     [("item", "1.", "Pasal 5 ayat (1);")], [], S.PREAMBLE),
    ("S16", "UU 4/2009", S.BODY, {"last_pasal": 175, "blocks": [("pasal", "Pasal 175")]},
     ["Agar setiap orang mengetahuinya, memerintahkan", "pengundangan Undang-Undang ini.",
      "Disahkan di Jakarta", "pada tanggal 12 Januari 2009"],
     [("closing", "", "Agar setiap orang mengetahuinya, memerintahkan pengundangan Undang-Undang ini."),
      ("closing", "", "Disahkan di Jakarta"), ("closing", "", "pada tanggal 12 Januari 2009")], [], S.CLOSING),
    ("S18", "UU 4/2009", S.CLOSING, {"last_pasal": 9, "blocks": CLOSED, "part": S.BODY}, ["PENJELASAN", "ATAS"],
     [("penjelasan", "", "PENJELASAN ATAS")], [], S.PENJELASAN_UMUM),
    ("S19", "UU 2/1962", S.PENJELASAN_PASAL, {"last_pasal": 13, "p_last_pasal": 5, "blocks": [("p_pasal", "Pasal 5")]},
     ["Cukup jelas.", "Pasal 12.", "Cukup jelas"],
     [("text", "", "Cukup jelas."), ("p_pasal", "Pasal 12", ""), ("text", "", "Cukup jelas")], [],
     S.PENJELASAN_PASAL),
    ("S21", "UU 2/2025", S.PENJELASAN_UMUM, {"last_pasal": 2, "amending_law": True, "blocks": [("umum", "", "Umum")]},
     ["Pasal I", "Angka 1", "Pasal 4", "Cukup jelas."],
     [("p_pasal", "Pasal I", ""), ("p_label", "Angka 1", "Pasal 4 Cukup jelas.")], [], S.PENJELASAN_PASAL_I),
    ("S22", "UU 2/2025", S.PENJELASAN_UMUM, {"last_pasal": 2, "blocks": [("umum", "", "Umum")]},
     ["Kalimat satu.", "Kalimat dua."], [("text", "", "Kalimat satu."), ("text", "", "Kalimat dua.")], [],
     S.PENJELASAN_UMUM),
    ("S23", "UU 13/2022", S.CLOSING, {"last_pasal": 2, "blocks": EXPLAINED, "part": S.PENJELASAN_PASAL},
     ["LAMPIRAN", "PETA WILAYAH", "PENJELASAN"],
     [("lampiran", "LAMPIRAN", ""), ("lampiran_text", "", "PETA WILAYAH"), ("lampiran_text", "", "PENJELASAN")],
     [], S.LAMPIRAN),
    ("S24", "UU 14/2013", S.LAMPIRAN, {"last_pasal": 2, "blocks": [("lampiran", "LAMPIRAN I")]},
     ["Salinan sesuai dengan aslinya", "KEMENTERIAN SEKRETARIAT NEGARA", "LAMPIRAN II", "Tabel"],
     [("lampiran", "LAMPIRAN II", ""), ("lampiran_text", "", "Tabel")], [], S.LAMPIRAN),
    ("S24", "UU 2/2025", S.CLOSING, {"last_pasal": 2, "blocks": CLOSED, "part": S.AMENDING},
     ["Salinan sesuai dengan aslinya", "Kepala Biro", "PENJELASAN"], [("penjelasan", "", "PENJELASAN")],
     ["salinan: copy certified ('Salinan sesuai dengan aslinya'); left out"], S.PENJELASAN_UMUM),
    ("S25", "UU 2/2025", S.SALINAN, {"last_pasal": 2, "blocks": CLOSED, "part": S.BODY, "salinan_lines": 15},
     ["TAMBAHAN"], [("closing", "", "TAMBAHAN")], ["salinan: no end found after 15 lines; text kept"], S.CLOSING),
    ("S26", "UU 14/2013", S.PREAMBLE, {"blocks": [("preamble", "Menetapkan")]}, ["Pasal I", "Beberapa ketentuan"],
     [("pasal", "Pasal I", ""), ("text", "", "Beberapa ketentuan")], [], S.AMENDING),
    ("S27", "UU 18/2025", S.AMENDING, {"last_pasal": 1, "points": 1, "blocks": PASAL_I + [("item", "1.", "Ketentuan diubah")]},
     ["sehingga berbunyi:", "BAB V", "PARIWISATA", "Pasal 4", "Pasal II"],
     [("bab", "BAB V", "PARIWISATA"), ("pasal", "Pasal 4", ""), ("pasal", "Pasal II", "")], [], S.AMENDING),
    ("S42", "UU 16/2019", S.AMENDING, {"last_pasal": 1, "blocks": PASAL_I},
     ["1. Ketentuan Pasal 7 diubah sehingga berbunyi sebagai berikut:", "Pasal 7", "(2) Isi.", "2. Pasal 9 dihapus.",
      "Pasal II"],
     [("item", "1.", "Ketentuan Pasal 7 diubah sehingga berbunyi sebagai berikut:"), ("pasal", "Pasal 7", ""),
      ("ayat", "(2)", "Isi."), ("item", "2.", "Pasal 9 dihapus."), ("pasal", "Pasal II", "")], [], S.AMENDING),
    # a quote of ayat alone, opened by "… berbunyi sebagai berikut:", ends at the next change
    ("S42", "UU 13/2022", S.AMENDING, {"last_pasal": 1, "points": 2, "blocks": PASAL_I},
     ["3. Ketentuan ayat (2) Pasal 5 diubah sehingga berbunyi sebagai berikut:", "(2) Isi.", "4. Pasal 9 dihapus."],
     [("item", "3.", "Ketentuan ayat (2) Pasal 5 diubah sehingga berbunyi sebagai berikut:"), ("ayat", "(2)", "Isi."),
      ("item", "4.", "Pasal 9 dihapus.")], [], S.AMENDING),
    ("S28", "UU 16/1953", S.AMENDING, {"last_pasal": 1, "blocks": PASAL_I + [("text", "", "Isi.")]}, ["Pasal 2"],
     [("pasal", "Pasal 2", "")], [], S.BODY),
    ("S29", "UU 2/1953", S.AMENDING, {"last_pasal": 1, "blocks": PASAL_I + [("text", "", "diubah.")]},
     ["diubah.", "Pasal 2"], [("pasal", "Pasal 2", "")], [], S.BODY),
    ("S29", "UU 12/1957", S.AMENDING,
     {"last_pasal": 1, "quoted_one": True, "blocks": PASAL_I + [("text", "", "berbunyi sebagai berikut: Pasal 1")]},
     ["Isi.", "Pasal 2"], [("pasal", "Pasal 2", "")], [], S.QUOTED),
    ("S30", "UU 18/2025", S.FRONT, {"blocks": [("title", "", "PERUBAHAN ATAS UNDANG-UNDANG")]},
     ["Pasal 1", "Beberapa ketentuan dalam Undang-Undang diubah sebagai berikut:"],
     [("pasal", "Pasal I", ""), ("text", "", "Beberapa ketentuan dalam Undang-Undang diubah sebagai berikut:")],
     ["'Pasal 1' read as 'Pasal I' (amending law, OCR)"], S.AMENDING),
    ("S32", "UU 6/1967", S.PENJELASAN_UMUM, {"last_pasal": 1, "blocks": [("penjelasan", "", "PENJELASAN")]},
     ["I.", "UMUM", "Teks."], [("umum", "", "Umum"), ("text", "", "Teks.")], [], S.PENJELASAN_UMUM),
    ("S33", "Lampiran II item 190", S.PENJELASAN_UMUM, {"last_pasal": 1, "blocks": [("umum", "", "Umum")]},
     ["Ayat (1)", "Pasal 1", "Ayat (1)"], [("text", "", "Ayat (1)"), ("p_pasal", "Pasal 1", ""),
                                          ("p_label", "Ayat (1)", "")], [], S.PENJELASAN_PASAL),
    ("S22", "UU 24/1956", S.PENJELASAN_UMUM, {"last_pasal": 3, "blocks": [("umum", "", "Umum")]},
     ["1. Telah dimaklumi, bahwa terdapat 10 Propinsi.", "2. Telah dimaklumi pula, bahwa pembahagian itu",
      "tidak memenuhi harapan."],
     [("text", "", "1. Telah dimaklumi, bahwa terdapat 10 Propinsi."),
      ("text", "", "2. Telah dimaklumi pula, bahwa pembahagian itu tidak memenuhi harapan.")], [], S.PENJELASAN_UMUM),
    ("S22", "UU 27/1953", S.PENJELASAN_PASAL, {"last_pasal": 3, "p_last_pasal": 1, "blocks": [("p_pasal", "Pasal 1")]},
     ["Ayat 1. Muntwet 1912 dihentikan berlakunya.", "Ayat 2. Ayat ini menetapkan perlakuan."],
     [("text", "", "Ayat 1. Muntwet 1912 dihentikan berlakunya."), ("text", "", "Ayat 2. Ayat ini menetapkan perlakuan.")],
     [], S.PENJELASAN_PASAL),
    ("S35", "UU 1/1974", S.PENJELASAN_PASAL, {"last_pasal": 9, "p_last_pasal": 2, "blocks": [("p_pasal", "Pasal 2")]},
     ["Pasal 3", "(1) Undang-undang ini menganut asas monogami.", "(2)Pengadilan memberi putusan selain pada ayat",
      "(3) huruf a."],
     [("p_pasal", "Pasal 3", ""), ("p_label", "(1)", "Undang-undang ini menganut asas monogami."),
      ("p_label", "(2)", "Pengadilan memberi putusan selain pada ayat (3) huruf a.")], [], S.PENJELASAN_PASAL),
    ("S36", "UU 13/1997", S.PENJELASAN_UMUM, {"last_pasal": 3, "blocks": [("umum", "", "Umum")]},
     ["Arah penyempurnaan meliputi:", "1. persyaratan:", "a. kebaruan;", "b. jangka waktu;", "2. penghapusan Pasal 7",
      "a. huruf b;"],
     [("text", "", "Arah penyempurnaan meliputi:"), ("item", "1.", "persyaratan:"), ("item", "a.", "kebaruan;"),
      ("item", "b.", "jangka waktu;"), ("item", "2.", "penghapusan Pasal 7 a. huruf b;")], [], S.PENJELASAN_UMUM),
    ("S36", "UU 1/1962", S.PENJELASAN_PASAL, {"last_pasal": 3, "p_last_pasal": 0, "blocks": [("pasal_demi_pasal", "", "Pasal demi Pasal")]},
     ["Pasal 1", "a. Masa tunas tidak mengurangi.", "b. Tempat ditentukan.", "Pasal 2"],
     [("p_pasal", "Pasal 1", ""), ("item", "a.", "Masa tunas tidak mengurangi."), ("item", "b.", "Tempat ditentukan."),
      ("p_pasal", "Pasal 2", "")], [], S.PENJELASAN_PASAL),
    ("S48", "UU 1/1962", S.BODY, {"last_pasal": 0, "blocks": [("bab", "BAB I", "KETENTUAN UMUM.")]},
     ["Pasal 1.", "a. Penyakit karantina ialah:", "(1) Pes;", "(2) Kolera;", "b. Masa tunas ialah:", "(1) Pes: enam hari;",
      "c. Kapal: ialah alat pengangkut."],
     [("pasal", "Pasal 1", ""), ("item", "a.", "Penyakit karantina ialah:"), ("item", "(1)", "Pes;"),
      ("item", "(2)", "Kolera;"), ("item", "b.", "Masa tunas ialah:"), ("item", "(1)", "Pes: enam hari;"),
      ("item", "c.", "Kapal: ialah alat pengangkut.")], [], S.BODY),
    ("S48", "UU 1/1962", S.BODY, {"last_pasal": 0, "blocks": [("bab", "BAB I", "KETENTUAN UMUM.")]},
     ["Pasal 1", "a. Penyakit karantina.", "(1) Menteri menetapkan."],
     [("pasal", "Pasal 1", ""), ("item", "a.", "Penyakit karantina."), ("ayat", "(1)", "Menteri menetapkan.")], [], S.BODY),
    ("S58", "Perda Kota Surabaya 9/2010", S.PENJELASAN_UMUM,
     {"last_pasal": 9, "blocks": [("umum", "", "Umum"), ("pasal_demi_pasal", "", "Pasal demi Pasal")]},
     ["Pasal 1 : Cukup jelas.", "Pasal 5 : Cukup jelas."],            # Pasal 2 to 4 are not explained
     [("p_pasal", "Pasal 1", ""), ("text", "", "Cukup jelas."), ("p_pasal", "Pasal 5", ""), ("text", "", "Cukup jelas.")],
     [], S.PENJELASAN_PASAL),
    ("S58", "a reference to a pasal the law does not have", S.PENJELASAN_PASAL,
     {"last_pasal": 9, "p_last_pasal": 3, "blocks": [("p_pasal", "Pasal 3"), ("text", "", "Lihat.")]},
     ["Pasal 40 : ketentuan lain."], [("text", "", "Pasal 40 : ketentuan lain.")], [], S.PENJELASAN_PASAL),
    ("S37", "UU 13/1997", S.PENJELASAN_UMUM,
     {"last_pasal": 3, "amending_law": True, "blocks": [("umum", "", "Umum"), ("pasal_demi_pasal", "", "Pasal demi Pasal")]},
     ["Angka 1", "Perubahan pada angka 3 merupakan penyempurnaan.", "Angka 2", "Cukup jelas."],
     [("p_pasal", "Pasal I", ""), ("p_label", "Angka 1", "Perubahan pada angka 3 merupakan penyempurnaan."),
      ("p_label", "Angka 2", "Cukup jelas.")],
     ["penjelasan: 'Angka 1' with no 'Pasal I' printed before it; read under Pasal I"], S.PENJELASAN_PASAL_I),
    ("S37", "UU 13/1997", S.PENJELASAN_UMUM,
     {"last_pasal": 3, "blocks": [("umum", "", "Umum"), ("pasal_demi_pasal", "", "Pasal demi Pasal")]},
     ["Angka 1", "Cukup jelas."], [("text", "", "Angka 1 Cukup jelas.")], [], S.PENJELASAN_UMUM),
    ("S38", "UU 30/1964", S.PENJELASAN_PASAL, {"last_pasal": 10, "p_last_pasal": 8, "blocks": [("p_pasal", "Pasal 8")]},
     ["Pasal 9", "Cukup jelas.", "Mengetahui:", "Sekretaris Negara,", "ttd."],
     [("p_pasal", "Pasal 9", ""), ("text", "", "Cukup jelas."), ("closing", "", "Mengetahui:"),
      ("closing", "", "Sekretaris Negara,"), ("closing", "", "ttd.")], [], S.CLOSING),
    ("S39", "UU 13/1952", S.CLOSING, {"last_pasal": 9, "blocks": CLOSED, "part": S.BODY},
     ["PENJELASAN ATAS UNDANG UNDANG NO 13 TAHUN 1952", "TENTANG", "PERUBAHAN BERSELANG DARI JUMLAH OPSENTEN",
      "Seperti telah diterangkan di dalam penjelasan tentang", "Undang-undang pemungutan bea-bea tambahan.",
      "Bea-bea spesifik belum disesuaikan."],
     [("penjelasan", "", "PENJELASAN ATAS UNDANG UNDANG NO 13 TAHUN 1952 TENTANG PERUBAHAN BERSELANG DARI JUMLAH OPSENTEN"),
      ("text", "", "Seperti telah diterangkan di dalam penjelasan tentang Undang-undang pemungutan bea-bea tambahan."),
      ("text", "", "Bea-bea spesifik belum disesuaikan.")], [], S.PENJELASAN_UMUM),
    ("S39", "Perppu 13/1959", S.CLOSING, {"last_pasal": 9, "blocks": CLOSED, "part": S.BODY},
     ["PENJELASAN ATAS PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG", "No. 13 TAHUN 1959", "tentang",
      "PERUBAHAN DAN TAMBAHAN", "Maksud peraturan ini ialah."],
     [("penjelasan", "", ("PENJELASAN ATAS PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG No. 13 TAHUN 1959 tentang "
                          "PERUBAHAN DAN TAMBAHAN")), ("text", "", "Maksud peraturan ini ialah.")], [], S.PENJELASAN_UMUM),
    ("S47", "UU 12/2011", S.LAMPIRAN, {"last_pasal": 2, "blocks": [("lampiran", "LAMPIRAN II")]},
     ["Disahkan di Jakarta", "pada tanggal"],
     [("closing", "", "Disahkan di Jakarta"), ("lampiran_text", "", "pada tanggal")], [], S.LAMPIRAN),
    ("S46", "UU 12/2011", S.LAMPIRAN, {"last_pasal": 2, "blocks": [("lampiran", "LAMPIRAN II")]},
     ["Contoh:", "LAMPIRAN I"], [("lampiran_text", "", "Contoh:"), ("lampiran_text", "", "LAMPIRAN I")], [], S.LAMPIRAN),
    ("S23", "UU 9/2017", S.LAMPIRAN, {"last_pasal": 2, "blocks": ENACTING_PERPPU},
     ["PENJELASAN", "ATAS", "PERATURAN PEMERINTAH", "PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 1 TAHUN 2017",
      "I. UMUM"],
     [("lampiran_text", "", "PENJELASAN"), ("lampiran_text", "", "ATAS"), ("lampiran_text", "", "PERATURAN PEMERINTAH"),
      ("lampiran_text", "", "PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA"), ("lampiran_text", "", "NOMOR 1 TAHUN 2017"),
      ("lampiran_text", "", "I. UMUM")], [], S.LAMPIRAN),
    ("S23", "UU 9/2017", S.LAMPIRAN, {"last_pasal": 2, "blocks": ENACTING_PERPPU},
     ["PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 9 TAHUN 2017", "I. UMUM", "Dalam rangka.",
      "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas."],
     [("penjelasan", "", "PENJELASAN ATAS UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 9 TAHUN 2017"),
      ("umum", "", "Umum"), ("text", "", "Dalam rangka."), ("pasal_demi_pasal", "", "Pasal demi Pasal"),
      ("p_pasal", "Pasal 1", ""), ("text", "", "Cukup jelas.")], [], S.PENJELASAN_PASAL),
])
def test_a_state_reads_its_lines(rule, law, state, setup, lines, blocks, warned, after):
    setup = dict(setup)
    assert read(state, lines, setup.pop("blocks", ()), setup.pop("part", None), **setup) == (blocks, warned, after)


def test_the_closing_lies_over_its_part_and_gives_way_to_it():      # RUU drafts: RANCANGAN glued (S17, G4)
    ctx = Context(state=S.CLOSING, part=S.BODY, last_pasal=9)
    ctx.doc.blocks.extend([Block("pasal", "Pasal 9"), Block("closing", text="Disahkan di Jakarta")])
    lines = [classify("RANCANGAN")]
    step(ctx, View(lines, 0))
    assert (ctx.doc.blocks[-1].text, ctx.state) == ("Disahkan di Jakarta RANCANGAN", S.CLOSING)


def test_every_state_reads_every_line():
    assert set(TABLE) == set(State)
    for state, cells in TABLE.items():
        last = cells[-1]
        assert last.kind is None and last.guard is structure.always, state


UUD_LEAD = ["PERUBAHAN KEDUA", "UNDANG-UNDANG DASAR", "NEGARA REPUBLIK INDONESIA TAHUN 1945",
            "DENGAN RAHMAT TUHAN YANG MAHA ESA", "MAJELIS PERMUSYAWARATAN RAKYAT REPUBLIK INDONESIA,",
            "berdasarkan Pasal 37 Undang-Undang Dasar mengubah Pasal 18 dan",
            "Pasal 28I sehingga selengkapnya berbunyi sebagai berikut:"]


def test_an_amendment_of_the_uud_opens_with_the_pasal_it_changes():      # Perubahan Kedua and Keempat, 2026-12-28
    doc = parse_lines([*UUD_LEAD, "Pasal 18", "(3) Pemerintahan daerah dipilih.", "(6) Pemerintahan daerah berhak.",
                       "Pasal 18A", "Hubungan wewenang diatur.", "BAB XA", "HAK ASASI MANUSIA", "Pasal 281",
                       "Hak untuk hidup.", "Pasal 28J", "Setiap orang wajib.", "Pasal 30", "Usaha pertahanan.",
                       "ATURAN PERALIHAN", "Pasal I", "Peraturan yang ada berlaku.",
                       "Perubahan tersebut diputuskan dalam rapat", "paripurna.", "Ditetapkan di Jakarta"])
    body = doc.blocks[next(i for i, b in enumerate(doc.blocks) if b.kind == "pasal"):]
    assert [(b.kind, b.label, b.text) for b in body] == [
        ("pasal", "Pasal 18", ""), ("ayat", "(3)", "Pemerintahan daerah dipilih."),
        ("ayat", "(6)", "Pemerintahan daerah berhak."),
        ("pasal", "Pasal 18A", ""), ("text", "", "Hubungan wewenang diatur."),
        ("bab", "BAB XA", "HAK ASASI MANUSIA"), ("pasal", "Pasal 281", ""), ("text", "", "Hak untuk hidup."),
        ("pasal", "Pasal 28J", ""), ("text", "", "Setiap orang wajib."),
        ("pasal", "Pasal 30", ""), ("text", "", "Usaha pertahanan."),
        ("bab", "", "ATURAN PERALIHAN"), ("pasal", "Pasal I", ""), ("text", "", "Peraturan yang ada berlaku."),
        ("text", "", "Perubahan tersebut diputuskan dalam rapat paripurna."), ("closing", "", "Ditetapkan di Jakarta")]


def test_the_uud_opens_with_its_pembukaan():
    doc = parse_lines(["UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA", "TAHUN 1945", "PEMBUKAAN",
                       "Bahwa sesungguhnya kemerdekaan itu", "ialah hak segala bangsa.", "Dan perjuangan pergerakan",
                       "telah sampailah.", "UNDANG-UNDANG DASAR", "BAB I", "BENTUK", "Pasal 1", "Satu."])
    assert [(b.kind, b.text) for b in doc.blocks[:6]] == [
        ("title", "UNDANG-UNDANG DASAR NEGARA REPUBLIK INDONESIA TAHUN 1945"), ("preamble", "PEMBUKAAN"),
        ("preamble", "Bahwa sesungguhnya kemerdekaan itu ialah hak segala bangsa."),
        ("preamble", "Dan perjuangan pergerakan telah sampailah."), ("preamble", "UNDANG-UNDANG DASAR"),
        ("bab", "BENTUK")]


def test_the_uud_ends_in_parts_of_their_own():
    doc = parse_lines(["UNDANG-UNDANG DASAR", "NEGARA REPUBLIK INDONESIA TAHUN 1945", "BAB I", "BENTUK", "Pasal 1",
                       "(1) Satu.", "(2) Dua.", "ATURAN PERALIHAN", "Pasal I", "Panitia mengatur.", "ATURAN TAMBAHAN",
                       "(1) Dalam enam bulan.", "(2) Majelis bersidang."])
    assert [(b.kind, b.label, b.text) for b in doc.blocks[-6:]] == [
        ("bab", "", "ATURAN PERALIHAN"), ("pasal", "Pasal I", ""), ("text", "", "Panitia mengatur."),
        ("bab", "", "ATURAN TAMBAHAN"), ("ayat", "(1)", "Dalam enam bulan."), ("ayat", "(2)", "Majelis bersidang.")]


def test_a_cell_name_is_one_cell():
    cells = {id(c): c for row in TABLE.values() for c in row}.values()
    names = [c.name for c in cells]
    assert len(names) == len(set(names))


def _inventory() -> dict[str, set[str]]:
    """Each id of the Structure and Known gaps tables with the names in its Code (Cell) column."""
    rows = {}
    for line in RULES.read_text(encoding="utf-8").splitlines():
        if m := re.match(r"^\| ([SG]\d+) \|", line):
            code = line.split("|")[-3]                          # Code, or Cell for a gap
            rows[m[1]] = set(re.findall(r"`([\w.]+)`", code))
    return rows


def test_every_rule_sits_in_the_cells_the_inventory_names():
    cells = {c.name: c for row in TABLE.values() for c in row}
    inventory = _inventory()
    for rule, names in inventory.items():
        carrying = {name for name, c in cells.items() if rule in c.ids}
        assert names & cells.keys() == carrying, rule
        for name in names - cells.keys():                        # a function or constant outside the table
            target = structure
            for part in name.split("."):
                target = getattr(target, part)
    assert {i for c in cells.values() for i in c.ids} <= inventory.keys()
