"""What an amending law says, pasal by pasal: the new wording of each pasal it changes or
inserts, and the pasal it deletes (decision 0010, rule R7 in docs/parser-rules.md).

An Indonesian amending law ("Perubahan atas Undang-Undang Nomor ...") has one article, Pasal I,
with numbered instructions:

    1. Ketentuan Pasal 4 diubah sehingga berbunyi sebagai berikut:
       Pasal 4  (1) ... (2) ...
    2. Di antara Pasal 27 dan Pasal 28 disisipkan 2 (dua) pasal, yakni Pasal 27A dan Pasal 27B
       sehingga berbunyi sebagai berikut:  Pasal 27A ...  Pasal 27B ...
    3. Pasal 31 dihapus.

A law with one change states it in Pasal I (an old law: in Pasal 1) with no number: "Ketentuan
Pasal 11 ... diubah sehingga berbunyi sebagai berikut: Pasal 11 ...". The MPR's amendments of
the UUD 1945 name everything they change in one lead-in ("mengubah dan/atau menambah Pasal 1
Ayat (2) dan (3); Pasal 3 ...; Bab VIIA, ... sehingga selengkapnya menjadi berbunyi sebagai
berikut:") and then print the changed pasal, often only the changed ayat.

The PDF parser does not know these layouts (the quoted pasal become points or articles of the
amending law), so this module works on the stored text flattened back to plain words. A quoted
pasal is only cut where an instruction named it, so cross-references ("sebagaimana dimaksud
dalam Pasal 4") are not mistaken for headings. Text is never changed, only split. An
instruction that cannot be read keeps no pasal, so the merged text is marked incomplete.
"""

from __future__ import annotations

import itertools
import re
import string
from dataclasses import dataclass, field

from .akn.pembukaan import strip_mark
from .akn.quotes import QUOTE
from .headings import NEW, NewHeading
from .headings import read as read_headings
from .relations import _num

PASAL = r"[Pp]as[ai]l"
# A pasal number as printed ("27A", in old laws "5a") or as OCR may have read it ("l73A", "lSC",
# "141El").
NUM = r"[0-9lI][0-9OIlS]*(?:El|[A-Z]{1,2}|[a-z])?"
PASAL_RE = re.compile(PASAL + r"\s+(" + NUM + r")(?=[\s,.;:\"”])")

# The start of an amendment instruction, optionally numbered ("1. Ketentuan Pasal 4 ...",
# "Di antara Pasal 27 dan Pasal 28 ...", "Pasal 9 dihapus."). Not the numbers themselves: OCR
# loses them ("l." for "1.", "1 Ketentuan"), so the wording is what is matched. Found by the
# numbers a list skipped (2026-11-28): "Pasal 79 diubah" (UU 8/2011), "Pasal 31 ayat (5) di
# hapus" (UU 3/2009), "Di antara ketentuan Pasal 80C" (UU 3/2009), "Menambah dua ketentuan baru
# ... yang dijadikan Pasal 17A" (UU 9/1994), "Mengubah judul Bab IV" (UU 10/2011), "Frasa
# Bagian Pertama ... dihapus", "Bagian Pertama pada BAB II ... diubah" (UU 11/2021), "Di dalam
# Bab V ditambahkan 1 (satu) bagian" (UU 65/2024), "Penjelasan huruf a Pasal 2" (UU 21/2023).
_UNIT = r"(?:ayat|huruf|angka|" + PASAL + r"|BAB|Bab|Bagian|Paragraf|Penjelasan|Lampiran|[Jj]udul)"
_CHANGED = r"(?:di\s?(?:ubah|hapus)|DIHAPUS)"          # in capitals: UU 29/2009, instruction 18
HEAD = re.compile(
    r"(?:(?<=\s)[0-9lI]{1,3}\s?[.,]?\s+)?"
    r"(?:Ketentuan\s+" + _UNIT + r"|(?:Di\s*antara|Antara)\s+(?:ketentuan\s+)?" + _UNIT
    + r"|(?:Setelah|Sesudah|Sebelum)\s+" + _UNIT + r"|Di\s+dalam\s+(?:BAB|Bab|Bagian)"
    r"|" + PASAL + r"\s+[0-9][0-9OIl]*[A-Z]{0,2}\s+(?:ayat\s+\S+\s+)?" + _CHANGED
    + r"|(?:Frasa\s+)?(?:(?:Bagian|Paragraf)\s+\S+(?:\s+\S+)?\s+(?:pada\s+)?)?(?:BAB|Bab)\s+\S+"
    r"(?:\s+[A-Z][A-Z,/-]*)*\s+" + _CHANGED     # its title in capitals, never a quoted pasal
    + r"|(?:Bagian|Paragraf)\s+\S+\s+" + _CHANGED               # UU 11/2020, UU 30/2014
    + r"|Menambah(?:kan)?\s+(?:\S+\s+){0,2}(?:ketentuan|BAB|[Bb]ab|[Bb]agian|[Pp]aragraf|" + PASAL + r")\b"
    r"|Mengubah\s+judul|Judul\s+(?:BAB|[Bb]ab|[Bb]agian|[Pp]aragraf)|Penjelasan\s+(?:[Uu]mum|Pas[ai]l|ayat|huruf|angka))")
# An instruction's number, printed with a dot or comma ("17.", OCR "l7,"): a bare digit is not
# one ("angka 1 Pasal 5 dihapus").
NUMBERED = re.compile(r"[0-9lI]{1,3}\s?[.,]\s+")
# A numbered instruction: what follows the introduction of a list.
LISTED_HEAD = re.compile(r"\s*[0-9lI]{1,3}\s?[.,]\s+(?:Ketentuan|Di\s*antara|Setelah|" + PASAL + r"\s+\S+\s+dihapus)")
VERB = re.compile(r"di\s?(?:ubah|rubah|ganti|hapus|cabut|sisip|tambah)|disempurnakan"
                  r"|tetap,?\s+(?:dengan\s+perubahan|(?:dan\s+)?penjelasan)"
                  r"|harus\s+dibaca|[Mm]enambah|[Mm]engubah|perubahan\s+" + PASAL)
# "sebagai berikut:"; "berbunyi berikut:" (UU 9/1994); the colon may be missing before the pasal
# heading (2026-11-28: UU 19/2019, "sehingga berbunyi sebagai berikut Pasal 3 Komisi ...").
# Misprinted in UU 11/2020: "sebagai berkut:" (UU 41/2009), "schingga berbunyi:" (UU 30/2014).
FOLLOWS = re.compile(r"(?:berbunyi\s+(?:sebagai\s+)?|sebagai\s+)beri?kut(?:\s*:|(?=\s+Pasal\s+[0-9]))"
                     r"|s[ec]hingga\s+berbunyi\s*:")
# Where an instruction's header ends at the latest: a full stop before a capital letter or the
# next number ("2. Pasal 7 dihapus. 3. Di antara ...").
SENTENCE_END = re.compile(r"\.\s+(?=[A-Z0-9])")
# Where a new pasal goes, which names no changed pasal: "Di antara Pasal 15 dan Bab VI",
# "Diantara pasal 5 dan pasal 6", "Setelah Bab IC", "Sesudah pasal 1", "Sebelum Pasal 44 dalam BAB IX" (UU 28/2007).
POSITION = re.compile(r"(?:[Dd]i\s*antara|Antara)\s+(?:ketentuan\s+)?" + _UNIT + r"\s+\S+(?:\s+" + _UNIT
                      + r"\s+\S+)?\s+dan\s+(?:"
                      + _UNIT + r"\s+)?\S+|(?:[Ss]etelah|[Ss]esudah|[Ss]ebelum)\s+" + _UNIT + r"\s+\S+")
