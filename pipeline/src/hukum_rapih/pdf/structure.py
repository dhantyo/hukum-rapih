"""Cleaned lines of an Indonesian regulation or draft -> a flat list of structural blocks
(BAB, Bagian, Paragraf, Pasal, ayat, list items, Penjelasan), written out by ``akn/bluebell.py``.

Structure markers are only accepted in sequence (Pasal n+1 after Pasal n, ayat (k+1) after (k),
b after a, ...). That keeps cross-references that happen to start a wrapped line ("Pasal 5 ayat
(1) ...") from being mistaken for headings. What each line is on its own comes from the line
registry (``lines.py``); this module decides what it means given what came before, with a state
machine: ``TABLE`` gives each ``State`` its cells, tried in order (docs/parser-rules.md,
"Structure", names the rule each cell carries out).
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from enum import StrEnum
from itertools import accumulate, takewhile
from pathlib import Path

from ..textstore import StoredPdf, stored_lines
from .lines import Kind, Line, classify, normalise
from .ocr_fix import Fixes
from .tables import join as join_tables
from .tables import table_of
from .vocabulary import CLOSING_LINES, PEMBUKAAN_HEADS

PARSER_VERSION = 51  # 51: a fraction printed over two lines is one line with a slash (rule P33; 2026-12-28: PP 35/2021 Pasal 16)
# 50: "M enimbang", a font's gap after the M (rule L37; 2026-12-28: Perda Kab. Tegal 16/2006 had its Pembukaan in the title)
# 49: a place and a date alone after the last pasal are the signing (rules L36, S59; 2026-12-28: Perda Prov. Jawa Tengah 7/1990 "Semarang, 24 Maret 1990"), and a law whose Pasal 1 lost its heading opens at Pasal 2 (S58)
# 48: a misread heading the headings around it confirm ("Pasa 42", "1 Pasal 39") is restored, and the pasal after a lost heading are read when they go on in order (rules L35, S57; 2026-12-28: Perda Kab. Kutai Kertanegara 4/2019, Perda Kab. Sintang 3/2009)
# 47: in a Penjelasan "Pasal 8 : Cukup jelas." and "Pasal 12 ayat (2) : …" open the pasal, their text under it (rule S60; 2026-12-28: Perda Kota Surabaya 9/2010 had no pasal in its Penjelasan)
# 46: an ayat or item put in between two others is one of its own: "(1a)", "13a.", "f1." (rules S55, S56; 2026-12-28: about 940 stood in the text of the one before them)
# 45: the Aturan Peralihan and Tambahan of the UUD 1945 and its Pembukaan are parts of their own (rules S53, S54; 2026-12-28: they ran into its Pasal 37 and its title)
# 44: the MPR's amendments of the UUD print only the pasal they change (rule S53; 2026-12-28: the first two opened with Pasal 5 and Pasal 18 and gave no text)
# 42: a later page of a table loses only a heading it repeats, a row that runs on under a tall cell joins that cell, and a repeated heading counts as left out (rule S44; 2026-12-25: UU 23/2014 lost 5 rows, Perpres 59/2017 a third of its words)
# 41: in a Lampiran, "LAMPIRAN IIA" over the law's own name and number is the law's next Lampiran, and that heading printed where the other pages have their number is not cut as a page header (rules S51, S52, P28; 2026-12-25: Perpres 60/2022, PP 9/2024), and printed again on each page it is text (Perpres 129/2018)
# 40: a misread heading word, "Pasai 385" (rule L31; 2026-12-24: PP 22/2021)
# 39: a body of Roman units ("I. Pasal 2 sub B dibaca:", "II. …") right under Menetapkan with no Pasal 1 is read as those units, the numeral as printed; an amending law's first "Pasal II" before another "Pasal II" is its Pasal I, kept as printed (rules L30, S50, S3; 2026-12-24: PP 28/1949, PP 38/1954, Perpres 27/1963 and PP 6/1997 gave no pasal). 38: a page that starts a pasal again from its heading, repeating word for word what the page before printed of it, replaces that copy, and so does a page scanned twice (rule P27; 2026-12-24: UU 9/1990 printed Pasal 9 (1) a. to c. twice, its retyped page 5 starting the pasal again, and its last page twice). 37: a pasal named by words ("Pasal tunggal", "Satu-satunya pasal.", "Pasal penutup") is a pasal without a number, its heading as printed; a body of diktum units ("Pertama:", "KEDUA.") with no Pasal 1 is read as those units; "Pasal l" before "Pasal 2" and "Pasal. 1" are Pasal 1; a control code a font gives for a symbol is the replacement mark (rules L2, L29, L30, S49, S50; 2026-12-24: UU 9/1949, PP 8/1946, PP 13/1958, Perpres 14/1965 and PP 46/2005 gave no pasal, Perpres 38/2014 no valid XML). 36: government site marks are page furniture wherever printed (a bare "depkumham.go.id", "www.bphn.go.id", a "jdih.*.go.id" stamp), and so is a serial or site mark before page-turn words ("SK No 081129 A Pasal 72 . .."); the copy certification's lines are kept apart as left_out, which word coverage does not count (rules P12, P19, S25; 2026-12-23: PP 10/2011 kept 40 marks, UU 71/1958 to UU 80/1958 the BPHN footer, and short PP failed word coverage on the certification alone). 35: before a pasal's first ayat, "(1)" after a lettered item ending in a colon opens a list in that item, not an ayat; a Penjelasan list may start as the first line under a pasal; "Pasal 2. …" is a page-turn word (rules S48, S36, P21; 2026-12-23: UU 1/1962 ran Pasal 1's points b to p into ayat (6) and kept "Pasal 2. …" in the text). 34: a Pembukaan head whose colon was read as a full stop or a "1" ("Menimbang. a. bahwa", "Menimbang 1 a. bahwa") still opens its list at "a." (rule L13; 2026-12-20: UU 62/2024 and UU 9/2023 had every Menimbang point run into one paragraph). 33: an amendment point's verb is looked for down to the end of its sentence, not only on its next line, and in a Lampiran a closing line of a part the law's closing already holds, or one with blanks ("TAHUN ... NOMOR ..."), is the Lampiran's text (rules S42, S47; 2026-12-19: UU 13/2022 read points 18 and 19 into the quoted Pasal 99 and its Lampiran II examples into its closing). 32: a Lampiran heading right after a line showing an example ("Contoh:") is the example, text of the Lampiran (rule S46; 2026-12-19: UU 12/2011 read two quoted headings as Lampiran II and Lampiran I again). 31: a Lampiran's heading printed again after its cover page of a few title lines is the same Lampiran, the heading a line of its text (rule S45; 2026-12-19: UU 1/2021 listed each of its 17 annexes twice). 30: a heading row each page of a Lampiran table repeats, with no row numbering the columns, is the joined table's heading, printed once (rule S44; 2026-12-18: UU 10/2008's electoral districts had "NO. PROVINSI ..." as a row on each page). 29: "Agar setiap orang mengetahuinya," followed by a capitalised subject opens a pasal's sentence, not the closing (rule L21; 2026-12-16: UU 10/2004 and UU 12/2011 lost every pasal after the one on promulgation to the closing). 28: a Lampiran table read from the PDF and kept in data/sources/tables is a table, its pages joined into one, written as a Bluebell TABLE (rule S44, plan step 6; 2026-12-14: UU 23/2014 had its 144 table pages as lines of five columns run together). 27: a Lampiran printed after the closing in a form L23 does not read ("LAMPIRAN 1", "LAMPIRAN A", "LAMPIRAN UNDANG-UNDANG 1950 No. 12") is a Lampiran, and "LAMPIRAN 2" in "LAMPIRAN 1" the next one (rule S43, plan step 6; 2026-12-14: UU 5/2003 and 17 other laws had it as closing text); "LAMPIRAN GAMBAR LIHAT FISIK" is a note (UU 15/1958); an attachment keeps its Roman number ("Lampiran II", was "Lampiran Ii"). 26: an amending law's quoted wording is read as its own structure in a QUOTE under the change that brings it, no longer as Pasal I's text and ayat (rule S42, plan step 5; 2026-12-14: UU 16/2019 and 206 other amending laws read quoted ayat as their own). 25: "Presiden Republik Indonesia," in small letters is the jabatan, no longer run into the title (2026-12-14: UU 7/1951 and 171 other old laws). 24: "Mendengar" and "Memperhatikan" are Pembukaan heads, no longer run into the Mengingat list; the Pembukaan's parts are named in the stored text (akn/pembukaan.py, decision 0037; 2026-12-14: Perppu 44/1960). 23: notes about the copy (BPK's "CATATAN", "Kutipan:", "Sumber: LN", a picture Lampiran's menu text, an erratum under "CATATAN") are kept apart as Catatan, not law text (2026-12-14: UU 5/1968, UU 14/1969, UU 10/1970; plan step 3). 22: a letter-spaced "P E N J E L A S A N" is the Penjelasan heading and ends a copy certification (2026-12-13: UU 9/1990 lost its Penjelasan after "Salinan sesuai dengan aslinya"). 21: the Penjelasan's structure (decision 0021): "(2)" printed without "Ayat", "Ayat (2a)" and "Huruf 1" are labels; a list after a colon is read as items; "Angka 1" with no Pasal I printed opens Pasal I; "Fatsal pertama. …" run into its text is a pasal; the heading keeps only its title and a paragraph starts at each sentence end under a pasal too; "Mengetahui:" and djpp footers leave the last entry (2026-11-28: UU 1/1974 "(2)", Perppu 2/2022 "Huruf 1", UU 13/1997, UU 1/1945, UU 13/1952 one block, UU 30/1964, UU 9/1976). 20: a joined file (decision 0023) with no Penjelasan or Lampiran heading of its own starts a Lampiran once the law's own text has ended, and a copy certification ends with its file; "PARA PEJABAT" in a text is no longer taken for leaked markup (2026-11-28: UU 13/2014 and 17 other ratification laws had the treaty, a file of its own, as Penjelasan or closing text; UU 2/2023). 19: a treaty's ARTICLE or PART line printed in a Lampiran no longer fails the AKN leak check (2026-11-28: UU 15/2009, UU 21/2009, UU 26/2014 kept their old text). 18: in a Lampiran, only a Penjelasan heading naming the law itself opens its Penjelasan; an enacted Perppu's stays in the Lampiran (2026-11-27: UU 9/2017 had the Perppu's heading for its Penjelasan, its own lost in the Lampiran). 17: a heading after "… berbunyi sebagai berikut:" is the amended law's quoted pasal, never a skipped or misprinted number of the law's own (UU 7/2021 lost Pasal 5 and 8). 16: page header and footer of scanned pages removed by where the OCR put them, not by their (misread) text (pdf/edges.py). 15: misread words of scanned pages corrected when the spell check is confident (pdf/ocr_fix.py, decision 0013). 14: scanned pages read with Indra OCR instead of Tesseract (decision 0012; parser unchanged). 13: misprinted pasal numbers confirmed by the next heading ("Pasal 9" twice, UU 19/1948). 12: OCR letters for digits in heading numbers ("Pasal S1"), spaced marks ("Pasal 84 ,"); amending Penjelasan: Angka above Ayat (UU 11, 12, 13/2022). 11: OCR specks after a Pasal heading ("Pasal 4 :", UU 29/2024); parallel OCR (same words). 10: OCR speck before a Pasal heading ("' Pasal 8", UU 135/2024). 9: browser print headers/footers dropped; separate Penjelasan PDF read (UU 19/2003). 8: v7 dropped a Penjelasan after a copy certification (UU 2/2025): fixed;
#                    Penjelasan of amending laws (Pasal I/II), OCR '1. UMUM'.
#                   7: amending laws keep quoted articles in Pasal I, white (hidden)
#                    text dropped, salinan certification left out, MEMORI PENJELASAN;
#                   6: scanned pages read with our own OCR (Tesseract ind), page-turn words
#                    anywhere on a page;
#                   5: printed lines rebuilt from word positions, page-turn words, headings
#                    with a full stop ("Pasal 1."), old numbering, closing line by line;
#                   2: page headers/numbers on every page (Pasal.id rules); 3: old-spelling closings and
#                    PENDJELASAN; 4: lists between a BAB heading and its first Pasal (UU 19/2003)
# Texts made by a parser older than this are re-converted on the next import; newer ones only
# when the record is flagged (kept old text, parse error, no text). Raise it only for a fix
# that changes laws which pass every check (2026-11-22: don't redo good work). 17: the
# self-check gate (decision 0026) keeps a redone text only when no check gets worse, so the
# v11 to v16 texts (about 1,900 on 2026-11-28, most v12) get v13 to v17's fixes. 20: v21's
# Penjelasan structure changed 1,351 of 2,022 laws parsed from their PDFs, every number of
# scripts/penjelasan_report.py stayed or fell, no self-check got worse and the words stayed the
# same (2026-11-28), so the v17 to v19 texts (about 1,980) get it; the 141 v20 ones do not.
PARSER_REDO_BELOW = 20
# Same, for texts read with OCR (scanned pages) only: a fix that changes only scanned pages
# redoes the ~330 OCR'd laws without the ~1,600 typed ones. 16: page header/footer by
# position (2026-11-24: UU 100/2024 kept "RESIDEN REPUBlK INDONESIA" in its title). 18: the
# gate, as for PARSER_REDO_BELOW (2026-11-28). 21: v21's Penjelasan structure, as above, for
# the 300 OCR'd texts too (most from the 2020s; measured on their text layer).
OCR_REDO_BELOW = 21

ORDINAL = {"PERTAMA": 1, "KESATU": 1, "KEDUA": 2, "KETIGA": 3, "KEEMPAT": 4, "KELIMA": 5,
           "KEENAM": 6, "KETUJUH": 7, "KEDELAPAN": 8, "KESEMBILAN": 9, "KESEPULUH": 10}
DECISION_RE = re.compile("|".join(w.pattern for w in PEMBUKAAN_HEADS if w.part == "keputusan"))
SALINAN_MAX = 15  # lines of a copy's certification block ("Salinan sesuai dengan aslinya" …)
NEXT_HEADING_WITHIN = 400  # lines, the heading itself included, a misprint check reads for the next Pasal (S3)
PENJELASAN_TITLE_LINES = 6  # lines after a Penjelasan heading that may hold the law it names (S23)
# lines at the start of a joined file that may hold its Penjelasan or Lampiran heading, after a
# crest caption or the TLN's own header (S34; UU 2/2016's header is 6 lines)
FILE_HEAD_LINES = 10
# a law cited in capitals, a Perppu marked: "PENGGANTI UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 1 TAHUN 2017"
CITED_RE = re.compile(r"\b(PENGGANTI\s+)?UNDANG-\s?UNDANG\b[A-Z ]*?\b(?:NOMOR|NO\.|No\.)\s*(\d+)\s+TAHUN\s+(\d{4})")
# the block a Penjelasan part line (Kind.PENJELASAN_PART) opens, and its text
PENJELASAN_PARTS = {"umum": "Umum", "pasal_demi_pasal": "Pasal demi Pasal"}
# words an old Penjelasan heading's title prints in small letters ("… No. 13 TAHUN 1959 / tentang
# PERUBAHAN …", Perppu 13/1959); any other small letter starts its first paragraph (S39)
TITLE_SMALL_RE = re.compile(r"\bN[or]\.|\btentang\b")
# a paragraph of an old Penjelasan numbered "8. Seperti dimaklumi …" (UU 24/1956, S22)
NUMBERED_PARAGRAPH_RE = re.compile(r"^\d{1,3}\.\s*[A-Z]")
# an amending law's numbered change says what it does to the amended law (S42, UU 16/2019)
AMENDMENT_VERB_RE = re.compile(r"\b(?:diubah|disisipkan|dihapus|ditambah(?:kan)?)\b")
# the words before the new wording an amending law quotes ("… sehingga berbunyi sebagai berikut:")
QUOTE_DUE_RE = re.compile(r"\bberbunyi\b[^.;]{0,40}:\s*$")
# a blank a sample leaves to fill in ("TAHUN ... NOMOR ...", "Diundangkan di …", S47)
BLANK_RE = re.compile(r"…|\.\s?\.\s?\.")
# after the signatures a line opening with "LAMPIRAN" is a Lampiran's heading in any form the
# line rule L23 leaves out ("LAMPIRAN 1", "LAMPIRAN A", "LAMPIRAN UNDANG-UNDANG 1950 No. 12")
LOOSE_LAMPIRAN_RE = re.compile(r"LAMPIRAN(?:[\s.:]|$)")
# a Lampiran heading that is only its number: Roman, Arabic or a letter ("LAMPIRAN. 1", "LAMPIRAN A")
# with a part's letter and number ("LAMPIRAN IIA", "LAMPIRAN I.B.1")
LAMPIRAN_NUMBER_RE = re.compile(r"LAMPIRAN[.:]?\s*([IVXLC]+(?:\.?[A-Z](?:\.\d+)?)?|\d+[A-Z]?|[A-Z])\.?$")
OWN_NUMBER_RE = re.compile(r"NOMOR\s+\d+\s+TAHUN\s+\d{4}$")
# a line that shows an example: what follows it is quoted ("Contoh:", "Contoh: LAMPIRAN I")
EXAMPLE_RE = re.compile(r"Contoh\b", re.IGNORECASE)


@dataclass
class Block:
    kind: str           # title, preamble, bab, bagian, paragraf, pasal, ayat, item, text,
    #                     penjelasan, umum, pasal_demi_pasal, p_pasal, p_label
    label: str = ""
    text: str = ""
    level: int = 0      # list nesting for items
    quoted: bool = False    # the amended law's wording, quoted in an amending law (S42)


@dataclass
class Document:
    blocks: list[Block] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    ocr_fixes: Fixes | None = None      # misread words corrected / left as read (pdf/ocr_fix.py)
    left_out: list[str] = field(default_factory=list)   # lines read but not law text: a copy's certification (S25)

    @property
    def pasal_count(self) -> int:
        return sum(1 for b in self.blocks if b.kind == "pasal" and not b.quoted)

    @property
    def amending(self) -> bool:
        """An amending law: its own articles are Pasal I, II … (the quoted new wording sits
        inside Pasal I)."""
        first = next((b.label for b in self.blocks if b.kind == "pasal"), "")
        return bool(re.search(r"\b[IVX]+\s*\.?$", first))

    @property
    def bab_count(self) -> int:
        return sum(1 for b in self.blocks if b.kind == "bab" and not b.quoted)


def join(a: str, b: str) -> str:
    if not a:
        return b
    if not b:
        return a
    if re.search(r"[A-Za-z]-$", a):           # Undang-\nUndang
        return a + b
    return f"{a} {b}"


def tidy(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"(\w)- (\w)", r"\1-\2", text)   # "Undang- Undang" from justified layout
    text = re.sub(r"\s+([,;:.)])", r"\1", text)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"([“‘])\s+", r"\1", text)
    text = re.sub(r"\s+([”’])", r"\1", text)
    text = re.sub(r"^:\s*", "", text)
    return text


def roman(s: str) -> int:
    vals = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}
    total = 0
    for i, ch in enumerate(s):
        v = vals[ch]
        total += -v if i + 1 < len(s) and vals[s[i + 1]] > v else v
    return total


def _follows(last: str, marker: str, kind: str) -> bool:
    if kind == "letter":
        return len(marker) == 1 and ord(marker) == ord(last) + 1
    return int(marker) == int(last) + 1


def is_caps(line: str) -> bool:
    letters = [c for c in line if c.isalpha()]
    return bool(letters) and all(c.isupper() for c in letters)


# --------------------------------------------------------------------------- structure


def is_heading(line: Line) -> bool:
    return Kind.PASAL in line or Kind.BAGIAN in line or Kind.PARAGRAF in line


def heading_number(label: str) -> int:
    return ORDINAL[label.upper()] if label.upper() in ORDINAL else roman(label.upper())


def pasal_number(num: str) -> int:
    """'5', '5A', 'IV', or a number in words: 'pertama', 'ke-tiga' (UU 1/1945)."""
    return int(re.match(r"\d+", num)[0]) if num[0].isdigit() else heading_number(num.replace("-", ""))



# --------------------------------------------------------------------------- the machine
#
# Structure is a state machine over classified lines. TABLE maps each State to its cells in the
# order they are tried: the first cell whose line class the line has and whose guard holds acts
# on the line. Counters live in Context and are read by guards; look-ahead guards read a View.


class State(StrEnum):
    FRONT = "front"                         # the title, before any preamble line or heading
    PREAMBLE = "preamble"                   # Menimbang … Menetapkan, and headings before Pasal 1
    BODY = "body"
    AMENDING = "amending"                   # an amending law's Pasal I, II and their numbered changes
    QUOTED = "quoted"                       # the amended law's wording quoted in one of them (S42)
    CLOSING = "closing"                     # Disahkan … LN lines, over the part it closes
    SALINAN = "salinan"                     # the copy's certification, left out, over a part
    CATATAN = "catatan"                     # notes about the copy, kept apart, over a part
    PENJELASAN_UMUM = "penjelasan_umum"     # the Penjelasan before its first pasal
    PENJELASAN_PASAL = "penjelasan_pasal"   # Pasal demi Pasal
    PENJELASAN_PASAL_I = "penjelasan_pasal_i"   # Pasal demi Pasal of an amending law: Pasal I, II
    LAMPIRAN = "lampiran"
    DIKTUM = "diktum"                       # a body of diktum units (PERTAMA, KEDUA …), no pasal (S50)
    UUD_CHANGES = "uud_changes"             # what an amendment of the UUD 1945 prints, and the UUD's own Aturan (S53)


# CLOSING, SALINAN and CATATAN lie over a part of the document and give way to it (``settle``)
OVER = frozenset({State.CLOSING, State.SALINAN, State.CATATAN})

Lists = tuple[tuple[str, str], ...]


@dataclass
class Context:
    """The document so far and the counters the guards read. Only cell actions change it."""

    doc: Document = field(default_factory=Document)
    state: State = State.FRONT
    part: State = State.FRONT       # the last state that is not OVER: where CLOSING and SALINAN return
    last_pasal: int = 0
    last_bab: int = 0
    last_ayat: int = 0
    inserted: str = ""              # the last ayat or item an amendment put in after another: "1a", "f2" (S55, S56)
    # open lists inside the current ayat or pasal, outermost first: (kind, last marker); letters
    # inside a numbered item (or numbers inside a lettered one) nest one deeper
    lists: Lists = ()
    p_last_pasal: int = 0           # the Penjelasan's last pasal
    last_diktum: str = ""           # the word or numeral of the last diktum unit of a body without pasal (S50)
    p_last_ayat: int = 0            # its last "(n)" label under that pasal (S35)
    quoted_one: bool = False        # Pasal I has quoted the amended law's Pasal 1 (S29)
    quoting: bool = False           # the blocks now read are quoted wording (S42)
    points: int = 0                 # the last numbered change of the amending law's pasal (S42)
    amending_law: bool = False      # the body was AMENDING when the Penjelasan opened (S21)
    salinan_lines: int = 0          # lines of the certification left out so far (S25)

    @property
    def cur(self) -> Block | None:
        return self.doc.blocks[-1] if self.doc.blocks else None

    def enter(self, state: State) -> None:
        self.state = state
        if state not in OVER:
            self.part = state


@dataclass(frozen=True)
class View:
    """The line being read, with read-only access to the lines before and after it."""

    lines: Sequence[Line]
    at: int
    starts: frozenset[int] = frozenset()    # first line of each joined file after the first (S34)

    @property
    def before(self) -> str:
        return self.lines[self.at - 1].text if self.at else ""

    def ahead(self, n: int) -> Sequence[Line]:
        return self.lines[self.at + 1:self.at + 1 + n]


Guard = Callable[[Context, Line, View], bool]
Action = Callable[[Context, Line, View], int]     # lines used; 0: read the line again in the next state


@dataclass(frozen=True)
class Cell:
    name: str
    ids: tuple[str, ...]            # the rules of docs/parser-rules.md this cell carries out
    kind: Kind | None               # the line class it reads; None: any line
    guard: Guard
    action: Action
    then: State | Callable[[Context], State] | None = None    # next state; None: stay


@dataclass(frozen=True)
class Trace:
    """One cell's reading of one line, as ``step`` reports it to an observer (``hukum-rapih
    explain``). ``used`` 0: the cell read the line again in ``after``, which reports it once more."""

    at: int                 # index of the line in the normalised lines
    line: Line
    before: State
    cell: Cell
    after: State
    used: int


Observer = Callable[[Trace], None]


def ignore(trace: Trace) -> None:
    """The default observer: parsing does not depend on who watches."""


def step(ctx: Context, view: View, observe: Observer = ignore) -> int:
    line, before = view.lines[view.at], ctx.state
    for cell in TABLE[before]:
        if (cell.kind is None or cell.kind in line) and cell.guard(ctx, line, view):
            used = cell.action(ctx, line, view)
            then = cell.then(ctx) if callable(cell.then) else cell.then
            if then is not None:
                ctx.enter(then)
            observe(Trace(view.at, line, before, cell, ctx.state, used))
            return used or step(ctx, view, observe)
    raise AssertionError(f"no cell of {ctx.state} reads {line.text!r}")


# --------------------------------------------------------------------------- actions' tools


def emit(ctx: Context, block: Block) -> None:
    block.quoted = ctx.quoting
    ctx.doc.blocks.append(block)


def append(ctx: Context, text: str) -> None:
    """The line continues the open block (S11); after a heading it starts a text block."""
    cur = ctx.cur
    if cur is None or cur.kind in {"bab", "bagian", "paragraf", "pasal", "p_pasal"} or cur.quoted != ctx.quoting:
        emit(ctx, Block("text", text=text))
    else:
        cur.text = join(cur.text, text)


def place(lists: Lists, kind: str, marker: str) -> tuple[int, Lists] | None:
    """Nesting level (1 = outermost) and the open lists after ``marker`` if it can start or
    continue a list here, else None (S9, S10). ``kind`` is "letter" (a., b., ...) or "number"."""
    for depth in range(len(lists) - 1, -1, -1):          # continue an open list
        open_kind, last = lists[depth]
        if open_kind == kind and _follows(last, marker, kind):
            return depth + 1, (*lists[:depth], (kind, marker))
    if marker != ("a" if kind == "letter" else "1"):
        return None
    if lists and lists[-1][0] != kind:                   # nested list under an item
        return len(lists) + 1, (*lists, (kind, marker))
    return 1, ((kind, marker),)                          # new list at the top


# --------------------------------------------------------------------------- look-ahead guards


def take_title(view: View, caps: bool) -> tuple[str, int]:
    """A heading's title on the next line(s) (S6, S7), and the lines it and its heading use."""
    lines, i = view.lines, view.at
    parts, j = [], i + 1
    while j < len(lines):
        nxt = lines[j]
        if Kind.BAB in nxt or is_heading(nxt):
            break
        if caps and not is_caps(nxt.text):
            # older laws: the title in normal capitals, over up to four short lines
            # ("Tentang Urusan Rumah-Tangga" / "dan Kewajiban-Kewajiban" …), then a heading
            if j == i + 1 and nxt.text[:1].isupper():
                k = j
                while (k < len(lines) and k - j < 4 and len(lines[k].text.split()) <= 12
                       and not lines[k].text.endswith(":") and not is_heading(lines[k])
                       and not re.match(r"^[IVXLC]+\.\s", lines[k].text)):
                    k += 1
                if k < len(lines) and (is_heading(lines[k]) or re.match(r"^[IVXLC]+\.\s", lines[k].text)):
                    parts.extend(ln.text for ln in lines[j:k])
                    j = k
            break
        parts.append(nxt.text)
        j += 1
        if not caps:
            break
    return " ".join(parts), j - i


