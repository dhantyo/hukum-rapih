"""The fixed wording of a regulation's parts, one row per wording (decision 0037; plan section 3,
``docs/plan-one-akn-structure-2026-12.md``).

A part is worded differently by type, era and region: "Dengan persetujuan Dewan Perwakilan
Rakyat" in 1956, "Dengan Persetujuan Bersama" from 2004, "Diumumkan" in the 1940s. Each wording
is a row naming the part it opens and where it was found; the line rules of ``lines.py`` are
built from these rows. A new wording is a new row and a test, not a new branch.

``pattern`` is a regular expression for the start of the line, so OCR and old spelling can be
read ("Disahka[nh]", "D[j]?akarta").
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Wording:
    part: str
    pattern: str
    source: str


# the heads of the Pembukaan's parts (L13); what follows the head on its line is its text
PEMBUKAAN_HEADS = (
    Wording("menimbang", "Menimbang", "all"),
    Wording("mengingat", "Mengingat", "all"),
    Wording("mendengar", "Mendengar", "5 of 10 Perppu and Perpres of 1959-1965, Perppu 44/1960 (survey section 1)"),
    Wording("memperhatikan", "Memperhatikan", "Perpres 15/1964 (survey section 1)"),
    Wording("keputusan", "Menetapkan", "all"),
    Wording("keputusan", "MEMUTUSKAN|Memutuskan", "all"),
    Wording("persetujuan", r"Dengan [Pp]ersetujuan(?: [Bb]ersama)?",
            "'Dengan persetujuan Dewan Perwakilan Rakyat' (UU 29/1956); 'Bersama' from 2004 (L10 37, L12 55)"),
)

# the decisions under MEMUTUSKAN, each shown as a point of its own with its text under it: the
# law enacted ("Menetapkan") and, in older laws, what is revoked or ended first; a number before
# the verb ("I.", "Pertama:") and "Dengan" are part of the point's head (corpus/reader_text.py)
DECISION_HEADS = (
    Wording("menetapkan", "[Mm]enetapkan|MENETAPKAN", "all; 'I. Menetapkan:' (UU 24/1956)"),
    Wording("mencabut", "[Mm]encabut|[Mm]entjabut|MENCABUT",
            "'MEMUTUSKAN: Mencabut: 1. …' (UU 2/1964), 'Dengan mencabut' (UU 4/1984), 'I. Mentjabut' (UU 12/1950)"),
    Wording("membatalkan", "[Mm]embatalkan", "'Dengan membatalkan segala peraturan …' (UU 1/1951), 'I. Membatalkan' (UU 21/1946)"),
    Wording("menghapuskan", "[Mm]enghapuskan", "'I. Menghapuskan Pemerintahan Daerah …' (UU 10/1950)"),
    Wording("membubarkan", "[Mm]embubarkan", "'I. Membubarkan: 1. \"Daerah Bali\" …' (UU 69/1958)"),
    Wording("mengubah", "[Mm]engubah", "'Dengan mengubah Undang-undang No. 25 tahun 1959 …' (UU 9/1967)"),
)

# lines of the Pembukaan that stand alone, before Menimbang (L14)
OPENING_LINES = (
    Wording("frasa", "DENGAN RAHMAT TUHAN YANG MAHA ESA", "from 1969 (UU 5/1969); L12 15"),
    Wording("jabatan", "PRESIDEN REPUBLIK INDONESIA,?", "all central types; L12 16"),
    Wording("jabatan", "Presiden Republik Indonesia,",
            "old laws print it in small letters, with its comma (2026-12-14: UU 7/1951)"),
)

# the lines that open the closing (L21, L22), in old spelling and OCR too
CLOSING_LINES = (
    # not when a subject follows: a pasal on promulgation starts so (2026-12-16: UU 12/2011
    # Pasal 81 "Agar setiap orang mengetahuinya, Peraturan Perundang-undangan harus diundangkan")
    Wording("perintah", "Agar (?:supaya )?setiap orang (?:dapat )?mengetahui(?:nja|nya)(?!\\s*,?\\s*[A-Z])",
            "'Agar supaya … dapat mengetahuinya' in old laws (UU 29/1956); L12 161"),
    Wording("pengesahan", "Disahka[nh] di|Disjahkan di", "UU from 1956; 'Disjahkan' old spelling, 'Disahkah' OCR"),
    Wording("pengesahan", "Ditetapkan di|Dikeluarkan di", "'Ditetapkan di Yogyakarta' (UU 21/1947, 9/1949); Perppu, PP, Perpres"),
    Wording("pengesahan", "D[j]?akarta,? (?:pada )?tanggal", "UU 1/1945: 'Djakarta, tanggal 23 Nopember 1945'"),
    Wording("pengundangan", "Diundangkan di|Diundangkan pada", "from 1956"),
    Wording("pengundangan", "Diumumkan", "1945-1950 (UU 2/1950 Pasal 6)"),
    Wording("lembaran", "LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN|TAMBAHAN LEMBARAN NEGARA", "L12 172-173"),
)


def alternatives(rows: tuple[Wording, ...]) -> str:
    """The rows' patterns as one regex alternation, in row order."""
    return "|".join(w.pattern for w in rows)

# Notes about the copy, not law text (plan section 4): BPK's database printed them under old
# laws, after the law and its Penjelasan. Measured 2026-12-14 on the text store: in 130 UU and
# Perppu files no Pasal or BAB heading follows a NOTE_OPENS line before a Penjelasan or Lampiran
# heading.
NOTE_OPENS = (
    Wording("kutipan", r"Kutipan\s*:", "'Kutipan: LEMBARAN NEGARA … YANG TELAH DICETAK ULANG' (UU 14/1969)"),
    Wording("sumber", r"Sumber\s*:\s*LN\b", "'Sumber: LN 1968/55' (UU 5/1968)"),
    Wording("lampiran_gambar", r"Di (?:dalam dokumen ini|bawah ini) terdapat lampiran",
            "the menu text of a picture Lampiran (UU 5/1968, Perppu 1/1964)"),
    Wording("lampiran_gambar", r"CATATAN\s*:?\s*TERDAPAT LAMPIRAN", "'CATATAN: TERDAPAT LAMPIRAN FILE GAMBAR' (UU 23/1957)"),
    Wording("lampiran_gambar", r"LAMPIRAN GAMBAR LIHAT FISIK", "the picture Lampiran is in the printed copy (UU 15/1958)"),
)
# A note's head opens a note only next to another note line: "CATATAN:" also heads real text
# under a Penjelasan's table (UU 27/1954)
NOTE_HEADS = (
    Wording("garis", r"-{20,}$", "the rule above 'CATATAN' (UU 5/1968, UU 35/1953)"),
    Wording("catatan", r"CATATAN\s*:?$", "UU 5/1968, UU 49/1958"),
)
# lines that are notes only under a head: an erratum and the DPR's approval footnote
NOTE_FOLLOWS = (
    Wording("ralat", r"RALAT\b", "a printing error corrected (UU 9/1951, UU 10/1970)"),
    Wording("persetujuan_dpr", r"(?:\*\)\s*)?Disetujui D\.\s?P\.\s?R\.", "1950s UU (UU 1/1955, UU 49/1958)"),
)