# A place inside one pasal, which changes that pasal: "Di antara Pasal 1 angka 19 dan Pasal 1 angka 20
# disisipkan 1 (satu) angka baru" (UU 11/2020, UU 30/2014).
WITHIN = re.compile(r"antara\s+" + PASAL + r"\s+(" + NUM + r")\s+(?:ayat|huruf|angka)\s+\S+\s+dan\s+"
                    + PASAL + r"\s+\1\s+(?:ayat|huruf|angka)\s")
# a list of pasal numbers; not a count ("Pasal 17A dan 6 (enam) bab": UU 18/2025)
_ITEM = r"(?:" + PASAL + r"\s+)?" + NUM + r"(?!\s*\()"
_LISTED = _ITEM + r"(?:(?:\s*,\s*(?:dan\s+)?|\s+dan\s+)" + _ITEM + r")*"
# The pasal an instruction inserts: "disisipkan 2 (dua) pasal, yakni Pasal 27A dan Pasal 27B";
# old laws "ditambahkan satu pasal 5a", "diadakan satu pasal lagi, yaitu pasal 1a baru",
# "Menambah ketentuan baru ... yang dijadikan Pasal 83A dan Pasal 83B".
INSERTED = re.compile(
    r"\([\w\s]+\)\s+" + PASAL + r"(?:\s+baru)?,?\s+(?:yakni|yaitu)\s+(" + _LISTED + r")"
    r"|(?:disisip|ditambah|menambah|diadakan)\w*\s+\S+\s+" + PASAL + r"(?:\s+lagi|\s+baru)?,?"
    r"(?:\s+(?:yakni|yaitu))?\s+(" + _LISTED + r")"
    r"|dijadikan\s+(" + _LISTED + r")"
    # "disisipkan 2 (dua) bab dan 2 (dua) pasal, yakni BAB VIIA dan BAB VIIB serta Pasal 52A dan
    # Pasal 52B" (Perppu 2/2022, UU 33/2014)
    r"|disisipkan\s[^:]{0,60}?\sbab\s[^:]{0,60}?\s" + PASAL + r",\s+yakni\s+BAB\s[^:]{0,60}?\sserta\s+(" + _LISTED + r")")
DELETED = re.compile(PASAL + r"\s+(" + NUM + r")\s+di\s?hapus")
# A deletion of an ayat, huruf or angka is not one of the pasal ("Ketentuan huruf d Pasal 66
# dihapus sehingga Pasal 66 berbunyi ...": UU 3/2020).
SUBUNIT_BEFORE = re.compile(r"(?:ayat|huruf|angka|butir)\s+\S+\s*$")
# Only the Penjelasan changes: "Ketentuan Pasal 5 tetap dengan perubahan penjelasan", "Ketentuan
# Pasal 43 tetap, penjelasan Pasal 43 diubah" (UU 5/2018), "Ketentuan Pasal 71 tetap, dengan
# perubahan penjelasan" (UU 8/2015), "huruf b, substansi tetap dan penjelasannya" (UU 41/2014).
# Not "ayat (4) tetap, dan penjelasan ayat (4) diubah, sehingga Pasal 3 berbunyi" (UU 2/2010).
PENJELASAN_ONLY = re.compile(r"(?:" + PASAL + r"\s+\S+|substansi)\s+tetap,?\s+(?:dengan\s+perubahan\s+|dan\s+)?"
                             r"[Pp]enjelasan")
# A heading changed or put in: "Di antara BAB IV dan BAB V disisipkan 1 (satu) bab", "Setelah
# Bagian Kesatu ditambahkan 1 (satu) bagian", "Ketentuan Bagian Kedua Bab V diubah", "Menambah
# BAB baru", "Mengubah judul Bab IV", "Frasa Bagian Pertama Pengertian pada BAB I ... dihapus".
HEADING = re.compile(r"^\s*(?:(?:Di\s*antara|Setelah|Sesudah|Di\s+dalam)\s+(?:BAB|Bab|Bagian|Paragraf)\b"
                     # "Di antara Pasal 46 dan Pasal 47 disisipkan 1 (satu) Bagian": Perppu 2/2022, UU 40/2004
                     r"|Di\s*antara\s+Pasal\s+\S+\s+dan\s+(?:(?:Pasal|BAB|Bab|Bagian)\s+)?\S+\s+disisipkan\s+\S+\s+\([^)]*\)\s+"
                     r"(?:BAB|[Bb]ab|[Bb]agian|[Pp]aragraf)\b"
                     r"|(?:Ketentuan\s+)?(?:BAB|Bab|Bagian|Paragraf)\b[^,;:]{0,80}?\s+diubah\b"
                     r"|Menambah(?:kan)?\s+(?:\S+\s+){0,2}(?:BAB|[Bb]ab|[Bb]agian|[Pp]aragraf)\b|Mengubah\s+judul"
                     r"|Frasa\s)")
# An old law with one change: Pasal 1 changes, Pasal 2 is the commencement ("Pasal 2 Undang-undang
# ini mulai berlaku ...").
COMMENCEMENT = re.compile(r"Pasal\s+2\s+(?:Undang|Peraturan|Penetapan)[\w\s-]{0,70}?\s+ini\s+mulai\s+berlaku")
# After "Pasal n": a reference, not a heading ("Pasal 4 ayat (1)", "Pasal 5 dan Pasal 6", "Pasal
# 21 Undang-undang No. 11 tahun 1966").
NOT_HEADING = r"(?!\s+(?:ayat|huruf|angka|butir|dan|sampai|,|Undang-[Uu]ndang\s+(?:No\.?|Nomor)\s))"
# An ayat number at the start of a word, not a reference ("pada ayat (1)").
AYAT_LABEL = re.compile(r"(?:^|(?<=\s))(?<![Aa]yat\s)\((\d+[a-z]?)\)(?=\s)")
QUOTES = "\"“”"
LETTER_DIGIT = {"0": "O", "1": "I", "5": "S", "8": "B"}
# An instruction that changes or adds, without saying which pasal is new: "mengubah dan/atau
# menambah Pasal 1 Ayat (2) dan (3); ... Pasal 6A" (the UUD 1945), "Pasal 2, Pasal 3 ayat (2),
# Pasal 9, Pasal 10, diubah dan ditambah" (UU 4/1978). Its pasal are all "diubah" here;
# ``history.py`` tells the new ones apart by the text before.
CHANGES_OR_ADDS = re.compile(r"dan/atau\s+(?:menambah|penambahan)|diubah\s+dan\s+ditambah")

# The MPR's amendments of the UUD 1945 (2026-11-28: Perubahan Ketiga and Keempat).
MPR_LEAD = re.compile(
    r"(?:mengubah(?:\s+dan/atau\s+menambah)?|[Pp]engubahan\s+dan/atau\s+penambahan)\s+(.+?)\s+"
    r"Undang-Undang\s+Dasar\s+Negara\s+Republik\s+Indonesia\s+(?:Tahun\s+)?1945\s+sehingga\s+selengkapnya"
    r"\s+(?:menjadi\s+)?berbunyi\s+sebagai\s+berikut\s*[:.]?")