def title_follows(view: View) -> bool:
    """A capitals line follows that is not a Pasal heading (S5)."""
    return any(is_caps(ln.text) and Kind.PASAL not in ln for ln in view.ahead(1))


def next_heading(view: View) -> int | None:
    """Number of the next line that is a whole 'Pasal N' heading, within NEXT_HEADING_WITHIN
    lines (S3)."""
    for ln in view.ahead(NEXT_HEADING_WITHIN - 1):
        if (pasal := ln.get(Kind.PASAL)) and not pasal[0][-1].isalpha():
            return int(pasal[0]) if pasal[0].isdigit() else roman(pasal[0])
        if Kind.PENJELASAN in ln or Kind.CLOSING in ln:
            return None
    return None


def after_sentence(view: View) -> bool:
    """The line before ends a sentence or is a heading ("Cukup jelas" ends without a stop)."""
    prev = view.before.rstrip()
    return (prev.endswith((".", ";", ":", ")")) or is_caps(prev) or Kind.PASAL in classify(prev)
            or prev.lower().endswith("cukup jelas"))


def quote_follows(view: View) -> bool:
    """The line before leads into quoted text ("… sehingga berbunyi sebagai berikut:"): the
    heading is the amended law's own, quoted in an amending law (S4, UU 7/2021, Arabic pasal)."""
    return bool(re.search(r"berikut\s*:\s*$", view.before, re.IGNORECASE))


