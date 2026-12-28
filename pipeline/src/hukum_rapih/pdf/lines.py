"""What a single cleaned line is, read from its text alone: rules L1-L27 of
``docs/parser-rules.md`` ("Line classification").

Two registries, each entry carrying its inventory ids, the law that caused it and its test:

- ``JOIN_PASAL`` and ``REPAIRS``: heading lines read the same whatever their printing
  (``normalise``);
- ``RULES``: one context-free predicate per line class (``classify``).

A line can be of several classes (``PENJELASAN UMUM`` is a Penjelasan heading and opens Umum;
``Pasal 5`` is a heading or a reference); which one counts is the structure layer's choice,
from what came before. This layer has no state.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from difflib import SequenceMatcher
from enum import StrEnum
from itertools import pairwise

from .tables import MARK
from .vocabulary import (
    CLOSING_LINES,
    NOTE_FOLLOWS,
    NOTE_HEADS,
    NOTE_OPENS,
    OPENING_LINES,
    PEMBUKAAN_HEADS,
    alternatives,
)

Fields = tuple[str, ...]


class Kind(StrEnum):
    BAB = "bab"
    BAGIAN = "bagian"
    PARAGRAF = "paragraf"
    PASAL = "pasal"
    AYAT = "ayat"
    LIST_ITEM = "list_item"
    INSERTED_AYAT = "inserted_ayat"
    INSERTED_ITEM = "inserted_item"
    PREAMBLE = "preamble"
    OPENING = "opening"
    CREST_CAPTION = "crest_caption"
    PENJELASAN = "penjelasan"
    PENJELASAN_UMUM = "penjelasan_umum"
    PENJELASAN_PART = "penjelasan_part"
    PENJELASAN_LABEL = "penjelasan_label"
    CLOSING = "closing"
    PLACE_AND_DATE = "place_and_date"
    LAMPIRAN = "lampiran"
    SALINAN = "salinan"
    ATTESTATION = "attestation"
    FATSAL = "fatsal"
    PASAL_RUN_IN = "pasal_run_in"
    NAMED_PASAL = "named_pasal"
    DIKTUM = "diktum"
    NOTE = "note"
    TABLE = "table"


@dataclass(frozen=True)
class Line:
    """A cleaned line and the classes it matches, each with the fields it captured."""

    text: str
    kinds: Mapping[Kind, Fields]

    def get(self, kind: Kind) -> Fields | None:
        return self.kinds.get(kind)

    def __contains__(self, kind: Kind) -> bool:
        return kind in self.kinds


@dataclass(frozen=True)
class Rule:
    kind: Kind
    ids: tuple[str, ...]
    cause: str
    test: str
    match: Callable[[str], Fields | None]


@dataclass(frozen=True)
class Repair:
    ids: tuple[str, ...]
    cause: str
    test: str
    fix: Callable[[str], str]


def _regex(pattern: str, fields: Callable[[re.Match], Fields] = lambda m: m.groups(), flags: int = 0):
    rx = re.compile(pattern, flags)

    def match(text: str) -> Fields | None:
        return fields(m) if (m := rx.match(text)) else None

    return match


def _first(*matchers: Callable[[str], Fields | None]) -> Callable[[str], Fields | None]:
    def match(text: str) -> Fields | None:
        return next((f for m in matchers if (f := m(text)) is not None), None)

    return match


# --------------------------------------------------------------------------- repairs (L1-L5, L31)

PASAL_NUMBER_ALONE_RE = re.compile(r"^\d+[A-Z]?\.?$")
# "Pasal. 1": a speck after the word
OCR_DIGITS_RE = re.compile(r"^(PASAL|Pasal)\.?(\s*)([0-9SOolI|]*[0-9][0-9SOolI|]*)([A-Z]?\.?)$")
# "Pasal l" or "Pasal !" alone is a misread 1 before "Pasal 2", a misread I before "Pasal Il" (UU 2/1968)
LONE_L_RE = re.compile(r"^(?:PASAL|Pasal)\s+[l!]\.?$")
NEXT_PASAL_2_RE = re.compile(r"^(?:PASAL|Pasal)\.?\s*2\.?$")
HEADING_RE = re.compile(r"^(?:PASAL|Pasal)\.?\s*\S+$")
LONE_L_WITHIN = 400  # lines a "Pasal l" looks ahead for the next heading
# not "Pasal 5," or "Pasal 5;" without a space: a reference broken onto its own line
SPECKS_RE = re.compile(r"^[^\w\s(]{0,2}\s*((?:PASAL|Pasal)\s*[0-9IVXLC]+[A-Z]?)(?:\s*[\'‘’`´.|:]{1,2}|\s+[^\w\s]{1,2})?$")
HEAD_DOT_RE = re.compile(r"^((?:BAB|Bab|BAGIAN|Bagian|PARAGRAF|Paragraf|Pasal|PASAL)\s+\S+?)\s*\.$")
# the misreadings the text store holds on a line of their own with a number (82 lines, 2026-12-24);
# "Fasal" stands only in scans of 2019 to 2021 there, so it is no old spelling
MISREAD_PASAL_RE = re.compile(r"^(?:Pasa[i1!|t]|Fasal|Psal|Pasl|Pnsal|Pasel)\s+(\d+[A-Z]?\.?|[IVX]+)$")
# a font whose M is followed by a gap: "M enimbang", "M EM UTUSKAN"
SPLIT_M_RE = re.compile(r"^(?:M enimbang|M engingat|M enetapkan|M emutuskan|M emperhatikan|M endengar|M ?EM ?UTUSKAN)\b")
CLEAN_PASAL_RE = re.compile(r"^Pasal (\d+)$")
BARE_PASAL_RE = re.compile(r"^(?:Pasal|PASAL)(?:\W{0,2}| ⟦\?⟧)$")
ROMAN_PASAL_RE = re.compile(r"^Pasal [IVXLC]+$")
GLUED_PASAL_RE = re.compile(r"^(?:PASAL|Pasal)\s*(\d+[A-Z]?|[IVXLC]+)$")


def _ocr_digits(line: str) -> str:
    m = OCR_DIGITS_RE.match(line)
    return m[1] + m[2] + m[3].translate(str.maketrans("SOolI|", "500111")) + m[4] if m else line


def _specks(line: str) -> str:
    return m[1] if (m := SPECKS_RE.match(line)) else line


def _head_dot(line: str) -> str:
    return m[1] if (m := HEAD_DOT_RE.match(line)) else line


def _misread_pasal(line: str) -> str:
    return f"Pasal {m[1]}" if (m := MISREAD_PASAL_RE.match(line)) else line


def _split_m(line: str) -> str:
    return SPLIT_M_RE.sub(lambda m: m[0].replace(" ", ""), line)


def _glued_pasal(line: str) -> str:
    return f"Pasal {m[1]}" if (m := GLUED_PASAL_RE.match(line)) else line


# applied in this order to every line not joined by L1
REPAIRS = (
    Repair(("L31",), "2026-12-24: PP 22/2021, OCR: 'Pasai 385'",
           "test_headings::test_a_misread_pasal_heading_does_not_swallow_the_pasal_after_it", _misread_pasal),
    Repair(("L2",), "UU 12/2022 (v12): OCR's letters for digits, 'Pasal S1', 'Pasal 1lA'; "
                    "2026-12-24: 'Pasal. 1' (PP 46/1974)",
           "test_headings::test_ocr_letters_for_digits_and_spaced_marks_in_headings", _ocr_digits),
    Repair(("L3",), "UU 135/2024, 29/2024, 11/2022 (v10-12): OCR specks, \"' Pasal 8\", 'Pasal 4 :'",
           "test_headings::test_ocr_speck_before_a_pasal_heading", _specks),
    Repair(("L4",), "UU 25/1956, 6/1964 (v5): a heading's full stop, 'Pasal 1.', 'BAB I.'",
           "test_headings::test_headings_with_a_full_stop_and_old_numbering", _head_dot),
    Repair(("L5",), "UU 18/2025 (v7), OCR: 'PasalI', 'PASAL 3', 'Pasal12'",
           "test_headings::test_ocr_glued_or_capital_pasal_heading_is_read_as_pasal_n", _glued_pasal),
    Repair(("L37",), "2026-12-28: Perda Kab. Tegal 16/2006 'M enimbang'",
           "test_headings::test_a_gap_after_the_m_does_not_hide_a_pembukaan_head", _split_m),
)


# "Pasal" alone on a line, then its number: one heading
JOIN_PASAL = Repair(("L1",), "scans, UU 18/2025 (v5)", "test_headings::test_pasal_number_on_its_own_line",
                    lambda number: f"Pasal {number.rstrip('.')}")


def _lone_l(lines: list[str], at: int) -> str:
    """"Pasal l" is Pasal 1 when the next heading is Pasal 2 (L2; 2026-12-24: PP 46/2005), and so is
    "Pasal !" (2026-12-27: UU 5/1999)."""
    nxt = next((ln for ln in lines[at + 1:at + LONE_L_WITHIN] if HEADING_RE.match(ln)), "")
    return "Pasal 1" if NEXT_PASAL_2_RE.match(nxt) else lines[at]


# a number's digits as OCR misreads them: "Pasa19" is 9, "PasalS" is 5 or 8, "Pasal li" is 11
MISREAD_DIGITS = {"0": "0OoQ", "1": "1lIi|!", "2": "2Zz", "5": "5S", "6": "6G", "8": "8SB", "9": "9g"}
LOST_HEADINGS = 3        # misread headings in a row that the clean ones around them still confirm
LIKE_PASAL = 0.75        # least likeness of a misread word to "pasal": "Pasaal" and "asal" pass, "dalam" does not


# a misread heading that only the headings around it give away
RESTORE_PASAL = Repair(("L35",), "2026-12-28: UU 8/2016 'Pasal 12 8', Perda Kab. Kutai Kertanegara 4/2019 'Pasa 42'",
                       "test_headings::test_a_misread_heading_is_restored_between_the_headings_around_it",
                       lambda number: f"Pasal {number}")


def _reads_as_pasal(line: str, number: int) -> bool:
    """``line`` is a misread "Pasal ``number``": a speck, a margin number or a letter may stand before
    it and a small letter, a border read as "I" or "1", or a few marks after it. Not a heading that reads as it stands ("Pasal 4",
    an amending law's "Pasal I"), an inserted one ("Pasal 16 B") nor a reference ("dalam Pasal 53",
    "Pasal 53, …")."""
    if CLEAN_PASAL_RE.match(line) or ROMAN_PASAL_RE.match(line):
        return False
    digits = r"\s?".join(f"[{re.escape(MISREAD_DIGITS.get(d, d))}]" for d in str(number))
    word = r"([^\W\d_]\w{2,5}?)(?!(?<=asa)l)"       # the l of "Pasal" is not the 1 of "Pasal 14"
    m = re.match(rf"^(?:[^\w\s(]{{1,3}}\s*|\w{{1,3}}[.,]?\s+)?{word}\s*[.,:]?\s*{digits}"
                 r"(?:\s+(?:[c-z][.,]?|[I1])|(?:\s*[^\w\s(),;]){1,3})?$", line)
    return bool(m) and not m[1].startswith("p") and SequenceMatcher(None, m[1].lower(), "pasal").ratio() >= LIKE_PASAL


def _restore_misread(lines: list[str]) -> list[str]:
    """Headings too misread for ``REPAIRS``, restored where the clean headings before and after them
    leave out just their numbers (L35): "Pasal 41" … "Pasa 42" … "Pasal 43"."""
    out = list(lines)
    clean = [(at, int(m[1])) for at, line in enumerate(lines) if (m := CLEAN_PASAL_RE.match(line))]
    last_at, last = -1, 0
    for (at, number), (_, after) in pairwise([*clean, (len(lines), 0)]):
        wanted = last + 1
        for k in range(last_at + 1, at) if 0 < number - wanted <= LOST_HEADINGS else ():
            if read := next((n for n in range(wanted, number) if _reads_as_pasal(lines[k], n)), None):
                out[k], wanted = RESTORE_PASAL.fix(str(read)), read + 1
        bare = [k for k in range(last_at + 1, at) if BARE_PASAL_RE.match(lines[k])]
        if number - wanted == 1 and len(bare) == 1:      # its number not printed, or illegible
            out[bare[0]], wanted = RESTORE_PASAL.fix(str(wanted)), number
        # any other number is a reference on its own line, unless the headings go on from it
        if number in (1, wanted) or last < number == after - 1:
            last_at, last = at, number
    return out


def normalise(lines: list[str]) -> list[str]:
    """Read headings the same whatever their printing: ``JOIN_PASAL``, then ``REPAIRS`` on
    every line not joined, then ``RESTORE_PASAL``. Only heading
    lines change."""
    lines = [_lone_l(lines, k) if LONE_L_RE.match(ln) else ln for k, ln in enumerate(lines)]
    out: list[str] = []
    for line in lines:
        if out and out[-1] in ("Pasal", "PASAL") and PASAL_NUMBER_ALONE_RE.match(line):
            out[-1] = JOIN_PASAL.fix(line)
            continue
        for repair in REPAIRS:
            line = repair.fix(line)
        out.append(line)
    return _restore_misread(out)


# --------------------------------------------------------------------------- classes (L6-L27)

CREST_CAPTION = {"PRESIDEN", "REPUBLIK INDONESIA", "PRESIDEN REPUBLIK INDONESIA", "SALINAN"}
# a number in words: "Fatsal pertama", "Fatsal ke-tiga" (UU 1/1945's Penjelasan)
ORDINAL_WORDS = r"[Pp]ertama|[Kk]esatu|[Kk]e-?(?:dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)"
DIKTUM_WORDS = "Pertama|Kesatu|Ke(?:dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)"


RULES = (
    Rule(Kind.BAB, ("L6", "L7"), "all; 'Bab Pertama' in the 1950s (v5)",
         "test_headings::test_headings_with_a_full_stop_and_old_numbering, test_bab_numbered_in_words",
         _regex(r"^(?:BAB|Bab)\s+([IVXLC]+|Pertama|Kesatu|Ke(?:dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh))$")),
    Rule(Kind.BAGIAN, ("L8",), "all; Roman in the 1950s (v5)",
         "test_headings::test_bagian_and_paragraf_have_one_title_line_and_need_a_bab",
         _regex(r"^(?:Bagian|BAGIAN)\s+(Ke\w+|KE\w+|Pertama|PERTAMA|[IVXLC]+)$")),
    Rule(Kind.PARAGRAF, ("L9",), "all",
         "test_headings::test_bagian_and_paragraf_have_one_title_line_and_need_a_bab",
         _regex(r"^(?:Paragraf|PARAGRAF)\s+(\d+)$")),
    Rule(Kind.PASAL, ("L10",), "all", "test_structure::test_structure",
         _regex(r"^Pasal\s+(\d+[A-Z]?|[IVXLC]+)$")),
    Rule(Kind.AYAT, ("L11",), "all", "test_structure::test_cross_reference_is_not_a_heading",
         _regex(r"^\((\d+)\)\s*(.*)$")),
    Rule(Kind.LIST_ITEM, ("L12",), "all", "test_structure::test_hyphen_join_and_nesting",
         _first(_regex(r"^([a-z])\.\s*(.*)$", lambda m: ("letter", m[1], m[2])),
                _regex(r"^(\d{1,3})\.\s*(.*)$", lambda m: ("number", m[1], m[2])))),
    # put in by an amendment between two others, whose numbers stay: "(1a)", "13a.", "f1."
    Rule(Kind.INSERTED_AYAT, ("L32",), "2026-12-28: UU 19/2016, UU 2/2025", "test_inserted::test_an_inserted_ayat_is_one_of_its_own",
         _regex(r"^\((\d+)([a-z])\)\s*(.*)$")),
    Rule(Kind.INSERTED_ITEM, ("L33",), "2026-12-28: UU 3/2020 Pasal 1 angka 6a", "test_inserted::test_an_inserted_item_is_one_of_its_own",
         _first(_regex(r"^(\d{1,3})([a-z])\.\s*(.*)$"), _regex(r"^([a-z])(\d)\.\s*(.*)$"))),
    # the head's colon read as a full stop or a "1" ("Menimbang. a. bahwa", "Menimbang 1 a. bahwa",
    # "Menimbang: . a. bahwa") goes with the colon, so the first point opens the list
    Rule(Kind.PREAMBLE, ("L13",), "all; a misread colon 2026-12-20: UU 62/2024, UU 9/2023",
         "test_headings::test_preamble_lists_on_the_label_line_and_after_a_colon, "
         "test_a_misread_colon_after_the_head_does_not_hide_the_first_point",
         _regex(rf"^({alternatives(PEMBUKAAN_HEADS)})\s*:?(?:\s*(?:\.|1(?=\s))(?=\s*a\.\s))?\s*(.*)$")),
    Rule(Kind.OPENING, ("L14",), "all", "test_headings::test_enacting_formula_lines_are_preamble_not_title",
         _regex(rf"^(?:{alternatives(OPENING_LINES)})$")),
    Rule(Kind.CREST_CAPTION, ("L15",), "UU 6/1964 (v5)", "test_headings::test_crest_caption_is_not_the_title",
         lambda text: () if text.upper() in CREST_CAPTION else None),
    # "PENJELASAN ATAS UNDANG-UNDANG No. 6 TAHUN 1967": the citation in capitals may follow on
    # the same line, its "No." not in capitals; typed letter-spaced, "P E N J E L A S A N"
    Rule(Kind.PENJELASAN, ("L16",), "UU 1/1945, 3/1949, 4/1956, 6/1967 (v3, v7); UU 9/1990 (v22)",
         "test_penjelasan::test_penjelasan_heading_with_a_full_stop, test_penjelasan_with_lettered_sections, "
         "test_spaced_penjelasan_heading_after_a_copy_certification",
         _regex(r"^(?:RANCANGAN\s+|MEMORI\s+)?(?:PEND?JELASAN|P E N (?:D )?J E L A S A N)\.?(?:\s+ATAS)?"
                r"(?:\s+(?:[A-Z0-9 .,/()-]|No\.)+)?$")),
    Rule(Kind.PENJELASAN_UMUM, ("L17",), "UU 25/1956 (v5)", "test_penjelasan::test_penjelasan_umum_on_one_line",
         _regex(r"^(PEND?JELASAN)\s+UMUM\.?$")),
    # the part of a Penjelasan a line names: "" for a numeral on its own line before the name
    Rule(Kind.PENJELASAN_PART, ("L18", "L19"), "UU 6/1967, 2/2025 (v8); Penjelasan layout",
         "test_penjelasan::test_penjelasan_with_lettered_sections, "
         "test_penjelasan_sections_with_the_numeral_on_its_own_line",
         _first(_regex(r"^(?:I|II)\.$", lambda m: ("",)),
                _regex(r"^(?:[I1l]\.\s*|A\.\s*)?(?:PEND?JELASAN\s+)?UMUM(?:\.|\s*:)?$", lambda m: ("umum",)),
                _regex(r"^(?:II\.\s*|B\.\s*)?(?:PEND?JELASAN\s+)?PASAL DEMI PASAL(?:\.|\s*:)?$",
                       lambda m: ("pasal_demi_pasal",)))),
    # an inserted "Ayat (2a)"; "Huruf 1" printed for "Huruf l" (2026-11-28: Perppu 2/2022, UU 4/2026)
    Rule(Kind.PENJELASAN_LABEL, ("L20",), "all; Perppu 2/2022 (v21)",
         "test_penjelasan::test_penjelasan_labels_for_ayat_huruf_and_angka",
         _first(_regex(r"^Ayat\s+\((\d+[a-z]?)\)\s*(.*)$", lambda m: (f"Ayat ({m[1]})", m[2])),
                _regex(r"^Huruf\s+([a-z]\d?|1(?=\s|$))\s*(.*)$", lambda m: (f"Huruf {m[1]}", m[2])),
                _regex(r"^Angka\s+(\d+(?:[a-z](?![a-z]))?)\s*(.*)$", lambda m: (f"Angka {m[1]}", m[2])))),
    # old spelling (Ejaan Lama) and OCR: "Djakarta, tanggal 23 Nopember 1945", "Disjahkan di"
    Rule(Kind.CLOSING, ("L21", "L22"), "UU 4/2009, 25/1956, 1/1945 (v3, v5); old spelling, OCR",
         "test_closing::test_closing_kept_line_by_line, test_closing_variants_end_the_last_pasal",
         _regex(rf"^(?:{alternatives(CLOSING_LINES)})")),
    # the signing of a regional regulation until the 1990s: a place and a date alone on the line
    Rule(Kind.PLACE_AND_DATE, ("L36",), "2026-12-28: Perda Prov. Jawa Tengah 7/1990 'Semarang, 24 Maret 1990' (v49)",
         "test_closing::test_a_place_and_date_after_the_last_pasal_is_the_signing",
         _regex(r"^[A-Z][A-Za-z -]{2,30},\s*(?:tanggal\s+)?\d{1,2}\s+(?i:d?januari|[fp]ebruari|maret|april|mei|d?juni"
                r"|d?juli|agustus|september|oktober|[nv]o[pv]ember|desember)\s+\d{4}\W{0,2}$")),
    Rule(Kind.LAMPIRAN, ("L23",), "UU 14/2013 (v7)", "test_penjelasan::test_lampiran_after_the_penjelasan",
         _regex(r"^LAMPIRAN(?:\s+[IVXLC]+)?$")),
    Rule(Kind.SALINAN, ("L24",), "UU 14/2013, 2/2025 (v7)",
         "test_penjelasan::test_penjelasan_after_the_copy_certification_is_kept",
         _regex(r"^Salinan sesuai dengan aslinya", flags=re.IGNORECASE)),
    # the State Secretary's attestation under an old law's Penjelasan: "Mengetahui:" / "Sekretaris Negara,"
    # and the name (2026-11-28: UU 30/1964, Perppu 8/1963)
    Rule(Kind.ATTESTATION, ("L25",), "UU 30/1964, Perppu 8/1963 (v21)",
         "test_line_classes::test_a_line_is_of_its_class_with_its_fields",
         _regex(r"^Mengetahui\s*(?::|,?$)")),
    # an old Penjelasan's pasal, its explanation run in after the full stop: "Fatsal pertama. Komite
    # Nasional Daerah diadakan …"; "Fatsal 2 dimaksudkan …" is a reference (2026-11-28: UU 1/1945)
    Rule(Kind.FATSAL, ("L26",), "UU 1/1945 (v21)", "test_headings::test_fatsal_run_into_its_text_is_a_pasal",
         _regex(rf"^Fatsal\s+(\d+|{ORDINAL_WORDS})\.\s+(.+)$")),
    # a Penjelasan's pasal with its explanation on the same line: "Pasal 8 : Cukup jelas.", "Pasal 9 Cukup
    # Jelas.", "Pasal 12 ayat (2) : Cukup jelas.", "Pasal 30 : Ayat (1) : …"; "Pasal 5 ayat (1)" alone or
    # before other words is a reference. Fields: the pasal, ayat ("" when none), huruf ("") and text
    Rule(Kind.PASAL_RUN_IN, ("L34",), "2026-12-28: Perda Kota Surabaya 9/2010, Perda Kab. Kolaka Timur 5/2022 (v47)",
         "test_penjelasan::test_an_explanation_on_the_line_of_its_pasal_is_read_under_it",
         _first(_regex(r"^Pasal\s*(\d+[A-Z]?)\s*:\s*[Aa]yat\s*\((\d+)\)$", lambda m: (m[1], m[2], "", "")),
                _regex(r"^Pasal\s*(\d+[A-Z]?)(?:\s*:)?(?:\s*[Aa]yat\s*\((\d+)\))?(?:\s*[Hh]uruf\s+([a-z]))?"
                       r"\s*(?::\s*|(?=[Cc]ukup\s+[Jj]elas\b))(\S.*)$",
                       lambda m: (m[1], m[2] or "", m[3] or "", m[4])))),
    # a pasal named by words, not a number: "Pasal tunggal.", "Satu-satunya pasal.", "Pasal penutup"
    # (2026-12-24: UU 9/1949, PP 8/1946); its field is the heading as printed
    Rule(Kind.NAMED_PASAL, ("L29",), "2026-12-24: UU 9/1949, PP 8/1946 (v37)",
         "test_headings::test_a_pasal_named_by_words_is_a_pasal_without_a_number",
         _regex(r"^((?i:pasal\s+(?:tunggal|satu-satunya|penutup|terakhir)|satu-satunya\s+pasal)\.?)$")),
    # a diktum unit of a body without pasal, its text often on the same line: "Pertama: Usaha
    # pertambangan timah …", "KEDUA.", "II. Pasal 2 sub C ditambah:" (2026-12-24: PP 13/1958,
    # Perpres 14/1965; Roman: PP 28/1949, PP 38/1954, Perpres 27/1963)
    Rule(Kind.DIKTUM, ("L30",), "2026-12-24: PP 13/1958, Perpres 14/1965 (v37); Roman PP 28/1949 (v39)",
         "test_headings::test_a_body_of_diktum_units_is_read_as_its_units",
         _first(_regex(rf"^({DIKTUM_WORDS}|{DIKTUM_WORDS.upper()})\s*[:.]\s*(.*)$"),
                _regex(r"^([IVX]{1,4})\.\s*(.*)$"))),
    # a note about the copy (plan section 4): its role is "opens", "head" (opens next to another
    # note line) or "follows" (a note only under a head)
    Rule(Kind.NOTE, ("L27",), "UU 5/1968, UU 14/1969, UU 27/1954 (v23)", "test_notes::test_copy_notes_leave_the_law_text",
         _first(_regex(rf"^(?:{alternatives(NOTE_OPENS)})", lambda m: ("opens",)),
                _regex(rf"^(?:{alternatives(NOTE_HEADS)})", lambda m: ("head",)),
                _regex(rf"^(?:{alternatives(NOTE_FOLLOWS)})", lambda m: ("follows",)))),
    # a Lampiran table read from the PDF (pdf/tables.py) put back as one line: its JSON
    Rule(Kind.TABLE, ("L28",), "UU 23/2014 (v28)", "test_tables::test_the_tables_of_consecutive_pages_are_one_table",
         _regex(rf"^{MARK}(.+)$")),
)


def classify(text: str) -> Line:
    return Line(text, {r.kind: f for r in RULES if (f := r.match(text)) is not None})