# Perubahan Ketiga names ayat (1) to (3) of Pasal 23 and puts the matter of its ayat (4) and (5) in Pasal
# 23C and 23E: the pasal it prints is whole (the MPR's consolidated text ends it at ayat (3)).
MPR_WHOLE = {"23"}
MPR_END = re.compile(r"\bATURAN\s+(?:PERALIHAN|TAMBAHAN)\b|Naskah\s+perubahan\s+ini\b"
                     r"|Perubahan\s+tersebut\s+diputuskan\b")
# Decisions besides the lead-in that change the text but are not pasal wording we can apply:
# renumbering ("Pengubahan penomoran Pasal 3 ayat (3) ... menjadi Pasal 3 ayat (2)") and the
# removal of a chapter heading.
MPR_OTHER = re.compile(r"[Pp]engubahan\s+penomoran\s[^.]*|[Pp]enghapusan\s+judul\s[^.;]*")
# "Pasal 25E Perubahan Kedua ... menjadi Pasal 25A", "Pasal 3 ayat (3) dan ayat (4) ... menjadi Pasal 3 ayat (2) ..."
MPR_RENUMBERED = re.compile(r"Pasal\s+(\d+[A-Z]?)\b([^;]*?)\s+menjadi\s+Pasal\s+(\d+[A-Z]?)\b([^;]*)")
# The UUD ends in two parts without a number whose pasal both count from I. Such a pasal is named with its
# part, "I (Aturan Peralihan)", wherever a pasal is told from the others by its number.
PART_PASAL = re.compile(r"([IVXLC]+) \((Aturan (?:Peralihan|Tambahan))\)")
MPR_BAB = re.compile(r"\bBAB\s+([IVXLC]+[A-Z]?)\s+([A-Z][A-Z ,]+?)\s+(?:Pasal\s+(\d+[A-Z]?)\b|Dihapus\b)")
MPR_PART = re.compile(r"(Aturan\s+(?:Peralihan|Tambahan))\s+Pasal\s+(.+)")

PAGE = re.compile(r"(?:PRESIDEN\s+REPUBLIK\s+INDONESIA\s*)?-\s?\d{1,3}\s?-")
# In scanned "salinan" copies each page ends with a catchword ("Ketentuan...") and an "SK No"
# stamp, followed by the (OCR'd) page header of the next page. Page furniture, not text.
STAMP = re.compile(r"(?:(?<=\s)\S+(?:\s\S+)?\s?\.{2,}\s*(?:\d\s)?)?SK\s*No\.?\s*[\dlIO]+\s*[A-Z]?(?:\s+[A-Z]\b)?"
                   r"(?:\s+P\S{6,8}\s+R\S{6,9}\s+I\S{8,11})?")
CATCHWORD = re.compile(r"(?<=\s)\S+(?:\s\S+)?\s?(?:\.{3}|…)(?:\s+\d)?(?:\s+[A-Z]{6,9}\s+[A-Z]{6,9}\s+[A-Z.]{8,11})?"
                       r"(?=\s)")


@dataclass
class Line:
    num: str | None
    text: str
    indent: int


@dataclass
class NewPasal:
    num: str
    kind: str                       # diubah | disisipkan | dihapus | dinomori
    text: str = ""                  # the new wording, as one string
    lines: list[Line] = field(default_factory=list)
    ayat: list[str] = field(default_factory=list)   # the ayat it changes ("(2)"); none: all of it
    # dinomori: the new number of the pasal ({"25E": "25A"}) or of some of its ayat ({"(3)": "(2)"})
    renumbered: dict[str, str] = field(default_factory=dict)


@dataclass
class Instruction:
    n: int
    header: str                     # "Ketentuan Pasal 4 diubah sehingga berbunyi sebagai berikut:"
    pasal: list[NewPasal] = field(default_factory=list)
    headings: list[NewHeading] = field(default_factory=list)
    affects_wording: bool = True    # False for one about a heading or the Penjelasan only


def _unescape(s: str) -> str:
    return re.sub(r"\\(.)", r"\1", s)


def flatten(bluebell: str, sections: tuple[str, ...] = ("BODY",)) -> str:
    """The given top-level sections (by default BODY, up to CONCLUSIONS) of a stored Bluebell
    text as plain running text, with structure keywords turned back into the words of the
    original ("ART 4 -" -> "Pasal 4")."""
    out: list[str] = []
    inside = False
    for raw in bluebell.splitlines():
        line = strip_mark(raw).strip()
        if raw[:1].isalpha():                   # PREFACE, PREAMBLE, BODY, CONCLUSIONS ...
            if inside and raw.split()[0] not in sections:
                break
            inside = raw.split()[0] in sections
            continue
        if not inside or not line or line in ("BLOCKLIST", QUOTE):
            continue
        if m := re.match(r"ART\s+(\S+)\s+-(.*)$", line):
            out.append(f"Pasal {_unescape(m[1])}{m[2]}")
        elif m := re.match(r"(CHAPTER|PART|SUBPART)\s+(\S*)\s*-\s*(.*)$", line):
            word = {"CHAPTER": "BAB", "PART": "Bagian", "SUBPART": "Paragraf"}[m[1]]
            number = f"{word} {m[2]} " if m[2] else ""        # "ATURAN PERALIHAN" is a part without one (S53)
            out.append(f"{number}{_unescape(m[3])}")
        elif m := re.match(r"(?:PARA|POINT|ITEM)\s+(.+)$", line):
            out.append(_unescape(m[1]))
        else:
            out.append(_unescape(line))
    text = re.sub(r"\s+", " ", " ".join(out))
    return re.sub(r"\s+", " ", PAGE.sub(" ", CATCHWORD.sub(" ", STAMP.sub(" ", text)))).strip()


def instructions(bluebell: str) -> list[Instruction]:
    """The instructions of an amending law, from its stored Bluebell text."""
    return _mpr(flatten(bluebell, ("PREAMBLE", "BODY"))) or _listed(flatten(bluebell))


def _listed(body: str) -> list[Instruction]:
    """The instructions in Pasal I; in an old law with Arabic pasal, the one in Pasal 1."""
    if start := re.search(r"Pasal\s+I\b", body):
        ends = list(re.finditer(r"Pasal\s+II\b(?!\s*(?:dan|,))", body))   # the last one: OCR
        end = ends[-1].start() if ends and ends[-1].start() > start.end() else len(body)  # reads 11 as II
        part, roman = body[start.end(): end], True
    elif (own := re.match(r"(?:BAB\s+\S+\s+[^.]{0,80}\.\s+)?Pasal\s+1\s+(?!\(1\))", body)) and (
            stop := COMMENCEMENT.search(body, own.end())):  # not "Pasal 1 (1) ... (2) ...": two
        part, roman = body[own.end(): stop.start()], False  # statements (UU 4/1967)
    else:
        return []
    part = part.strip()
    intro = FOLLOWS.search(part)                # "... diubah sebagai berikut:" then the list
    if intro and _is_change(part[: intro.start()]) and not LISTED_HEAD.match(part, intro.end()):
        return [instruction(1, part)]          # one change, not numbered
    if not roman:
        return []                               # an old law's list: wording we do not read yet
    if intro:
        part = part[intro.end():]
    return numbered_list(part)