def misprinted(view: View, n: int, last: int) -> bool:
    """A heading whose printed number breaks the sequence but the next heading continues it
    (S3): a misprint in the copy ('Pasal 9' twice, UU 19/1948; 'Pasal 8' for 3, UU 29/1948;
    'Pasal II' for 11, UU 1/1951), or a number the copy skips (the next is one more than this).
    It must follow the end of a sentence, so a cross-reference wrapped onto its own line is not
    taken."""
    if not after_sentence(view) or quote_follows(view):
        return False
    nxt = next_heading(view)
    return nxt == last + 2 or (last + 1 < n <= last + 3 and nxt == n + 1)


def amends_so_far(doc: Document) -> bool:
    """Pasal I so far contains amendment wording (S28)."""
    k = max(i for i, b in enumerate(doc.blocks) if b.kind == "pasal" and not b.quoted)
    text = " ".join(b.text for b in doc.blocks[k:])
    return bool(re.search(r"diubah|disisipkan|dihapus|ditambah|sebagai berikut|berbunyi", text))


def reads_as_amending(doc: Document, view: View) -> bool:
    """The title says PERUBAHAN and 'Beberapa ketentuan … diubah' follows (S30)."""
    title = " ".join(b.text for b in doc.blocks if b.kind == "title").upper()
    nxt = " ".join(ln.text for ln in view.ahead(2))
    return "PERUBAHAN" in title and bool(re.match(
        r"^(Beberapa ketentuan|Ketentuan .{0,80}diubah|Undang-Undang Nomor .{0,200}diubah)", nxt))


def had_penjelasan(doc: Document) -> bool:
    return any(b.kind == "penjelasan" for b in doc.blocks)


# --------------------------------------------------------------------------- guards and actions


def always(ctx: Context, line: Line, view: View) -> bool:
    return True


def no_block_yet(ctx: Context, line: Line, view: View) -> bool:
    return ctx.cur is None


def in_bab(ctx: Context, line: Line, view: View) -> bool:
    return bool(ctx.last_bab)


def take_text(ctx: Context, line: Line, view: View) -> int:
    append(ctx, line.text)
    return 1


def emit_item(ctx: Context, item: tuple, level: int) -> None:
    emit(ctx, Block("item", label=f"{item[1]}.", text=item[2], level=level))


def place_item(ctx: Context, item: tuple) -> int | None:
    """Place a list item and keep the lists it opens; its level, None if it cannot be placed."""
    if placed := place(ctx.lists, item[0], item[1]):
        ctx.lists = placed[1]
        return placed[0]
    return None


def bab_follows(ctx: Context, line: Line, view: View) -> bool:
    n = heading_number(line.get(Kind.BAB)[0])
    return n == ctx.last_bab + 1 or (n == ctx.last_bab and title_follows(view))


def take_bab(ctx: Context, line: Line, view: View) -> int:
    label = line.get(Kind.BAB)[0]
    n = heading_number(label)
    ctx.last_bab = n + (n == ctx.last_bab)
    title, used = take_title(view, caps=True)
    emit(ctx, Block("bab", label=f"BAB {label}", text=title))
    return used


def take_bagian(ctx: Context, line: Line, view: View) -> int:
    title, used = take_title(view, caps=False)
    emit(ctx, Block("bagian", label=f"Bagian {line.get(Kind.BAGIAN)[0]}", text=title))
    return used


def take_paragraf(ctx: Context, line: Line, view: View) -> int:
    title, used = take_title(view, caps=False)
    emit(ctx, Block("paragraf", label=f"Paragraf {line.get(Kind.PARAGRAF)[0]}", text=title))
    return used


def pasal_follows(ctx: Context, line: Line, view: View) -> bool:
    """The next number, or the same one with a letter (S1, S2); anything else is a
    cross-reference that happens to start a wrapped line."""
    num = line.get(Kind.PASAL)[0]
    n = pasal_number(num)
    return n == ctx.last_pasal + 1 or (num[-1].isalpha() and n == ctx.last_pasal)


UUD_AMENDMENT_TITLE = re.compile(r"PERUBAHAN\s+\w+\s+UNDANG-UNDANG\s+DASAR\b")
UUD_LEAD_END = re.compile(r"berikut\s*[:.]?\s*$", re.IGNORECASE)
UUD_BAB = re.compile(r"BAB\s+([IVXLC]+[A-Z]?)")
UUD_ATURAN = re.compile(r"ATURAN (?:PERALIHAN|TAMBAHAN)")
UUD_ENDING = re.compile(r"Naskah perubahan ini\b|Perubahan tersebut diputuskan\b")
UUD_LAST_PASAL = 37


def uud_changes_open(ctx: Context, line: Line, view: View) -> bool:
    """The first heading after the lead-in of an amendment of the UUD 1945 ("mengubah Pasal 5 Ayat
    (1), Pasal 7, … berbunyi sebagai berikut:"), whatever its number (S53)."""
    title = next((b.text for b in ctx.doc.blocks if b.kind == "title"), "")
    return bool(UUD_AMENDMENT_TITLE.match(title) and UUD_LEAD_END.search(view.before))


def uud_pasal_number(num: str) -> int:
    """The number of a heading; past the UUD's last pasal its final digit is a letter ("Pasal 281" is 28I)."""
    n = pasal_number(num)
    return n if n <= UUD_LAST_PASAL else int(num[:2])


def uud_pasal_follows(ctx: Context, line: Line, view: View) -> bool:
    """A later number than the last one, or the same with a letter (S53)."""
    num = line.get(Kind.PASAL)[0]
    n = uud_pasal_number(num)
    return n > ctx.last_pasal or (num != str(n) and n == ctx.last_pasal)


def is_roman_pasal(ctx: Context, line: Line, view: View) -> bool:
    """The Aturan Peralihan and Tambahan number their pasal in Roman numerals, each from I (S53)."""
    return not line.get(Kind.PASAL)[0][0].isdigit()


def take_uud_pasal(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL)[0]
    ctx.last_pasal = uud_pasal_number(num)
    emit(ctx, Block("pasal", label=f"Pasal {num}"))
    ctx.last_ayat, ctx.lists = 0, ()
    return 1


def uud_ayat_follows(ctx: Context, line: Line, view: View) -> bool:
    """Only the changed ayat are printed: "Pasal 13", then (3) and (4) (S53)."""
    return int(line.get(Kind.AYAT)[0]) > ctx.last_ayat and after_sentence(view)


def is_uud_bab(ctx: Context, line: Line, view: View) -> bool:
    return bool(UUD_BAB.fullmatch(line.text))


def is_uud_aturan(ctx: Context, line: Line, view: View) -> bool:
    return bool(UUD_ATURAN.fullmatch(line.text))


def titled_uud(ctx: Context) -> bool:
    title = next((b.text for b in ctx.doc.blocks if b.kind == "title"), "")
    return title.startswith("UNDANG-UNDANG DASAR")


def uud_aturan_open(ctx: Context, line: Line, view: View) -> bool:
    """The UUD 1945's own Aturan Peralihan, after its last pasal (S53)."""
    return titled_uud(ctx) and is_uud_aturan(ctx, line, view)


def uud_pembukaan_opens(ctx: Context, line: Line, view: View) -> bool:
    return titled_uud(ctx) and line.text == "PEMBUKAAN"


def uud_alinea_starts(ctx: Context, line: Line, view: View) -> bool:
    """A paragraph of the UUD's Pembukaan, which has no labels: the line after a heading or a sentence's
    end, and the heading "UNDANG-UNDANG DASAR" over the body (S54)."""
    return titled_uud(ctx) and after_sentence(view)


def take_alinea(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("preamble", text=line.text))
    return 1


def take_uud_aturan(ctx: Context, line: Line, view: View) -> int:
    """A part like a BAB, printed without a number."""
    ctx.last_ayat = 0
    emit(ctx, Block("bab", text=line.text))
    return 1


def take_uud_bab(ctx: Context, line: Line, view: View) -> int:
    title, used = take_title(view, caps=True)
    emit(ctx, Block("bab", label=line.text, text=title))
    return used


def uud_ending_starts(ctx: Context, line: Line, view: View) -> bool:
    return bool(UUD_ENDING.match(line.text))


def take_uud_ending(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("text", text=line.text))
    return 1


def take_pasal(ctx: Context, line: Line, view: View, num: str = "") -> int:
    num = num or line.get(Kind.PASAL)[0]
    n = pasal_number(num)
    if n != ctx.last_pasal + 1 and not (num[-1].isalpha() and n == ctx.last_pasal):
        n = ctx.last_pasal + 1 if next_heading(view) == ctx.last_pasal + 2 else n
        ctx.doc.warnings.append(f"'Pasal {num}' printed where Pasal {n} belongs; kept as printed")
    ctx.last_pasal, ctx.points = n, 0
    emit(ctx, Block("pasal", label=f"Pasal {num}"))
    ctx.last_ayat, ctx.lists = 0, ()
    return 1


def take_named_pasal(ctx: Context, line: Line, view: View) -> int:
    """A pasal named by words ("Pasal tunggal."): a pasal without a number, its heading as printed;
    the count of numbered pasal is not moved (S49)."""
    emit(ctx, Block("pasal", text=line.get(Kind.NAMED_PASAL)[0]))
    ctx.last_ayat, ctx.lists, ctx.points = 0, (), 0
    return 1


def names_the_only_pasal(ctx: Context, line: Line, view: View) -> bool:
    """"Pasal tunggal" or "Satu-satunya pasal" opens a body; "Pasal penutup" follows a pasal (S49)."""
    return re.search(r"tunggal|satu-satunya", line.get(Kind.NAMED_PASAL)[0], re.IGNORECASE) is not None


def diktum_number(line: Line) -> int:
    return heading_number(line.get(Kind.DIKTUM)[0])


def in_words(unit: str) -> bool:
    return unit.upper() in ORDINAL


def diktum_opens(ctx: Context, line: Line, view: View) -> bool:
    """"PERTAMA:" right under MEMUTUSKAN or Menetapkan, with no Pasal 1 to come: the first diktum
    unit (S50). A "Pertama: Mencabut …" or "I. Membatalkan …" over a law's Pasal 1 or Pasal I is a
    point of the decision formula (2026-12-24: PP 15/1954)."""
    under_decision = ctx.cur is not None and ctx.cur.kind == "preamble" and DECISION_RE.fullmatch(ctx.cur.label)
    return diktum_number(line) == 1 and bool(under_decision) and next_pasal_printed(view) not in ("1", "I")


def diktum_follows(ctx: Context, line: Line, view: View) -> bool:
    """The next unit of the same series: "Kedua" after "Pertama", "II" after "I"; a Roman point
    inside a unit in words is its text (S50)."""
    unit = line.get(Kind.DIKTUM)[0]
    return (in_words(unit) == in_words(ctx.last_diktum)
            and diktum_number(line) == heading_number(ctx.last_diktum) + 1)


def take_diktum(ctx: Context, line: Line, view: View) -> int:
    """A diktum unit: a pasal without a number, its word as the heading; the line is read again
    for the text printed after the word (S50)."""
    ctx.last_diktum = line.get(Kind.DIKTUM)[0]
    emit(ctx, Block("pasal", text=ctx.last_diktum))
    ctx.last_ayat, ctx.lists = 0, ()
    return 0


def diktum_text_here(ctx: Context, line: Line, view: View) -> bool:
    return diktum_taken(ctx, line, view) and bool(line.get(Kind.DIKTUM)[1])


def diktum_taken(ctx: Context, line: Line, view: View) -> bool:
    return line.get(Kind.DIKTUM)[0] == ctx.last_diktum


def take_diktum_text(ctx: Context, line: Line, view: View) -> int:
    append(ctx, line.get(Kind.DIKTUM)[1])
    return 1


def closes_the_pasal(ctx: Context, line: Line, view: View) -> bool:
    """After a pasal, "Pasal penutup"; a "Pasal tunggal" there is the one of a law it quotes (S49,
    2026-12-24: UU 16/1951 enacts an emergency law whose only pasal it prints)."""
    return not names_the_only_pasal(ctx, line, view)


def pasal_1_read_as_i(ctx: Context, line: Line, view: View) -> bool:
    return line.get(Kind.PASAL) == ("1",) and reads_as_amending(ctx.doc, view)


def pasal_1_read_as_i_before_bab(ctx: Context, line: Line, view: View) -> bool:
    return not ctx.last_bab and pasal_1_read_as_i(ctx, line, view)


def pasal_1_read_as_i_in_bab(ctx: Context, line: Line, view: View) -> bool:
    return bool(ctx.last_bab) and pasal_1_read_as_i(ctx, line, view)


def take_pasal_1_as_i(ctx: Context, line: Line, view: View) -> int:
    ctx.doc.warnings.append("'Pasal 1' read as 'Pasal I' (amending law, OCR)")
    return take_pasal(ctx, line, view, "I")


def pasal_i_before_bab(ctx: Context, line: Line, view: View) -> bool:
    num = line.get(Kind.PASAL)[0]
    return (not num[0].isdigit() and pasal_number(num) == 1 and not ctx.last_bab
            and pasal_follows(ctx, line, view))


def next_pasal_printed(view: View) -> str | None:
    """The number printed in the next Pasal heading, Roman or not, before a closing (S3)."""
    ahead = takewhile(lambda ln: Kind.PENJELASAN not in ln and Kind.CLOSING not in ln,
                      view.ahead(NEXT_HEADING_WITHIN - 1))
    return next((pasal[0] for ln in ahead if (pasal := ln.get(Kind.PASAL))), None)


def pasal_i_misprinted(ctx: Context, line: Line, view: View) -> bool:
    """An amending law's first heading printed "Pasal II" and the next one "Pasal II" too: its
    Pasal I, the number kept as printed (S3; 2026-12-24: PP 6/1997)."""
    return (line.get(Kind.PASAL) == ("II",) and not ctx.last_bab and ctx.last_pasal == 0
            and after_sentence(view) and not quote_follows(view) and next_pasal_printed(view) == "II")


def pasal_follows_or_misprinted(ctx: Context, line: Line, view: View) -> bool:
    return pasal_follows(ctx, line, view) or misprinted(view, pasal_number(line.get(Kind.PASAL)[0]),
                                                        ctx.last_pasal)


def pasal_after_a_lost_one(ctx: Context, line: Line, view: View) -> bool:
    """A later pasal whose own next heading goes on from it, after one or more whose heading the copy
    lost (S57): Pasal 47, then "Pasal 49", "Pasal 50" …. A reference on its own line goes on in small
    letters. The lost heading may not come
    later (pages scanned out of order), and what an amending law prints is another law's wording."""
    num, nxt = line.get(Kind.PASAL)[0], next(iter(view.ahead(1)), None)
    return (num.isdigit() and int(num) > ctx.last_pasal > 0 and goes_on(ctx, view, int(num)) and not quote_follows(view)
            and nxt is not None and not nxt.text[:1].islower()
            and not amends_so_far(ctx.doc) and not pasal_to_come(view, str(ctx.last_pasal + 1)))


def pasal_to_come(view: View, num: str) -> bool:
    """Pasal ``num`` stands as a heading further on, before the law's closing or Penjelasan."""
    rest = takewhile(lambda ln: Kind.PENJELASAN not in ln and Kind.CLOSING not in ln, view.ahead(len(view.lines)))
    return any(ln.get(Kind.PASAL) == (num,) for ln in rest)


def goes_on(ctx: Context, view: View, n: int) -> bool:
    """The next heading is Pasal ``n`` + 1, and this one stands after a sentence or a title, or the one
    after that is ``n`` + 2 (a title without a number over each pasal: PP 102/1961)."""
    ahead = (ln.get(Kind.PASAL)[0] for ln in view.ahead(len(view.lines)) if Kind.PASAL in ln)
    after_next = [next(ahead, ""), next(ahead, "")]
    return next_heading(view) == n + 1 and (
        after_sentence(view) or after_title(ctx) or after_next == [str(n + 1), str(n + 2)])


def pasal_2_opens_the_body(ctx: Context, line: Line, view: View) -> bool:
    """"Pasal 2" before "Pasal 3", with no Pasal 1 or Pasal II to come: the copy lost the heading of
    Pasal 1, whose text stays in the Pembukaan (S58)."""
    return (line.get(Kind.PASAL)[0] == "2" and next_heading(view) == 3
            and (after_sentence(view) or after_title(ctx))
            and not pasal_to_come(view, "1") and not pasal_to_come(view, "II"))


def signs_the_law(ctx: Context, line: Line, view: View) -> bool:
    """"Semarang, 24 Maret 1990" after the last pasal's sentence (S59)."""
    return after_sentence(view) and next_heading(view) is None and ctx.last_pasal > 0


def after_title(ctx: Context) -> bool:
    return ctx.cur is not None and ctx.cur.kind in {"bab", "bagian", "paragraf"}


def take_pasal_after_a_lost_one(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL)[0]
    ctx.doc.warnings.append(f"no heading read between Pasal {ctx.last_pasal} and Pasal {num}")
    ctx.last_pasal = int(num) - 1
    return take_pasal(ctx, line, view)


def ayat_follows(ctx: Context, line: Line, view: View) -> bool:
    return int(line.get(Kind.AYAT)[0]) == ctx.last_ayat + 1


def take_ayat(ctx: Context, line: Line, view: View) -> int:
    number, text = line.get(Kind.AYAT)
    ctx.last_ayat, ctx.lists = int(number), ()
    emit(ctx, Block("ayat", label=f"({number})", text=text))
    return 1


def next_inserted(ctx: Context, base: str, suffix: str) -> bool:
    """"1a" after 1, "1b" after "1a", "f1" after f (S55, S56)."""
    first = "a" if suffix.isalpha() else "1"
    return suffix == first or ctx.inserted == base + chr(ord(suffix) - 1)


def inserted_ayat_follows(ctx: Context, line: Line, view: View) -> bool:
    base, suffix, _ = line.get(Kind.INSERTED_AYAT)
    return int(base) == ctx.last_ayat and next_inserted(ctx, base, suffix) and after_sentence(view)


def take_inserted_ayat(ctx: Context, line: Line, view: View) -> int:
    """An ayat between two others; the count goes on from the one before it."""
    base, suffix, text = line.get(Kind.INSERTED_AYAT)
    ctx.inserted, ctx.lists = base + suffix, ()
    emit(ctx, Block("ayat", label=f"({base}{suffix})", text=text))
    return 1


def _depth_of(lists: Lists, base: str) -> int:
    """The level of the open list whose last item is ``base``, 0 when none is."""
    return next((depth for depth in range(len(lists), 0, -1) if lists[depth - 1][1] == base), 0)


def inserted_item_follows(ctx: Context, line: Line, view: View) -> bool:
    base, suffix, _ = line.get(Kind.INSERTED_ITEM)
    return bool(_depth_of(ctx.lists, base)) and next_inserted(ctx, base, suffix)


def take_inserted_item(ctx: Context, line: Line, view: View) -> int:
    """An item between two others of an open list, whose count goes on from the one before it."""
    base, suffix, text = line.get(Kind.INSERTED_ITEM)
    depth = _depth_of(ctx.lists, base)
    ctx.inserted, ctx.lists = base + suffix, ctx.lists[:depth]
    emit(ctx, Block("item", label=f"{base}{suffix}.", text=text, level=depth))
    return 1


def item_fits(ctx: Context, line: Line, view: View) -> bool:
    item = line.get(Kind.LIST_ITEM)
    return place(ctx.lists, item[0], item[1]) is not None