def numbered_list(part: str) -> list[Instruction]:
    """The numbered instructions of a list. A number skipped is an instruction not recognised
    ("1. Pada Pasal 1 ayat (3) huruf b, perkataan ... dihapus": UU 5/1975 changes words): it
    is kept, with no pasal, so the merged text is not taken as complete, and the text of the
    instruction before it ends where it starts."""
    cuts = _cuts(part)
    numbers = [_printed(part, start) for start, _ in cuts]
    out: list[Instruction] = []
    expected, done = 1, 0                      # the next number; where the text read so far ends
    for k, (start, at) in enumerate(cuts):
        n, after = numbers[k], numbers[k + 1] if k + 1 < len(cuts) else None
        if n and n > expected:                 # expected .. n - 1 were not recognised
            lost = _number_at(part, expected, done, start)
            text = part[done if lost is None else lost: start].strip()[:160]
            out.append(Instruction(len(out) + 1, text or f"nomor {expected} tidak ditemukan dalam teks",
                                   affects_wording=not PENJELASAN_ONLY.search(text)))
        stop = cuts[k + 1][0] if k + 1 < len(cuts) else len(part)
        if n and after and after > n + 1 and (lost := _number_at(part, n + 1, at, stop)) is not None:
            stop = lost
        out.append(instruction(len(out) + 1, part[at:stop].strip()))
        # a number printed twice ("4. ... 4. ... 6.", UU 2/2018) or a list inside one that starts
        # again at 1 (UU 4/2026) is not a gap
        expected, done = max(n or 0, expected) + 1, stop
    return _with_letters_in_order(out)


def _with_letters_in_order(found: list[Instruction]) -> list[Instruction]:
    """The instructions of a list go through the law in order, so a pasal far past the next one had
    its letter read as a digit: "228" before 22C is 22B (UU 11/2020, UU 27/2007; 2026-12-25)."""
    for before, ins, after in zip(found, found[1:], found[2:]):
        if not (before.pasal and after.pasal and len(ins.pasal) == 1):
            continue
        num, low, high = ins.pasal[0].num, before.pasal[-1].num, after.pasal[0].num
        letter = LETTER_DIGIT.get(num[-1])
        if num.isdigit() and len(num) > 2 and letter \
                and pasal_order(low) <= pasal_order(num[:-1] + letter) <= pasal_order(high) < pasal_order(num):
            ins.pasal[0].num = num[:-1] + letter
    return found


def _cuts(part: str) -> list[tuple[int, int]]:
    """Where each instruction starts: (its number, its wording)."""
    cuts: list[tuple[int, int]] = []
    header_end = 0                             # where the last instruction's header ends
    for m in HEAD.finditer(part):
        number = len(re.match(r"[0-9lI]{1,3}\s?[.,]?\s+|", part[m.start():])[0])
        rest = part[m.start() + number: m.start() + 700]
        stop = FOLLOWS.search(rest)
        header = rest[: stop.start()] if stop else rest.split(". ")[0]
        if not VERB.search(header) or (cuts and m.start() < cuts[-1][1] + 5):
            continue
        if m.start() < header_end and not NUMBERED.match(part, m.start()):
            continue                            # "Pasal 66 dihapus" in "Ketentuan huruf d Pasal 66 dihapus"
        cuts.append((m.start(), m.start() + number))
        follows = FOLLOWS.search(part, m.end())             # a header may be longer than 700
        header_end = follows.start() if follows else len(part)    # characters (UU 3/2020: 1)
        if sentence := SENTENCE_END.search(part, m.end(), header_end):
            header_end = sentence.start()
    return cuts


def _printed(part: str, start: int) -> int | None:
    """The number an instruction is printed with ("17.", OCR "l7."), if any."""
    m = re.match(r"([0-9lI]{1,3})\s?[.,]\s", part[start:])
    return int(re.sub(r"[lI]", "1", m[1])) if m else None


def _number_at(part: str, number: int, lo: int, hi: int) -> int | None:
    """Where the last instruction numbered ``number`` starts between ``lo`` and ``hi``."""
    found = list(re.finditer(rf"(?<!\S){number}\s?\.\s", part[lo:hi]))
    return lo + found[-1].start() if found else None


def _is_change(text: str) -> bool:
    """Whether an introduction is itself an instruction: it names a pasal and how it changes,
    and no numbered instruction starts inside it (an introduction without its colon)."""
    return bool(PASAL_RE.search(text) and VERB.search(text)
                and not re.search(r"(?<=\s)" + LISTED_HEAD.pattern, text))


def instruction(n: int, chunk: str) -> Instruction:
    m = FOLLOWS.search(chunk) or re.search(r"sebagai\b.{0,80}?(?=Pas[ai]l\s+\S+\s+\()", chunk)
    header, content = (chunk[: m.end()], chunk[m.end():]) if m else (chunk, "")
    ins = Instruction(n, header.strip())
    head, _, tail = header.partition("sehingga")
    # "sehingga Pasal 166 berbunyi": the pasal whose wording follows, printed whole (UU 10/2016)
    whole = re.match(r"\s*" + PASAL + r"\s+(" + NUM + r")\s+(?:berbunyi|menjadi)", tail)
    whole_num = _num(whole[1]) if (whole := whole or WITHIN.search(head)) else None
    head = POSITION.sub(" ", head)
    inserted = [_inserted(x) for mm in INSERTED.finditer(head) for x in
                re.findall(NUM + r"(?=[\s,.;:]|$)", re.sub(PASAL, " ", next(g for g in mm.groups() if g)))]
    inserted = [_placed(num, header, content) for num in inserted]
    head = INSERTED.sub(" ", head)
    deleted = [_num(mm[1]) for mm in DELETED.finditer(head)
               if not SUBUNIT_BEFORE.search(head, 0, mm.start())]
    ins.pasal = [NewPasal(x, "dihapus") for x in deleted]
    targets = _targets(head, whole_num, inserted, deleted)
    ins.headings = read_headings(header, content)
    # a BAB or Bagian with its pasal
    if not targets and not deleted and (HEADING.match(header) or any(h.first for h in ins.headings)):
        kind = "disisipkan" if NEW.search(header) else "diubah"
        targets = [(x, kind) for x in _headings(content)]
    ins.pasal += _wording(content, targets, head, whole_num)
    if not ins.pasal:                           # about the Penjelasan or a heading, not wording
        heading = HEADING.match(header) and not re.search(r"Pas[ai]l\s+[0-9]", content)
        ins.affects_wording = not (re.match(r"\s*(?:Penjelasan|(?:Ketentuan\s+)?[Jj]udul)\b", header)
                                   or PENJELASAN_ONLY.search(header) or heading)
    return ins


def _targets(head: str, whole_num: str | None, inserted: list[str],
             deleted: list[str]) -> list[tuple[str, str]]:
    """The pasal an instruction gives new wording: (number, diubah | disisipkan)."""
    named = [_num(x) for x in PASAL_RE.findall(head)] + ([whole_num] if whole_num else [])
    changed = [x for x in dict.fromkeys(named)
               if re.match(r"\d", x) and x not in inserted and x not in deleted]
    if PENJELASAN_ONLY.search(head) or head.lstrip().startswith("Penjelasan"):
        changed = []                            # only the Penjelasan changed
    return [(x, "diubah") for x in changed] + [(x, "disisipkan") for x in inserted]