def sub_item_fits(ctx: Context, line: Line, view: View) -> bool:
    """Before a pasal's first ayat, "(1)" after a lettered item ending in a colon opens a list
    nested in that item, and "(2)" … go on with it; they are not ayat (S48)."""
    number = line.get(Kind.AYAT)[0]
    placed = place(ctx.lists, "number", number)
    nested = not ctx.last_ayat and placed is not None and placed[0] > 1
    return nested and (number != "1" or (ctx.cur is not None and ctx.cur.kind == "item"
                                         and ctx.cur.text.rstrip().endswith(":")))


def take_sub_item(ctx: Context, line: Line, view: View) -> int:
    number, text = line.get(Kind.AYAT)
    level = place_item(ctx, ("number", number))
    emit(ctx, Block("item", label=f"({number})", text=text, level=level))
    return 1


def take_item(ctx: Context, line: Line, view: View) -> int:
    item = line.get(Kind.LIST_ITEM)
    emit_item(ctx, item, place_item(ctx, item))
    return 1


def own_pasal_2(ctx: Context, line: Line, view: View) -> bool:
    """``Pasal 2`` after Pasal I is the law's own: "Pasal I." was a misprint for Pasal 1 (no
    amendment wording so far, UU 16/1953), or it follows a finished sentence and no quoted Pasal 1
    (UU 2/1953, 12/1957), where a quoted pasal follows "… berbunyi sebagai berikut:" (S28, S29)."""
    return ctx.last_pasal == 1 and line.get(Kind.PASAL) == ("2",) and (
        not amends_so_far(ctx.doc) or (not ctx.quoted_one and view.before.rstrip().endswith(".")))


def read_again(ctx: Context, line: Line, view: View) -> int:
    return 0


def is_pasal_1(ctx: Context, line: Line, view: View) -> bool:
    return line.get(Kind.PASAL) == ("1",)


def take_quoted_pasal_1(ctx: Context, line: Line, view: View) -> int:
    ctx.quoted_one = True
    return open_quote(ctx, line, view)


def quoted_heading(ctx: Context, line: Line, view: View) -> bool:
    """BAB, Bagian, Paragraf and Arabic Pasal inside Pasal I are the amended law's quoted wording,
    when they stand where a heading can (a cross-reference wrapped onto its own line cannot)."""
    pasal = line.get(Kind.PASAL)
    return (Kind.BAB in line or Kind.BAGIAN in line or Kind.PARAGRAF in line
            or bool(pasal and pasal[0][0].isdigit())) and after_sentence(view)


def quote_due(ctx: Context, line: Line, view: View) -> bool:
    """The change read so far ends "… berbunyi sebagai berikut:": its new wording follows (S42)."""
    cur = ctx.cur
    return cur is not None and not cur.quoted and bool(QUOTE_DUE_RE.search(cur.text))


def open_quote(ctx: Context, line: Line, view: View) -> int:
    ctx.quoting = True
    return 0


def close_quote(ctx: Context, line: Line, view: View) -> int:
    ctx.quoting, ctx.last_ayat = False, 0       # the quote's ayat are not the amending law's
    return 0


POINT_LINES = 10    # the most lines a change's sentence runs to (S42; UU 13/2022's point 19 names its verb on the 7th)


def next_amendment_point(ctx: Context, line: Line, view: View) -> bool:
    """The amending law's next numbered change: the number after the last one, and its sentence
    (``_sentence``) says what it does ("2. Di antara Pasal 65 dan Pasal 66 disisipkan …", S42; 2026-12-19: UU
    13/2022's "18. Ketentuan huruf D Bab II sebagaimana tercantum dalam Lampiran I …" has
    "diubah" on its 7th line, and points 18 and 19 were read into the quoted Pasal 99). A
    numbered item of the quoted wording is neither."""
    kind, number, text = line.get(Kind.LIST_ITEM)
    return kind == "number" and int(number) == ctx.points + 1 and bool(AMENDMENT_VERB_RE.search(
        _sentence([text, *(ahead.text for ahead in view.ahead(POINT_LINES - 1))])))


def _sentence(lines: list[str]) -> str:
    """The lines down to the first that ends a sentence (".", ":"), and at least two, joined: a
    change whose verb is misprinted names the next change's verb on its next line (UU 3/2009's
    "10. Pasal 31 ayat (5) di hapus." before "11. Ketentuan Pasal 31A diubah …")."""
    end = next((k for k, text in enumerate(lines) if text.rstrip().endswith((".", ":"))), len(lines) - 1)
    return " ".join(lines[:max(end, 1) + 1])


def take_amendment_point(ctx: Context, line: Line, view: View) -> int:
    item = line.get(Kind.LIST_ITEM)
    ctx.points, ctx.lists = int(item[1]), ((item[0], item[1]),)
    emit_item(ctx, item, 1)
    return 1


def own_roman_pasal(ctx: Context, line: Line, view: View) -> bool:
    """The amending law's own next pasal ("Pasal II") ends the quoted wording before it."""
    return not line.get(Kind.PASAL)[0][0].isdigit() and pasal_follows(ctx, line, view)


def opener_takes(ctx: Context, line: Line, view: View) -> bool:
    """A line that opens another part (the Penjelasan, the closing, a Lampiran) ends a quote."""
    return any((cell.kind is None or cell.kind in line) and cell.guard(ctx, line, view) for cell in OPENERS)


# the quoted wording's own headings: the line class, the block, the printed word, a title in capitals
QUOTED_HEADINGS = ((Kind.BAB, "bab", "BAB", True), (Kind.BAGIAN, "bagian", "Bagian", False),
                   (Kind.PARAGRAF, "paragraf", "Paragraf", False))


def take_quoted_heading(ctx: Context, line: Line, view: View) -> int:
    """A heading of the quoted wording, as printed: its number is the amended law's, not counted."""
    kind, block, word, caps = next(row for row in QUOTED_HEADINGS if row[0] in line)
    title, used = take_title(view, caps=caps)
    emit(ctx, Block(block, label=f"{word} {line.get(kind)[0]}", text=title))
    return used


def take_quoted_pasal(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL)[0]
    emit(ctx, Block("pasal", label=f"Pasal {num}"))
    # a law quoted whole from its Pasal 1 (an enacted UU Darurat, UU 13/1953): its Pasal 2 is quoted too
    ctx.last_ayat, ctx.lists, ctx.quoted_one = 0, (), ctx.quoted_one or num == "1"
    return 1


def heading_stands(ctx: Context, line: Line, view: View) -> bool:
    return after_sentence(view)


def penjelasan_to_come(ctx: Context, line: Line, view: View) -> bool:
    return not had_penjelasan(ctx.doc)


def cited(text: str) -> tuple[bool, str, str] | None:
    """(a Perppu, number, year) of the first law cited in capitals in ``text``."""
    m = CITED_RE.search(text)
    return (bool(m[1]), m[2], m[3]) if m else None


def penjelasan_of_the_law(ctx: Context, line: Line, view: View) -> bool:
    """In a Lampiran, a Penjelasan heading that names the law itself: its Penjelasan, read after
    the Lampiran from a separate PDF. Any other is the Penjelasan of what the Lampiran prints
    whole, such as an enacted Perppu (S23, UU 9/2017)."""
    title = ctx.doc.blocks[0].text if ctx.doc.blocks and ctx.doc.blocks[0].kind == "title" else ""
    heading = " ".join([line.text, *(ahead.text for ahead in view.ahead(PENJELASAN_TITLE_LINES))])
    return penjelasan_to_come(ctx, line, view) and cited(title) is not None and cited(heading) == cited(title)


def take_penjelasan_heading(ctx: Context, line: Line, view: View) -> int:
    ctx.amending_law = ctx.part is State.AMENDING
    umum = line.get(Kind.PENJELASAN_UMUM)
    emit(ctx, Block("penjelasan", text=umum[0] if umum else line.text))
    if umum:
        emit(ctx, Block("umum", text="Umum"))
    return 1


def numeral_alone(ctx: Context, line: Line, view: View) -> bool:
    return line.get(Kind.PENJELASAN_PART) == ("",)


def take_part(ctx: Context, line: Line, view: View) -> int:
    part = line.get(Kind.PENJELASAN_PART)[0]
    emit(ctx, Block(part, text=PENJELASAN_PARTS[part]))
    return 1


def pasal_i_of_penjelasan(ctx: Context, line: Line, view: View) -> bool:
    """An amending law's Penjelasan explains Pasal I, Pasal II (S21)."""
    num = line.get(Kind.PASAL)[0]
    return not num[0].isdigit() and ctx.amending_law and roman(num) == ctx.p_last_pasal + 1


def open_p_pasal(ctx: Context, n: int, label: str) -> None:
    """A Penjelasan pasal: its labels and lists start afresh."""
    ctx.p_last_pasal, ctx.p_last_ayat, ctx.lists = n, 0, ()
    emit(ctx, Block("p_pasal", label=label))


def take_p_pasal_i(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL)[0]
    open_p_pasal(ctx, roman(num), f"Pasal {num}")
    return 1


def implicit_pasal_i(ctx: Context, line: Line, view: View) -> bool:
    """'Angka 1' in an amending law's Pasal demi Pasal, before any pasal: the first change of
    Pasal I, printed without the heading (S37, UU 13/1997)."""
    return (ctx.amending_law and not ctx.p_last_pasal and line.get(Kind.PENJELASAN_LABEL)[0] == "Angka 1"
            and any(b.kind == "pasal_demi_pasal" for b in ctx.doc.blocks))


def take_implicit_pasal_i(ctx: Context, line: Line, view: View) -> int:
    """Pasal I opens under its changes; the label is read again in it."""
    ctx.doc.warnings.append("penjelasan: 'Angka 1' with no 'Pasal I' printed before it; read under Pasal I")
    open_p_pasal(ctx, 1, "Pasal I")
    return 0


def p_pasal_follows(ctx: Context, line: Line, view: View) -> bool:
    """The Penjelasan's next pasal, or any later pasal of the law after a sentence end: old
    laws explain only some pasal (UU 2/1962: Pasal 5, then Pasal 12) (S19); or a misprint the
    next heading confirms (S20)."""
    num = line.get(Kind.PASAL)[0]
    n, last = pasal_number(num), ctx.p_last_pasal
    skipped = last < n <= ctx.last_pasal and num[0].isdigit() and after_sentence(view)
    return bool((num[0].isdigit() or last) and (
        n == last + 1 or (num[-1].isalpha() and n == last) or skipped
        or (last and misprinted(view, n, last))))


def take_p_pasal(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL)[0]
    n, last = pasal_number(num), ctx.p_last_pasal
    if last and n != last + 1 and next_heading(view) == last + 2:
        n = last + 1
    open_p_pasal(ctx, n, f"Pasal {num}")
    return 1


def fatsal_follows(ctx: Context, line: Line, view: View) -> bool:
    """'Fatsal pertama.', 'Fatsal kedua.' … in sequence: an old Penjelasan's pasal (S40, UU 1/1945)."""
    return pasal_number(line.get(Kind.FATSAL)[0]) == ctx.p_last_pasal + 1


def take_fatsal(ctx: Context, line: Line, view: View) -> int:
    """The pasal, then the explanation printed on the same line."""
    num, text = line.get(Kind.FATSAL)
    open_p_pasal(ctx, pasal_number(num), f"Pasal {num}")
    append(ctx, text)
    return 1


def run_in_pasal_follows(ctx: Context, line: Line, view: View) -> bool:
    """'Pasal 8 : Cukup jelas.': the next pasal, or a later one of the law after a sentence end, as
    in S19 (S60)."""
    n, last = pasal_number(line.get(Kind.PASAL_RUN_IN)[0]), ctx.p_last_pasal
    return n == last + 1 or (last < n <= ctx.last_pasal and after_sentence(view))


def take_run_in_pasal(ctx: Context, line: Line, view: View) -> int:
    num = line.get(Kind.PASAL_RUN_IN)[0]
    open_p_pasal(ctx, pasal_number(num), f"Pasal {num}")
    return take_run_in(ctx, line, view)


def run_in_pasal_again(ctx: Context, line: Line, view: View) -> bool:
    """'Pasal 12 ayat (2) : …' under Pasal 12: the pasal is printed again before each of its ayat (S60)."""
    num, ayat, huruf, _ = line.get(Kind.PASAL_RUN_IN)
    return bool(ayat or huruf) and pasal_number(num) == ctx.p_last_pasal