def _wording(content: str, targets: list[tuple[str, str]], head: str,
             whole_num: str | None) -> list[NewPasal]:
    """Each target with the new wording the quoted text gives it; no text where none is found."""
    ayat = _named_ayat(head)
    found = _split_pasal(content, targets, ayat) if content and targets else []
    if not found and len(targets) == 1 and not re.search(r"huruf|angka|butir", head):
        found = _unheaded(content, *targets[0], ayat.get(targets[0][0], []))
    for p in found:
        if p.num != whole_num:
            _narrow(p, ayat.get(p.num, []))
    got = {p.num for p in found}
    return found + [NewPasal(x, k) for x, k in targets if x not in got]


def _inserted(raw: str) -> str:
    """The number of an inserted pasal, with OCR misreads of its digits read back ("4O" -> 40,
    "l3" -> 13). An inserted pasal always carries a letter, so a last 0, 1, 5 or 8 is the letter
    it looks like (2026-11-28: UU 1/2025 prints "Pasal 3N, Pasal 30, Pasal 3P"; UU 35/2014
    "Pasal 761", after Pasal 76H)."""
    num = _num(raw)
    if num.isdigit() and len(num) > 1 and num[-1] in LETTER_DIGIT:
        return num[:-1] + LETTER_DIGIT[num[-1]]
    return num


def _placed(num: str, header: str, content: str) -> str:
    """An inserted pasal's number as the wording's heading prints it, where the instruction misprints
    it: UU 11/2020 Pasal 109 inserts "Pasal 153A, Pasal 152B, Pasal 153C" between Pasal 153 and Pasal
    154, and prints "Pasal 153B" (2026-12-24)."""
    between = re.search(r"[Dd]i\s*antara\s+" + PASAL + r"\s+(\d+)\s+dan\s", header)
    m = re.fullmatch(r"\d+([A-Z]+)", num)
    if not between or not m or num[: m.start(1)] == between[1]:
        return num
    placed = between[1] + m[1]
    return placed if not _heads(num, content) and _heads(placed, content) else num


def _heads(num: str, content: str) -> bool:
    return bool(re.search(rf"Pas[ai]l\s+{_ocr(num)}(?=\s)" + NOT_HEADING, content))


def _headings(content: str) -> list[str]:
    """The pasal headings in a quoted BAB, Bagian or Paragraf, in order: "Pasal N" at the start,
    after a sentence or after a heading's title ("PARTISIPASI MASYARAKAT Pasal 62"), never
    after a word that makes it a reference ("dalam Pasal 62"); each after the one before."""
    out: list[str] = []
    for m in re.finditer(r"Pas[ai]l\s+(" + NUM + r")(?=\s)" + NOT_HEADING, content):
        before = content[: m.start()].split()[-1:]
        if before and not (before[0][-1] in ".:;" or before[0][0].isupper()):
            continue
        num = _num(m[1])
        if out and num.isdigit() and num[-1] in LETTER_DIGIT and re.fullmatch(num[:-1] + r"[A-Z]+", out[-1]):
            num = num[:-1] + LETTER_DIGIT[num[-1]]         # "Pasal 431" after 43H is 43I (UU 5/2018)
        if re.match(r"\d", num) and (not out or pasal_order(num) > pasal_order(out[-1])):
            out.append(num)
    return out


def _unheaded(content: str, num: str, kind: str, named: list[str]) -> list[NewPasal]:
    """The new wording of the one pasal an instruction names, printed without its heading:
    "Ketentuan Pasal 45 diganti dengan ketentuan yang berbunyi sebagai berikut: "Semua ..."" (UU
    5/1975), or only its ayat. The one ayat named may be printed without its number ("Pasal 41
    ayat (1) ... diubah sehingga berbunyi sebagai berikut: "Pada tiap-tiap ..."": Perppu
    36/1960). None when the text holds a pasal heading after all, or names several ayat but
    numbers none."""
    text = _unquote(content)
    if not text or re.search(PASAL + r"\s+[0-9]", text[:12]):
        return []
    if named and not AYAT_LABEL.search(text):
        labels = list(dict.fromkeys(named))
        return [NewPasal(num, kind, text, _ayat(labels[0], text), labels)] if len(labels) == 1 else []
    return [NewPasal(num, kind, text, lines(text))]


def _unquote(text: str) -> str:
    """The quoted new wording without the quotation marks around it ("Pasal 5a. Bank ..."); a
    closing mark that also closes a quote inside it is kept."""
    text = text.strip()
    if text[:1] in QUOTES:
        text = text[1:]
    if sum(text.count(q) for q in QUOTES) % 2 and re.search(r"[" + QUOTES + r"]\.?$", text):
        cut = max(text.rfind(q) for q in QUOTES)
        text = text[:cut] + text[cut + 1:]
    return text.strip()


def changes(bluebell: str) -> dict[str, list[str]]:
    """Pasal changed / inserted / deleted, per the instructions (empty if none were found)."""
    return changes_of(instructions(bluebell))


def changes_of(found: list[Instruction]) -> dict[str, list[str]]:
    out: dict[str, set[str]] = {"diubah": set(), "disisipkan": set(), "dihapus": set()}
    for ins in found:
        for p in ins.pasal:
            if p.kind in out:
                out[p.kind].add(p.num)
    out["diubah"] -= out["disisipkan"] | out["dihapus"]
    return {k: sorted(v, key=pasal_order) for k, v in out.items() if v}


def in_part(num: str, heading: str | None) -> str:
    """The number of a pasal that stands in the part ``heading``, with the part's name when it has no number."""
    named = f"{num} ({(heading or '').title()})"
    return named if PART_PASAL.fullmatch(named) else num


def part_pasal(bluebell: str) -> list[str]:
    """The pasal of a stored text's Aturan Peralihan and Tambahan, each with its part."""
    out: list[str] = []
    part = None
    for line in bluebell.split("\nATTACHMENT")[0].splitlines():
        if m := re.match(r"\s*CHAPTER\s+(\S+\s+)?-\s*(.*)$", line):
            part = None if m[1] else m[2]
        elif part and (m := re.match(r"\s*ART\s+(\S+)\s+-", line)):
            out.append(in_part(m[1], part))
    return out


def end_replaced_parts(found: list[Instruction], base: str) -> list[Instruction]:
    """``found`` with the pasal of the text ``base`` that an amendment of the UUD leaves out of a part it
    prints anew: Perubahan Keempat's Aturan Peralihan ends at Pasal III, that of 1945 at Pasal IV."""
    for ins in found:
        printed = {p.num: m[2] for p in ins.pasal if (m := PART_PASAL.fullmatch(p.num))}
        if printed:
            ins.pasal += [NewPasal(num, "dihapus") for num in part_pasal(base)
                          if num not in printed and PART_PASAL.fullmatch(num)[2] in printed.values()]
    return found