def take_run_in(ctx: Context, line: Line, view: View) -> int:
    """The ayat and huruf named on the line as labels, unless that ayat is open; then the text."""
    _, ayat, huruf, text = line.get(Kind.PASAL_RUN_IN)
    opens_ayat = ayat and int(ayat) != ctx.p_last_ayat
    labels = (f"Ayat ({ayat})" if opens_ayat else "", f"Huruf {huruf}" if huruf else "")
    for label in filter(None, labels):
        emit(ctx, Block("p_label", label=label))
    ctx.p_last_ayat, ctx.lists = int(ayat or ctx.p_last_ayat), ()
    append(ctx, text)
    return 1


def p_part(ctx: Context) -> State:
    """A Penjelasan pasal heading ends the Umum part, unless it was numbered 0 (``Pasal 0A``)."""
    return State.PENJELASAN_PASAL if ctx.p_last_pasal else State.PENJELASAN_UMUM


def take_p_label(ctx: Context, line: Line, view: View) -> int:
    label, text = line.get(Kind.PENJELASAN_LABEL)
    ctx.lists = ()
    emit(ctx, Block("p_label", label=label, text=text))
    return 1


def entry_ended(view: View) -> bool:
    """The line before ends a sentence or a "Cukup jelas", or is the pasal's heading: not a
    reference wrapped onto the next line ("… pada ayat" / "(2) huruf a")."""
    prev = view.before.rstrip()
    return prev.endswith(".") or prev.lower().endswith("cukup jelas") or Kind.PASAL in classify(prev)


def p_ayat_follows(ctx: Context, line: Line, view: View) -> bool:
    """'(2)' printed without 'Ayat' under a Penjelasan pasal, in sequence from '(1)' (S35,
    UU 1/1974); an amending law's next change may start again at '(1)'."""
    n = int(line.get(Kind.AYAT)[0])
    return (n == 1 or n == ctx.p_last_ayat + 1) and entry_ended(view)


def take_p_ayat(ctx: Context, line: Line, view: View) -> int:
    number, text = line.get(Kind.AYAT)
    ctx.p_last_ayat, ctx.lists = int(number), ()
    emit(ctx, Block("p_label", label=f"({number})", text=text))
    return 1


def p_item_follows(ctx: Context, line: Line, view: View) -> bool:
    """A list in the Penjelasan, strictly (S36): it starts only at 'a.' or '1.' right after a
    colon or as the first line under a pasal or label, and goes on only with the next letter or
    number of a list that is open."""
    kind, marker, _ = line.get(Kind.LIST_ITEM)
    goes_on = any(k == kind and _follows(last, marker, kind) for k, last in ctx.lists)
    first_under = ctx.cur.kind in {"p_pasal", "p_label"} and not ctx.cur.text
    starts = marker == ("a" if kind == "letter" else "1") and (
        first_under or ctx.cur.text.rstrip().endswith(":"))
    return goes_on or starts


def paragraph_starts(ctx: Context, line: Line, view: View) -> bool:
    """A sentence ended the open text and the line starts with a capital, or with a number and a
    capital (UU 24/1956): a new paragraph (S22). The PDF gives the parser lines, not paragraphs;
    this is the break the lines show."""
    return (ctx.cur.kind in {"text", "item", "p_label"} and ctx.cur.text.endswith(".")
            and (line.text[:1].isupper() or bool(NUMBERED_PARAGRAPH_RE.match(line.text))))


def title_line(text: str) -> bool:
    return all(c.isupper() for c in TITLE_SMALL_RE.sub("", text) if c.isalpha())


def after_heading(ctx: Context, line: Line, view: View) -> bool:
    """The first line under a part heading, or the first line after the Penjelasan heading that
    is not of its title (S39, UU 13/1952: the whole Penjelasan was read into its heading)."""
    return ctx.cur.kind in {"umum", "pasal_demi_pasal"} or (ctx.cur.kind == "penjelasan"
                                                            and not title_line(line.text))


def take_paragraph(ctx: Context, line: Line, view: View) -> int:
    ctx.lists = ()
    emit(ctx, Block("text", text=line.text))
    return 1


def past_front(ctx: Context) -> State:
    """A Pasal heading ends the front, unless it was numbered 0 (``Pasal 0A``)."""
    return State.BODY if ctx.last_pasal else State.PREAMBLE


def take_opening(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("preamble", text=line.text))
    return 1


def take_preamble_label(ctx: Context, line: Line, view: View) -> int:
    label, rest = line.get(Kind.PREAMBLE)
    emit(ctx, Block("preamble", label=label, text=rest))
    ctx.lists = ()
    if (item := classify(rest).get(Kind.LIST_ITEM)) and place_item(ctx, item):
        ctx.cur.text = ""
        emit_item(ctx, item, 1)
    return 1


def skip(ctx: Context, line: Line, view: View) -> int:
    return 1


def take_title_line(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("title", text=line.text))
    return 1


def label_alone(ctx: Context, line: Line, view: View) -> bool:
    return ctx.cur.kind == "preamble" and line.text.startswith(":")


def take_after_label(ctx: Context, line: Line, view: View) -> int:
    """The label alone, ": 1. …" on the next line: the first item, or the text, without the colon."""
    line = classify(line.text.lstrip(": ").strip())
    if not ctx.cur.text and (item := line.get(Kind.LIST_ITEM)) and place_item(ctx, item):
        emit_item(ctx, item, 1)
        return 1
    return take_flat_item(ctx, line, view) if Kind.LIST_ITEM in line else take_text(ctx, line, view)


def in_preamble_list(ctx: Context, line: Line, view: View) -> bool:
    return ctx.cur.kind in {"preamble", "item"}


def take_flat_item(ctx: Context, line: Line, view: View) -> int:
    """Menimbang and Mengingat lists are flat: an item that would nest is text."""
    item = line.get(Kind.LIST_ITEM)
    if place_item(ctx, item) == 1:
        emit_item(ctx, item, 1)
        return 1
    return take_text(ctx, line, view)


def own_closing_line(ctx: Context, line: Line, view: View) -> bool:
    """A closing line in a Lampiran is the law's own only while the law's closing holds no line of
    its part yet ("Diundangkan" printed after a Lampiran) and it leaves nothing blank to fill in.
    One of a part the closing holds is printed again by an attached law, and one with blanks
    ("TAHUN ... NOMOR ...") is an example: the Lampiran's text (S47; 2026-12-19: UU 13/2022's
    Lampiran II examples, "Disahkan di Jakarta" … "LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN ...
    NOMOR ...", were read into the law's closing, whose own LN number is on its cover page; UU
    12/2011's, 52 lines)."""
    read = {_closing_part(block.text) for block in ctx.doc.blocks if block.kind == "closing"}
    return _closing_part(line.text) not in read and not BLANK_RE.search(line.text)


def _closing_part(text: str) -> str | None:
    """The part of the closing a line opens (``CLOSING_LINES``: perintah, pengesahan, …)."""
    return next((w.part for w in CLOSING_LINES if re.match(w.pattern, text)), None)


def take_closing_line(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("closing", text=line.text))
    return 1


def gives_way(ctx: Context, line: Line, view: View) -> bool:
    """A Penjelasan heading or a draft's ``RANCANGAN`` line under the closing (S17)."""
    return Kind.PENJELASAN in line or line.text == "RANCANGAN"


def read_in_part(ctx: Context, line: Line, view: View) -> int:
    """The line is read by the part the closing lies over (``settle`` decides what is open next)."""
    ctx.enter(ctx.part)
    return step(ctx, view)


def settle(ctx: Context) -> State:
    """Back to the part, or to the closing while the open block is a closing line (S16)."""
    return State.CLOSING if ctx.part is not State.LAMPIRAN and ctx.cur.kind == "closing" else ctx.part


def sentence_goes_on(ctx: Context, line: Line, view: View) -> bool:
    """The ``Agar setiap orang …`` sentence joins until its full stop (S16)."""
    return ctx.cur.text.startswith("Agar") and not ctx.cur.text.rstrip().endswith(".")


def take_lampiran(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("lampiran", label=line.text))
    return 1


def loose_lampiran(ctx: Context, line: Line, view: View) -> bool:
    """A Lampiran heading printed after the closing in a form L23 does not read (S43; 2026-12-14:
    UU 5/2003's maps, "LAMPIRAN 1", were closing text)."""
    return bool(LOOSE_LAMPIRAN_RE.match(line.text))


def next_lampiran(ctx: Context, line: Line, view: View) -> bool:
    """A heading numbered one after the Lampiran it is printed in opens the next one ("LAMPIRAN 2"
    in "LAMPIRAN 1"; S43, UU 26/2002's 14 maps). A treaty's own annexes ("LAMPIRAN 1A", "LAMPIRAN
    D" after "LAMPIRAN C" in UU 11/2017) stay the text of the Lampiran that prints them."""
    here = LAMPIRAN_NUMBER_RE.match(line.text)
    return bool(here) and here[1] == _number_after(ctx)


OWN_NAME_LINES = 3   # after a Lampiran's heading: "PERATURAN PRESIDEN REPUBLIK INDONESIA" / "NOMOR 60 TAHUN 2022"


def own_lampiran(ctx: Context, line: Line, view: View) -> bool:
    """A numbered heading over the law's own number and year opens the law's next Lampiran, in
    whatever form its number is printed (S51; 2026-12-25: Perpres 60/2022's "LAMPIRAN IIA" and
    "LAMPIRAN IIB" were text of Lampiran I). A treaty's own annexes name no Indonesian law."""
    return bool(LAMPIRAN_NUMBER_RE.match(line.text)) and any(
        OWN_NUMBER_RE.match(ln.text) and " ".join(ln.text.split()) in " ".join(ctx.doc.blocks[0].text.split())
        for ln in view.ahead(OWN_NAME_LINES))


COVER_LINES = 6     # the most title lines a Lampiran's cover page prints under its heading (S45)


def lampiran_again(ctx: Context, line: Line, view: View) -> bool:
    """The heading of the Lampiran just opened, printed again after a cover page of a few title
    lines: the same Lampiran, the heading kept as a line of its text (S45; 2026-12-19: UU 1/2021
    printed "LAMPIRAN I" and "SEBAGAIMANA DIRUJUK DALAM PASAL 2.4" on each annex's cover, then
    "LAMPIRAN I" and "MENGACU PADA PASAL 2.4" over the annex, and read each annex twice)."""
    since = list(takewhile(lambda b: b.kind == "lampiran_text", reversed(ctx.doc.blocks)))
    opened = ctx.doc.blocks[-len(since) - 1] if len(since) < len(ctx.doc.blocks) else None
    return (opened is not None and opened.kind == "lampiran" and len(since) <= COVER_LINES
            and opened.label.upper().split() == line.text.upper().split())


EXAMPLE_LINES = 3   # the most lines the sentence showing an example runs to (S46)


def running_lampiran(ctx: Context, line: Line, view: View) -> bool:
    """The open Lampiran's heading again is one each page prints, a line of its text: with a number,
    or over a line the Lampiran already holds (S52; 2026-12-25: Perpres 129/2018 printed "LAMPIRAN
    II" / "RINCIAN PENERIMAAN NEGARA BUKAN PAJAK" on every page and got a Lampiran II for each;
    Perpres 54/2020 a bare "LAMPIRAN")."""
    return bool(LOOSE_LAMPIRAN_RE.match(line.text)) and heading_repeats(ctx, line, view)


def heading_repeats(ctx: Context, line: Line, view: View) -> bool:
    """Walks back over the open Lampiran, so only for a heading line: one has 100,000 lines."""
    since = list(takewhile(lambda b: b.kind != "lampiran", reversed(ctx.doc.blocks)))
    label = ctx.doc.blocks[-len(since) - 1].label
    return line.text.upper().split() == label.upper().split() and (
        bool(LAMPIRAN_NUMBER_RE.match(label)) or any(ln.text == b.text for ln in view.ahead(1) for b in since))


def quoted_lampiran(ctx: Context, line: Line, view: View) -> bool:
    """A Lampiran heading right after the sentence showing an example is the example, a line of
    the Lampiran's text (S46; 2026-12-19: UU 12/2011's Lampiran II on drafting quotes "Contoh:
    LAMPIRAN I" / "LAMPIRAN II" and "Contoh:" / "LAMPIRAN I"; UU 13/2022's "Contoh 2 rumusan …
    dalam Lampiran suatu" / "Peraturan Perundang-undangan:" / "LAMPIRAN I"). A sentence over
    more than one line ends with a colon."""
    recent = list(takewhile(lambda b: b.kind == "lampiran_text", reversed(ctx.doc.blocks)))[:EXAMPLE_LINES]
    opening = next((k for k, b in enumerate(recent) if EXAMPLE_RE.match(b.text)), None)
    return opening is not None and (opening == 0 or recent[0].text.rstrip().endswith(":"))


def _number_after(ctx: Context) -> str:
    """The Arabic number after the open Lampiran's; none after a letter, a Roman one or "1A"."""
    last = next(b.label for b in reversed(ctx.doc.blocks) if b.kind == "lampiran")
    number = (LAMPIRAN_NUMBER_RE.match(last) or ("", ""))[1]
    return str(int(number) + 1) if number.isdigit() else ""


def take_lampiran_text(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("lampiran_text", text=line.text))
    return 1


def take_table(ctx: Context, line: Line, view: View) -> int:
    """A Lampiran table (S44): the table lines that follow with as many columns are the same
    table on the next pages, joined into one."""
    width = len(table_of(line.text)["rows"][0])
    same = takewhile(lambda ln: Kind.TABLE in ln and len(table_of(ln.text)["rows"][0]) == width,
                     (line, *view.ahead(len(view.lines))))
    tables = [table_of(ln.text) for ln in same]
    table, repeated = join_tables(tables)
    ctx.doc.left_out += repeated            # its heading on each later page, for the word coverage check
    emit(ctx, Block("lampiran_table", text=json.dumps(table, ensure_ascii=False)))
    return len(tables)


def file_starts(ctx: Context, line: Line, view: View) -> bool:
    return view.at in view.starts


def file_opens_no_part(ctx: Context, line: Line, view: View) -> bool:
    """A joined file starts here with no Penjelasan or Lampiran heading in its first
    FILE_HEAD_LINES lines: it is a Lampiran printed without one, such as the treaty a law
    ratifies (S34, UU 13/2014)."""
    head = (line, *view.ahead(FILE_HEAD_LINES - 1))
    return file_starts(ctx, line, view) and not any(
        Kind.PENJELASAN in ln or Kind.LAMPIRAN in ln or LAMPIRAN_NUMBER_RE.match(ln.text) for ln in head)


def take_unheaded_lampiran(ctx: Context, line: Line, view: View) -> int:
    """No heading is printed, so the Lampiran is named for its part; the file's first line is
    read again as its text."""
    emit(ctx, Block("lampiran", label="LAMPIRAN"))
    return 0


def take_salinan(ctx: Context, line: Line, view: View) -> int:
    """The copy's certification by the State Secretariat, often under a round stamp: not part of
    the law (and OCR turns the stamp into noise)."""
    ctx.doc.warnings.append("salinan: copy certified ('Salinan sesuai dengan aslinya'); left out")
    return take_salinan_quietly(ctx, line, view)


def take_salinan_quietly(ctx: Context, line: Line, view: View) -> int:
    ctx.salinan_lines = 0
    ctx.doc.left_out.append(line.text)
    return 1


def salinan_runs_out(ctx: Context, line: Line, view: View) -> bool:
    """The certification is a few lines, so a long skip is a misreading: stop and keep the text
    (UU 2/2025 lost its Penjelasan to this before)."""
    return ctx.salinan_lines >= SALINAN_MAX


def take_salinan_runaway(ctx: Context, line: Line, view: View) -> int:
    ctx.doc.warnings.append(f"salinan: no end found after {SALINAN_MAX} lines; text kept")
    return 0


def salinan_ends(ctx: Context, line: Line, view: View) -> bool:
    return Kind.PENJELASAN in line or Kind.LAMPIRAN in line


def take_salinan_line(ctx: Context, line: Line, view: View) -> int:
    ctx.salinan_lines += 1
    ctx.doc.left_out.append(line.text)
    return 1


def rule(line: Line) -> bool:
    """The rule printed above "CATATAN": a note head of dashes."""
    return line.get(Kind.NOTE) == ("head",) and line.text.startswith("-")


def is_rule(ctx: Context, line: Line, view: View) -> bool:
    return rule(line)


def under_rule(view: View) -> bool:
    return view.at > 0 and rule(view.lines[view.at - 1])


def note_starts(ctx: Context, line: Line, view: View) -> bool:
    """A note opens on an opening line, or on a head next to another note line: the rule above
    a note line, "CATATAN" under the rule or above a note line, a Lampiran heading or nothing
    (S41). "CATATAN:" above a numbered list is the Penjelasan's own text (UU 27/1954)."""
    role, after = line.get(Kind.NOTE)[0], view.ahead(1)
    return role == "opens" or role == "head" and (
        not after or under_rule(view) or Kind.NOTE in after[0] or Kind.LAMPIRAN in after[0])


def rule_starts(ctx: Context, line: Line, view: View) -> bool:
    return rule(line) and note_starts(ctx, line, view)


def take_note(ctx: Context, line: Line, view: View) -> int:
    emit(ctx, Block("catatan", text=line.text))
    return 1


def continue_note(ctx: Context, line: Line, view: View) -> int:
    ctx.cur.text = join(ctx.cur.text, line.text)
    return 1


def note_ends(ctx: Context, line: Line, view: View) -> bool:
    return Kind.PENJELASAN in line or Kind.LAMPIRAN in line


# --------------------------------------------------------------------------- the cells

BAB_BEFORE_PASAL = Cell("bab_before_pasal", ("S5", "S6"), Kind.BAB, bab_follows, take_bab, State.PREAMBLE)
BAGIAN = Cell("bagian", ("S7",), Kind.BAGIAN, in_bab, take_bagian)
PARAGRAF = Cell("paragraf", ("S7",), Kind.PARAGRAF, in_bab, take_paragraf)
PASAL_I = Cell("pasal_i", ("S26",), Kind.PASAL, pasal_i_before_bab, take_pasal, State.AMENDING)
PASAL_FIRST = (
    Cell("pasal_1_read_as_i", ("S30", "S26"), Kind.PASAL, pasal_1_read_as_i_before_bab, take_pasal_1_as_i,
         State.AMENDING),
    PASAL_I,
    Cell("pasal_i_misprinted", ("S3",), Kind.PASAL, pasal_i_misprinted, take_pasal, State.AMENDING),
    Cell("pasal_first", ("S1", "S2"), Kind.PASAL, pasal_follows, take_pasal, past_front),
)
NAMED_PASAL = Cell("named_pasal", ("S49",), Kind.NAMED_PASAL, closes_the_pasal, take_named_pasal)
OPENING = Cell("opening", ("S13",), Kind.OPENING, always, take_opening, State.PREAMBLE)
PREAMBLE_LABEL = Cell("preamble_label", ("S14", "S15"), Kind.PREAMBLE, always, take_preamble_label,
                      State.PREAMBLE)
AYAT = Cell("ayat", ("S8",), Kind.AYAT, ayat_follows, take_ayat)
SUB_ITEM = Cell("sub_item", ("S48",), Kind.AYAT, sub_item_fits, take_sub_item)
INSERTED = (
    Cell("inserted_ayat", ("S55",), Kind.INSERTED_AYAT, inserted_ayat_follows, take_inserted_ayat),
    Cell("inserted_item", ("S56",), Kind.INSERTED_ITEM, inserted_item_follows, take_inserted_item),
)
LIST_ITEM = Cell("list_item", ("S9", "S10", "G3"), Kind.LIST_ITEM, item_fits, take_item)
TEXT = Cell("text", ("S11",), None, always, take_text)
P_PASAL_I = Cell("p_pasal_i", ("S21",), Kind.PASAL, pasal_i_of_penjelasan, take_p_pasal_i,
                 State.PENJELASAN_PASAL_I)
P_PASAL = Cell("p_pasal", ("S19", "S20"), Kind.PASAL, p_pasal_follows, take_p_pasal, p_part)
FATSAL = Cell("fatsal", ("S40",), Kind.FATSAL, fatsal_follows, take_fatsal, State.PENJELASAN_PASAL)
P_RUN_IN = (
    Cell("run_in_pasal", ("S60",), Kind.PASAL_RUN_IN, run_in_pasal_follows, take_run_in_pasal, State.PENJELASAN_PASAL),
    Cell("run_in_pasal_again", ("S60",), Kind.PASAL_RUN_IN, run_in_pasal_again, take_run_in),
)
P_LABEL = Cell("p_label", ("S33",), Kind.PENJELASAN_LABEL, always, take_p_label)
P_AYAT = Cell("p_ayat", ("S35",), Kind.AYAT, p_ayat_follows, take_p_ayat)
P_ITEM = Cell("p_item", ("S36",), Kind.LIST_ITEM, p_item_follows, take_item)
PARAGRAPH = Cell("paragraph", ("S22",), None, paragraph_starts, take_paragraph)
# the State Secretary's attestation ends an old law's Penjelasan: closing lines, kept as printed
ATTESTATION_OPENS = Cell("attestation_opens", ("S38",), Kind.ATTESTATION, always, take_closing_line,
                         State.CLOSING)
# after the first pasal, before a state's own cells: what ends or interrupts a part
CLOSING_OPENS = Cell("closing_opens", ("S16",), Kind.CLOSING, always, take_closing_line, State.CLOSING)
SIGNED_AT = Cell("place_and_date", ("S59",), Kind.PLACE_AND_DATE, signs_the_law, take_closing_line, State.CLOSING)
LAMPIRAN_OPENS = Cell("lampiran_opens", ("S23",), Kind.LAMPIRAN, always, take_lampiran, State.LAMPIRAN)
SALINAN_OPENS = Cell("salinan_opens", ("S24",), Kind.SALINAN, always, take_salinan, State.SALINAN)
# the rule above "CATATAN" is left out; the note opens on the line under it
NOTE_OPENS = (
    Cell("note_rule", ("S41",), Kind.NOTE, rule_starts, skip, State.CATATAN),
    Cell("note_opens", ("S41",), Kind.NOTE, note_starts, take_note, State.CATATAN),
)
OPENERS = (
    Cell("penjelasan_opens", ("S18",), Kind.PENJELASAN, penjelasan_to_come, take_penjelasan_heading,
         State.PENJELASAN_UMUM),
    CLOSING_OPENS, LAMPIRAN_OPENS, SALINAN_OPENS, *NOTE_OPENS,
)
# a joined file, once the law's own text has ended (its closing read, its Penjelasan open); in
# the body or a Lampiran a file goes on with it (a body or a Lampiran in parts)
FILE_OPENS_LAMPIRAN = Cell("file_opens_lampiran", ("S34",), None, file_opens_no_part, take_unheaded_lampiran,
                           State.LAMPIRAN)