def _split_pasal(content: str, targets: list[tuple[str, str]],
                 ayat: dict[str, list[str]] | None = None) -> list[NewPasal]:
    """Cut the quoted text at the headings of the named pasal, in the order they appear. A
    heading may name the one ayat the instruction names ("Pasal 2, Pasal 3 ayat (2), Pasal 9
    ... diubah": "Pasal 3 ayat (2) Jumlah ...", UU 4/1978); its text is then that ayat."""
    found: list[tuple[int, int, str, str, str | None]] = []  # start, text start, num, kind, ayat
    pos = 0
    for num, kind in sorted(targets, key=lambda t: pasal_order(t[0])):
        named = "|".join(re.escape(x) for x in (ayat or {}).get(num, []))
        one = rf"(?:\s+ayat\s+({named}))?" if named else ""
        # a heading may be printed twice (Perppu 2/2022, UU 17/2019 Pasal 73)
        pat = re.compile(rf"(?:Pas[ai]l\s+{_ocr(num)}\s+)?Pas[ai]l\s+{_ocr(num)}{one}(?=\s)" + NOT_HEADING)
        m = pat.search(content, pos)
        if m:
            found.append((m.start(), m.end(), num, kind, m.group(1) if named else None))
            pos = m.end()
    if not found and len(targets) == 1:         # number misread in the heading: one target,
        m = re.match(r"\s*[" + QUOTES + r"]?Pas\S{1,3}\s+\S+(?=\s)", content)   # and the text starts with it
        if m:
            found.append((m.start(), m.end(), *targets[0], None))
    out = []
    for k, (_, at, num, kind, label) in enumerate(found):
        stop = found[k + 1][0] if k + 1 < len(found) else len(content)
        text = _unquote(content[at:stop].lstrip(". "))
        text = re.sub(r"\s*(?:BAB|Bagian|Paragraf)\s+\S+(?:\s+[A-Z][A-Z ,/]+)?(?:\s+Dihapus\.?)?$", "", text)
        out.append(NewPasal(num, kind, text, _ayat(label, text), [label]) if label
                   else NewPasal(num, kind, text, lines(text)))
    return out


def _named_ayat(head: str) -> dict[str, list[str]]:
    """The ayat an instruction names, per pasal: "Pasal 1 Ayat (2) dan (3)", "Ketentuan Pasal 37A
    ayat (1)", "ayat-ayat (1) dan (2) pasal 18". Numbers after a pasal belong to it, those
    before the first pasal to the first."""
    mentions = list(PASAL_RE.finditer(head))
    out: dict[str, list[str]] = {}
    for k, m in enumerate(mentions):
        stop = mentions[k + 1].start() if k + 1 < len(mentions) else len(head)
        part = head[0 if k == 0 else m.end(): stop]
        out.setdefault(_num(m[1]), []).extend(f"({x})" for x in re.findall(r"\((\d+[a-z]?)\)", part))
    return out


def _narrow(p: NewPasal, named: list[str]) -> None:
    """A change of some ayat only: the instruction names them and only those are printed, from
    the first word on (2026-11-28: Perppu 5/2008 "Ketentuan Pasal 37A ayat (1) ... diubah": "Pasal
    37A (1) Wajib Pajak ..."). A pasal printed whole stays a change of the whole pasal."""
    printed = list(dict.fromkeys(f"({x})" for x in AYAT_LABEL.findall(p.text)))
    if printed and set(printed) <= set(named) and p.text.startswith(printed[0]):
        p.ayat = printed
        p.lines = _ayat_lines(p.text, printed)


def pasal_order(num: str) -> tuple[int, int, str]:
    """The order of pasal numbers: 3, 3A, 3Z, 3AA, 4."""
    m = re.match(r"(\d+)(.*)", num)
    if part := PART_PASAL.fullmatch(num):          # after the body, one part after the other
        return 10**6, 1, f"{part[2]} {part[1]}"
    return (int(m[1]), len(m[2]), m[2].upper()) if m else (10**6, 0, num)


def _ocr(num: str) -> str:
    """Pattern for a pasal number as it may appear in an OCR'd text layer (40 / 4O, 3O / 30), its
    letter maybe set apart ("Pasal 23 B": UU 3/2015)."""
    swaps = {"0": "[0O]", "O": "[0O]", "1": "[1Il]", "I": "[1Il]", "5": "[5S]", "S": "[5S]", "B": "[B8]"}
    m = re.match(r"(\d*)(.*)", num)
    digits, letters = ("".join(swaps.get(c, re.escape(c)) for c in part) for part in m.groups())
    return digits + (r"\s?" + letters if m[1] and letters else letters)


def lines(text: str) -> list[Line]:
    """Split a pasal's text into ayat, huruf and angka, each numbered in sequence."""
    ayat = _numbered(text, lambda k: f"({k})", range(1, 60), _ayat_pattern)
    if len(ayat) <= 1:
        return _items(text, 0)
    out: list[Line] = []
    lead, ayat = ayat[0], ayat[1:]
    if lead[1]:
        out.append(Line(None, lead[1], 0))
    for label, body in ayat:
        out += _ayat(label, body)
    return out


def _ayat(label: str, body: str) -> list[Line]:
    sub = _items(body, 1)
    first = sub[0] if sub and sub[0].num is None else None
    return [Line(label, first.text if first else "", 0)] + (sub[1:] if first else sub)


def _ayat_lines(text: str, labels: list[str]) -> list[Line]:
    """The lines of the given ayat only ("(2) ... (3) ..."), each found after the one before."""
    starts: list[tuple[str, int, int]] = []
    pos = 0
    for label in labels:
        m = re.compile(r"(?:^|(?<=\s))(?<![Aa]yat\s)" + re.escape(label) + r"(?=\s)").search(text, pos)
        if m:
            starts.append((label, m.start(), m.end()))
            pos = m.end()
    out: list[Line] = []
    for k, (label, _, end) in enumerate(starts):
        stop = starts[k + 1][1] if k + 1 < len(starts) else len(text)
        out += _ayat(label, text[end:stop].strip())
    return out


def merged_lines(old: list[Line], new: list[Line], ayat: list[str]) -> list[Line]:
    """A pasal's lines after a change: the new lines; for a change of some ayat, the old lines
    with those ayat replaced, or put in by number. A pasal without ayat takes the new lines."""
    if not ayat:
        return new
    blocks = _blocks(old)
    if not any(label for label, _ in blocks):
        return new
    for label, block in _blocks(new):
        at = next((k for k, (lab, _) in enumerate(blocks) if lab == label), None)
        if at is not None:
            blocks[at] = (label, block)
        else:
            later = (k for k, (lab, _) in enumerate(blocks) if lab and _ayat_key(lab) > _ayat_key(label))
            blocks.insert(next(later, len(blocks)), (label, block))
    return [line for _, block in blocks for line in block]


def _blocks(lines: list[Line]) -> list[tuple[str | None, list[Line]]]:
    """A pasal's lines grouped by ayat; lines before the first ayat form a group without one."""
    out: list[tuple[str | None, list[Line]]] = []
    for line in lines:
        if line.indent == 0 and (line.num or "").startswith("("):
            out.append((line.num, [line]))
        elif out:
            out[-1][1].append(line)
        else:
            out.append((None, [line]))
    return out


def _ayat_key(label: str) -> tuple[int, str]:
    m = re.match(r"\((\d+)(\w*)\)", label)
    return (int(m[1]), m[2]) if m else (10**6, label)