TABLE: dict[State, tuple[Cell, ...]] = {
    State.FRONT: (
        Cell("uud_pembukaan_opens", ("S54",), None, uud_pembukaan_opens, take_alinea, State.PREAMBLE),
        BAB_BEFORE_PASAL, *PASAL_FIRST, OPENING, PREAMBLE_LABEL,
        Cell("crest_caption", ("S13",), Kind.CREST_CAPTION, no_block_yet, skip),
        Cell("title", ("S13",), None, no_block_yet, take_title_line),
        Cell("title_continues", ("S13", "S11"), None, always, take_text),
    ),
    State.PREAMBLE: (
        Cell("uud_changes_open", ("S53",), Kind.PASAL, uud_changes_open, take_uud_pasal, State.UUD_CHANGES),
        BAB_BEFORE_PASAL, BAGIAN, PARAGRAF,
        Cell("pasal_1_read_as_i_in_bab", ("S30",), Kind.PASAL, pasal_1_read_as_i_in_bab, take_pasal_1_as_i, State.BODY),
        *PASAL_FIRST,
        Cell("pasal_2_first", ("S58",), Kind.PASAL, pasal_2_opens_the_body, take_pasal_after_a_lost_one, State.BODY),
        Cell("only_pasal", ("S49",), Kind.NAMED_PASAL, names_the_only_pasal, take_named_pasal, State.BODY),
        Cell("diktum_first", ("S50",), Kind.DIKTUM, diktum_opens, take_diktum, State.DIKTUM),
        OPENING, PREAMBLE_LABEL,
        Cell("label_alone", ("S14",), None, label_alone, take_after_label),
        Cell("preamble_item", ("S14",), Kind.LIST_ITEM, in_preamble_list, take_flat_item),
        Cell("uud_alinea", ("S54",), None, uud_alinea_starts, take_alinea),
        Cell("preamble_text", ("S11",), None, always, take_text),
    ),
    State.BODY: (
        *OPENERS, SIGNED_AT,
        Cell("uud_aturan_open", ("S53",), None, uud_aturan_open, take_uud_aturan, State.UUD_CHANGES),
        Cell("bab", ("S5", "S6"), Kind.BAB, bab_follows, take_bab), BAGIAN, PARAGRAF, PASAL_I,
        Cell("pasal", ("S1", "S2", "S3", "S4", "G7"), Kind.PASAL, pasal_follows_or_misprinted, take_pasal),
        Cell("pasal_after_a_lost_one", ("S57",), Kind.PASAL, pasal_after_a_lost_one, take_pasal_after_a_lost_one),
        NAMED_PASAL, SUB_ITEM, AYAT, *INSERTED, LIST_ITEM, TEXT,
    ),
    State.DIKTUM: (
        *OPENERS,
        Cell("diktum", ("S50",), Kind.DIKTUM, diktum_follows, take_diktum),
        Cell("diktum_text", ("S50",), Kind.DIKTUM, diktum_text_here, take_diktum_text),
        Cell("diktum_alone", ("S50",), Kind.DIKTUM, diktum_taken, skip),
        AYAT, *INSERTED, LIST_ITEM, TEXT,
    ),
    State.UUD_CHANGES: (
        CLOSING_OPENS,
        Cell("uud_bab", ("S53",), None, is_uud_bab, take_uud_bab),
        Cell("uud_aturan", ("S53",), None, is_uud_aturan, take_uud_aturan),
        Cell("uud_roman_pasal", ("S53",), Kind.PASAL, is_roman_pasal, take_quoted_pasal),
        Cell("uud_pasal", ("S53",), Kind.PASAL, uud_pasal_follows, take_uud_pasal),
        Cell("uud_ayat", ("S53",), Kind.AYAT, uud_ayat_follows, take_ayat),
        Cell("uud_ending", ("S53",), None, uud_ending_starts, take_uud_ending),
        *INSERTED, LIST_ITEM, TEXT,
    ),
    State.AMENDING: (
        *OPENERS, SIGNED_AT,
        Cell("own_pasal_2", ("S28", "S29"), Kind.PASAL, own_pasal_2, read_again, State.BODY),
        Cell("amendment_point", ("S42",), Kind.LIST_ITEM, next_amendment_point, take_amendment_point),
        Cell("quoted_pasal_1", ("S27", "S29"), Kind.PASAL, is_pasal_1, take_quoted_pasal_1, State.QUOTED),
        Cell("quoted_heading", ("S27", "S42"), None, quoted_heading, open_quote, State.QUOTED),
        Cell("pasal_of_amending_law", ("S1", "S26"), Kind.PASAL, pasal_follows, take_pasal),
        Cell("quote_opens", ("S42",), None, quote_due, open_quote, State.QUOTED),
        AYAT, *INSERTED, LIST_ITEM, TEXT,
    ),
    State.QUOTED: (
        Cell("quote_ends_at_part", ("S42",), None, opener_takes, close_quote, State.AMENDING),
        Cell("quote_ends_at_own_pasal_2", ("S29", "S42"), Kind.PASAL, own_pasal_2, close_quote, State.AMENDING),
        Cell("quote_ends_at_own_pasal", ("S42",), Kind.PASAL, own_roman_pasal, close_quote, State.AMENDING),
        Cell("quote_ends_at_point", ("S42",), Kind.LIST_ITEM, next_amendment_point, close_quote, State.AMENDING),
        Cell("quoted_bab", ("S42",), Kind.BAB, heading_stands, take_quoted_heading),
        Cell("quoted_bagian", ("S42",), Kind.BAGIAN, heading_stands, take_quoted_heading),
        Cell("quoted_paragraf", ("S42",), Kind.PARAGRAF, heading_stands, take_quoted_heading),
        Cell("quoted_pasal", ("S42",), Kind.PASAL, heading_stands, take_quoted_pasal),
        Cell("quoted_ayat", ("S42",), Kind.AYAT, heading_stands, take_ayat),
        *INSERTED, LIST_ITEM, TEXT,
    ),
    State.CLOSING: (
        FILE_OPENS_LAMPIRAN, *OPENERS,
        Cell("lampiran_after_closing", ("S43",), None, loose_lampiran, take_lampiran, State.LAMPIRAN),
        Cell("closing_gives_way", ("S17", "G4"), None, gives_way, read_in_part, settle),
        Cell("closing_sentence", ("S16",), None, sentence_goes_on, take_text),
        Cell("closing_line", ("S16",), None, always, take_closing_line),
    ),
    State.SALINAN: (
        Cell("salinan_ends_at_file", ("S34",), None, file_starts, read_again, settle),
        Cell("salinan_runs_out", ("S25",), None, salinan_runs_out, take_salinan_runaway, settle),
        Cell("salinan_ends", ("S25",), None, salinan_ends, read_again, settle),
        Cell("closing_in_salinan", ("S16",), Kind.CLOSING, always, take_closing_line),
        Cell("salinan_line", ("S24",), None, always, take_salinan_line),
    ),
    State.CATATAN: (
        Cell("note_ends_at_file", ("S41",), None, file_starts, read_again, settle),
        Cell("note_ends", ("S41",), None, note_ends, read_again, settle),
        Cell("rule_in_note", ("S41",), Kind.NOTE, is_rule, skip),
        Cell("note_in_note", ("S41",), Kind.NOTE, always, take_note),
        Cell("note_line", ("S41",), None, always, continue_note),
    ),
    State.PENJELASAN_UMUM: (
        FILE_OPENS_LAMPIRAN, CLOSING_OPENS, ATTESTATION_OPENS, LAMPIRAN_OPENS, SALINAN_OPENS, *NOTE_OPENS,
        Cell("part_numeral", ("S32",), Kind.PENJELASAN_PART, numeral_alone, skip),
        Cell("part", ("S32",), Kind.PENJELASAN_PART, always, take_part),
        P_PASAL_I, P_PASAL, FATSAL, *P_RUN_IN,
        Cell("implicit_pasal_i", ("S37",), Kind.PENJELASAN_LABEL, implicit_pasal_i, take_implicit_pasal_i,
             State.PENJELASAN_PASAL_I),
        P_ITEM, PARAGRAPH,
        Cell("text_after_heading", ("S22", "S39"), None, after_heading, take_paragraph), TEXT,
    ),
    State.PENJELASAN_PASAL: (
        FILE_OPENS_LAMPIRAN, CLOSING_OPENS, ATTESTATION_OPENS, LAMPIRAN_OPENS, SALINAN_OPENS, *NOTE_OPENS,
        P_PASAL_I, P_PASAL, FATSAL, *P_RUN_IN, P_LABEL, P_AYAT, P_ITEM, PARAGRAPH, TEXT,
    ),
    State.PENJELASAN_PASAL_I: (
        FILE_OPENS_LAMPIRAN, CLOSING_OPENS, ATTESTATION_OPENS, LAMPIRAN_OPENS, SALINAN_OPENS, *NOTE_OPENS,
        P_PASAL_I, P_LABEL, P_AYAT, P_ITEM, PARAGRAPH, TEXT,
    ),
    # a Lampiran (maps, tables, schedules, a drafting guide) keeps its lines as printed
    State.LAMPIRAN: (
        Cell("lampiran_table", ("S44",), Kind.TABLE, always, take_table),
        Cell("penjelasan_in_lampiran", ("S23",), Kind.PENJELASAN, penjelasan_of_the_law,
             take_penjelasan_heading, State.PENJELASAN_UMUM),
        Cell("closing_in_lampiran", ("S47",), Kind.CLOSING, own_closing_line, take_closing_line),
        Cell("quoted_lampiran", ("S46",), Kind.LAMPIRAN, quoted_lampiran, take_lampiran_text),
        Cell("lampiran_again", ("S45",), Kind.LAMPIRAN, lampiran_again, take_lampiran_text),
        Cell("running_lampiran", ("S52",), None, running_lampiran, take_lampiran_text),
        Cell("lampiran_in_lampiran", ("S23",), Kind.LAMPIRAN, always, take_lampiran),
        Cell("own_lampiran", ("S51",), None, own_lampiran, take_lampiran),
        Cell("next_lampiran", ("S43",), None, next_lampiran, take_lampiran),
        Cell("salinan_in_lampiran", ("S24",), Kind.SALINAN, always, take_salinan_quietly, State.SALINAN),
        Cell("lampiran_text", ("S23",), None, always, take_lampiran_text),
    ),
}


def parse_lines(lines: list[str], observe: Observer = ignore) -> Document:
    """The cleaned lines of one file; ``parse_files`` reads several."""
    return parse_files([lines], observe)


def parse_files(files: Sequence[list[str]], observe: Observer = ignore) -> Document:
    """The cleaned lines of each file of a law, read in order as one text (decision 0023). A
    file boundary is a hard break: headings are normalised within their file, and the table
    sees where each file starts (``View.starts``, S34). ``observe`` hears every cell reading of
    every line (``Trace``); it cannot change the result."""
    per_file = [[classify(text) for text in normalise(lines)] for lines in files]
    classified = [line for lines in per_file for line in lines]
    starts = frozenset(accumulate(len(lines) for lines in per_file[:-1]))
    ctx, i = Context(), 0
    while i < len(classified):
        i += step(ctx, View(classified, i, starts), observe)
    for b in ctx.doc.blocks:
        b.text = tidy(b.text)
        b.label = tidy(b.label)
    return ctx.doc


def parse_pdf(pdf: Path | StoredPdf, extra: Sequence[Path | StoredPdf] = (), stats: dict | None = None) -> Document:
    """``extra``: further PDFs of the same law read after it, such as a Penjelasan that BPK
    publishes as a separate file (UU 19/2003) or a treaty the law ratifies (UU 13/2014). A
    ``StoredPdf`` is read from the text store alone (decision 0033).
    ``stats``: filled by the page reading (OCR pages, the header/footer lines cut by position,
    ...), with the cleaned ``lines`` the parser read, for a caller that wants to see them, and
    with ``own_suspects``, the words the OCR spell fix left unknown in ``pdf`` itself."""
    from .extract import clean_lines, page_lines

    stats = stats if stats is not None else {}
    files = []
    for path in (pdf, *extra):     # pages read once into the text store are not read again (0033)
        pages = stored_lines(path, stats)
        files.append(clean_lines(page_lines(path, stats) if pages is None else pages, stats))
        stats.setdefault("own_suspects", sum(len(f.suspects) for f in stats.get("ocr_fixes") or []))   # of ``pdf``
    stats["lines"] = [line for lines in files for line in lines]
    doc = parse_files(files)
    if stats.get("ocr_pages"):
        doc.warnings.append(f"ocr: {stats['ocr_pages']} scanned page(s) read with {stats.get('ocr_engine', 'tesseract')}")
    if stats.get("edge_lines"):
        doc.warnings.append(f"edges: {len(stats['edge_lines'])} page header/footer line(s) of scanned pages removed by position")
    if parts := stats.get("ocr_fixes"):
        doc.ocr_fixes = fixes = Fixes(
            [c for f in parts for c in f.changed], [s for f in parts for s in f.suspects],
            "none" if any(f.checker == "none" for f in parts) else "hunspell")
        shown = ", ".join(f"{a}→{b}" for a, b in fixes.changed[:10])
        doc.warnings.append(f"ocr fixes: {len(fixes.changed)} misread word(s) corrected"
                            f"{f' ({shown})' if shown else ''}, {len(fixes.suspects)} unknown word(s) left as read"
                            + ("; Hunspell missing, nothing corrected" if fixes.checker == "none" else ""))
    if stats.get("ocr_fallback"):
        doc.warnings.append(f"ocr fallback, first engine failed: {stats['ocr_fallback']}")
    if stats.get("ocr_missing"):
        doc.warnings.append(f"ocr unavailable, used the PDF's own text layer: {stats['ocr_missing']}")
    return doc