def _items(text: str, indent: int) -> list[Line]:
    letters = _numbered(text, lambda k: f"{_letter(k)}.", range(1, 53), _letter_pattern)
    first_digit = re.search(r"(?:^|\s)1\.\s", text)
    if len(letters) > 2 and first_digit and first_digit.start() < text.find(letters[1][1]) - 3:
        letters = []                            # "1. ... a. ... b. ... 2. ...": numbers first
    if len(letters) <= 2:                       # a. alone is not a list
        digits = _numbered(text, lambda k: f"{k}.", range(1, 200), _digit_pattern)
        if len(digits) > 2:                     # definitions: "1. ... 2. ...", maybe with a. b.
            out = [Line(None, digits[0][1], max(indent - 1, 0))] if digits[0][1] else []
            for lab, body in digits[1:]:
                sub = _numbered(body, lambda k: f"{_letter(k)}.", range(1, 53), _letter_pattern)
                if len(sub) > 2:
                    out.append(Line(lab, sub[0][1], indent))
                    out += [Line(sl, sb, indent + 1) for sl, sb in sub[1:]]
                else:
                    out.append(Line(lab, body, indent))
            return out
        return [Line(None, text, max(indent - 1, 0))] if text else []
    out = [Line(None, letters[0][1], max(indent - 1, 0))] if letters[0][1] else []
    for label, body in letters[1:]:
        digits = _numbered(body, lambda k: f"{k}.", range(1, 60), _digit_pattern)
        if len(digits) > 2:
            out.append(Line(label, digits[0][1], indent))
            out += [Line(lab, b, indent + 1) for lab, b in digits[1:]]
        else:
            out.append(Line(label, body, indent))
    return out


def _ayat_pattern(k: int) -> str:
    """"(2)" as an OCR layer may have read it: "(21", "(2l", "(l)" for "(1)". Not a reference:
    "sebagaimana dimaksud pada ayat (1) dan ayat (2) dihitung" (Perppu 2/2022, 2026-12-24)."""
    digits = "".join({"1": "[1lI]", "0": "[0O]"}.get(c, c) for c in str(k))
    return r"(?<![Aa]yat\s)(?<!\)\sdan\s)\(" + digits + r"[)1lI\]]"


# Before a label printed without its dot: "terdiri atas: a instansi ...; dan b lembaga ..." (Perppu
# 2/2022, Pasal 81 angka 3; 2026-12-24).
_UNDOTTED = r"(?:(?<=[:;]\s)|(?<=;\sdan\s)|(?<=;\satau\s)|(?<=;\sdan/atau\s))"
# Letters read as another sign after the point before: "f. ...; 8 masa kerja 6 (enam) tahun ...; h. ..."
# (Perppu 2/2022, Pasal 81 angka 47), "k. ...; 1. Pekerja/Buruh ditahan ...; m. ..." (angka 45),
# "n. ...; 0. pencegahan ...; p. ..." (Pasal 27 angka 2).
_READ_AS = {"g": "8", "i": "1", "j": "i", "l": "1I", "o": "0"}


def _letter(k: int) -> str:
    """The k-th letter of a list: a to z, then aa, bb (UU 32/2009 Pasal 63)."""
    turn, place = divmod(k - 1, 26)
    return chr(97 + place) * (turn + 1)


def _letter_pattern(k: int) -> str:
    letter = _letter(k)
    after_point = _UNDOTTED.replace("[:;]", ";")
    misread = rf"|{after_point}[{_READ_AS[letter]}]\.?" if letter in _READ_AS else ""
    capital = rf"|{after_point}{letter.upper()}\."          # "u. ...; V. kawasan pariwisata" (Pasal 123)
    if letter == "j":                                       # "3. penetapan ...; k. ..." (Pasal 42), no list
        capital += rf"|{after_point}3\.(?=[^;]*;\s+k\.)"    # of numbers inside point i
    return rf"(?:{letter}\.|{_UNDOTTED}{letter}{misread}{capital})"


def _digit_pattern(k: int) -> str:
    return rf"(?:{k}\.|{_UNDOTTED}{k})"


def _numbered(text: str, label, numbers, pattern=None) -> list[tuple[str | None, str]]:
    """[(None, lead), (label1, text1), ...] for labels found in order, each at a word start.
    Labels are given as written in the law ("(2)"); ``pattern`` may accept OCR misreads."""
    parts: list[tuple[str | None, str]] = []
    pos, last, current = 0, 0, None
    for k in numbers:
        lab = label(k)
        pat = pattern(k) if pattern else re.escape(lab)
        m = re.compile(r"(?:^|(?<=\s))" + pat + r"(?=\s)").search(text, pos)
        if not m:
            break
        parts.append((current, text[last:m.start()].strip()))
        current, last, pos = lab, m.end(), m.end()
    parts.append((current, text[last:].strip()))
    return [piece for part in parts for piece in _with_inserted(*part)]


def _with_inserted(label: str | None, text: str) -> list[tuple[str | None, str]]:
    """A numbered part cut at what an amendment put in after it: "6. ... 6a. ... 6b. ..." (UU 3/2020 Pasal
    1), "(1) ... (1a) ...", "f. ... f1. ..."."""
    if not label:
        return [(label, text)]
    printed, base = label, re.search(r"\w+", label)[0]
    out: list[tuple[str | None, str]] = []
    for suffix in "123456789" if base.isalpha() else string.ascii_lowercase:
        inserted = printed.replace(base, base + suffix)
        m = re.search(r"(?<=[.;:])(\s+(?:dan/atau|dan|atau))?\s+" + re.escape(inserted) + r"\s", text)
        if not m:
            break
        out.append((label, text[:m.end(1) if m[1] else m.start()].strip()))
        label, text = inserted, text[m.end():]
    return [*out, (label, text.strip())]


def _from_the_ayat_named(text: str, named: list[str]) -> str:
    """``text`` with its ayat counted from the first one the lead-in names, where the copy prints
    others: "Pasal 27 Ayat (3)" prints "(1) Setiap warga negara ...", "Pasal 13 ayat (2)" prints (3) and
    (4) (BPK's Perubahan Kedua and Pertama; the MPR's consolidated text has the numbers named)."""
    printed = [f"({x})" for x in AYAT_LABEL.findall(text)]
    if not named or not printed or set(printed) & set(named) or not text.startswith(printed[0]):
        return text
    count = itertools.count(int(re.search(r"\d+", named[0])[0]))
    return AYAT_LABEL.sub(lambda _: f"({next(count)})", text)


def _mpr_part(item: str, content: str) -> list[NewPasal]:
    """The pasal of a part the lead-in names ("Aturan Tambahan Pasal I dan II"), numbered as named: the copy
    heads the second one "Pasal III". None when it does not print as many as named."""
    named = MPR_PART.fullmatch(item)
    if not named:
        return []
    part = " ".join(named[1].split())
    numbers = re.findall(r"\b[IVXLC]+\b", named[2])
    after = content.partition(part.upper())[2]
    printed = re.split(r"\bPasal\s+[IVXLC]+\s+", MPR_END.split(after)[0])[1:]
    if len(printed) != len(numbers):
        return []
    return [NewPasal(f"{num} ({part})", "diubah", text.strip(), lines(text.strip()))
            for num, text in zip(numbers, printed, strict=True)]


def _mpr_renumbered(item: str) -> list[NewPasal]:
    """The pasal and ayat that only get another number: "Pasal 25E ... menjadi Pasal 25A"."""
    if not re.match(r"[Pp]engubahan\s+penomoran\b", item):
        return []
    out = []
    for old, old_rest, new, new_rest in MPR_RENUMBERED.findall(item):
        before, after = ([f"({n})" for n in re.findall(r"\((\d+)\)", rest)] for rest in (old_rest, new_rest))
        if len(before) == len(after) and (before or old != new):
            out.append(NewPasal(old, "dinomori", ayat=before,
                                renumbered=dict(zip(before, after, strict=True)) if before else {old: new}))
    return out


def _mpr(text: str) -> list[Instruction]:
    """The MPR's amendments of the UUD 1945: the lead-in names the pasal it changes or adds, by
    ayat where only some change, and the BAB headings; then the changed pasal follow, each with
    only the ayat named (2026-11-28: Perubahan Ketiga, "Pasal 1 Ayat (2) dan (3)": "Pasal 1 (2)
    Kedaulatan ... (3) Negara ..."). Every pasal heading after the lead-in is a changed pasal;
    one the lead-in does not name changes the ayat printed. Whether a pasal is new depends on the
    text before, so all are "diubah" here (``history.py`` tells them apart)."""
    lead = MPR_LEAD.search(text)
    if not lead:
        return []
    end = MPR_END.search(text, lead.end())
    content = text[lead.end(): end.start() if end else len(text)]
    named: dict[str, list[str]] = {}
    others: list[str] = []
    for item in re.split(r";|,\s*(?=(?:dan\s+)?(?:[Pp]asal\s*\d|(?:Bab|BAB|Aturan)\b))", lead[1]):
        item = re.sub(r"^\s*(?:dan\s+)?", "", item).strip()
        if m := re.fullmatch(r"[Pp]asal\s*(\d+)\s?([A-Z]?)\b(.*)", item):       # "Pasal 23 D", "Pasal19", "pasal 28G"
            named[m[1] + m[2]] = [f"({x})" for x in re.findall(r"\((\d+[a-z]?)\)", m[3])]
        elif item:
            others.append(item)
    misread = {x for x in _headings(content) if x not in named and any(re.fullmatch(_ocr(n), x) for n in named)}
    targets = [x for x in dict.fromkeys([*_headings(content), *named]) if x not in misread]       # "Pasal 281" is 28I
    found = _split_pasal(content, [(x, "diubah") for x in targets])
    for p in found:
        p.text = _from_the_ayat_named(p.text, named.get(p.num, []))
        printed = [f"({x})" for x in AYAT_LABEL.findall(p.text)]
        if p.num not in MPR_WHOLE:         # one printed from a later ayat than (1) is a change of some
            _narrow(p, printed if p.num not in named or printed[:1] > ["(1)"] else named[p.num])
    got = {p.num for p in found}
    out = [Instruction(1, lead[0], found + [NewPasal(x, "diubah") for x in targets if x not in got])]
    out[0].headings = [NewHeading("bab", num, "diubah" if first else "dihapus", title, first)
                       for num, title, first in (m.groups() for m in MPR_BAB.finditer(content))]
    printed_bab = {heading.num for heading in out[0].headings}
    for item in others + [m[0].strip() for m in MPR_OTHER.finditer(text[: lead.start()])]:
        if (m := re.search(r"\bBab\s+([IVXLC]+[A-Z]?)\b", item)) and m[1] in printed_bab:
            continue
        if parts := _mpr_part(item, text[lead.end():]):
            out[0].pasal += parts
            continue
        if renumbered := _mpr_renumbered(item):
            out.append(Instruction(len(out) + 1, item, renumbered))
            continue
        heading = bool(re.match(r"(?:Bab|BAB)\b|[Pp]enghapusan\s+judul", item))
        out.append(Instruction(len(out) + 1, item, affects_wording=not heading))
    return out


# "38. BAB XI dihapus.", "Bagian Ketiga BAB VII dihapus.", "Ketentuan Bagian Kedua dihapus.": the unit and
# all it holds, not its heading ("Judul Bagian Kesatu Bab XII dihapus").
UNIT_DELETED = re.compile(r"(?:\d+\.\s*)?(?:Ketentuan\s+)?((?:(?:BAB|Bab|Bagian|Paragraf)\s+\w+(?:\s+[Bb]elas)?\s+)+)"
                          r"di\s?hapus\.?")
_UNIT_NAME = re.compile(r"(BAB|Bagian|Paragraf)\s+(\w+(?:\s+belas)?)", re.IGNORECASE)
_UNIT_LINE = {"CHAPTER": "bab", "PART": "bagian", "SUBPART": "paragraf"}
_LEVELS = ("bab", "bagian", "paragraf")


def _units(bluebell: str) -> list[tuple[str, dict[str, str]]]:
    """Each pasal of a stored text's body with the BAB, Bagian and Paragraf it stands in."""
    out: list[tuple[str, dict[str, str]]] = []
    here: dict[str, str] = {}
    for line in bluebell.split("\nATTACHMENT")[0].splitlines():
        if m := re.match(r"\s*(CHAPTER|PART|SUBPART)\s+(.*?)\s*-", line):
            level = _UNIT_LINE[m[1]]
            here = {k: v for k, v in here.items() if _LEVELS.index(k) < _LEVELS.index(level)} | {level: m[2].lower()}
        elif m := re.match(r"\s*ART\s+(\S+)\s+-", line):
            out.append((_unescape(m[1]), here))
    return out


def _named(deleted: str) -> dict[str, str]:
    return {level.lower(): name.lower() for level, name in _UNIT_NAME.findall(deleted)}


def delete_units(found: list[Instruction], base: str) -> list[Instruction]:
    """``found`` with the pasal of each BAB, Bagian or Paragraf an instruction deletes whole, from the
    text ``base`` it changes. A Bagian named without its BAB is the one between the pasal of the
    instructions beside it (UU 39/2007, instruction 46). A pasal that another instruction names is left
    to that one; where the next one deletes a pasal by name, only the heading was left to delete
    ("BAB V dihapus. Pasal 37 dihapus.": UU 8/2015)."""
    units = {k: _named(m[1]) for k, ins in enumerate(found)
             if not ins.pasal and (m := UNIT_DELETED.fullmatch(ins.header))}
    pasal_in = _units(base) if units else []
    by_name = {p.num for ins in found for p in ins.pasal}
    for k, unit in units.items():
        before = next((p for i in reversed(found[:k]) for p in reversed(i.pasal)), None)
        after = next((p for i in found[k + 1:] for p in i.pasal), None)
        inside = [num for num, here in pasal_in if all(here.get(level) == name for level, name in unit.items())]
        if "bab" not in unit:
            inside = [num for num in inside if (not before or pasal_order(before.num) < pasal_order(num))
                      and (not after or pasal_order(num) < pasal_order(after.num))]
        found[k].pasal = [NewPasal(num, "dihapus") for num in inside if num not in by_name]
        found[k].affects_wording = bool(found[k].pasal) or not (
            inside or any(p and p.kind == "dihapus" for p in (before, after)))
    return found
