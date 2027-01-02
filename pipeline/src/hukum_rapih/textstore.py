"""The text of every PDF that the dharmasastra archive keeps for the types we import, read once
and kept in ``data/sources/text`` (decision 0033), so a parser change reads stored pages instead
of downloading and OCR'ing every PDF again.

The layout follows the archive's own (``sources/dharmasastra.py``): its mapping
``data/mapping/<jenis>/<tahun>/<id>.yaml`` has its text here as ``<jenis>/<tahun>/<id>.txt``,
with ``<id>.yaml`` beside it.

- ``<id>.txt``: every printed line of every page as ``pdf/extract.read_pages`` reads it, one per
  line, each page closed by a line holding only a form feed (pdftotext also ends pages with
  one). Header and footer rows of scanned pages stay in; the ``.yaml`` names them, so
  ``load`` gives the parser exactly what ``page_lines`` gives it from the PDF.
- ``<id>.yaml`` (``StoredText``): where the file came from, how it was read, how good its text
  looks and the verdict, ``ok``, ``poor``, ``bad``, ``map`` (mostly map sheets, whose labels are
  not judged) or ``failed`` (no ``.txt``). ``poor`` and ``bad`` files are the ones to read again
  by other means (``textstore_report.py`` lists them).

How good a text looks is the share of its words that our typed texts (``ocr_rules/lexicon.txt``)
or Hunspell's Indonesian and English dictionaries know. Measured on the text layers of 63 PDFs
of every type and decade (2026-12-10): 55 scored 0.95 or more, 2 under ``POOR``; each page under
``PAGE_KNOWN`` (in 3 files) was a Lampiran table read as fragments, a rotated one among them.

A file is read in a child process with a time limit (``FILE_MINUTES``), so one huge scan cannot
use up a run; it is then stored as failed and read again only when asked (``retry_failed``).
"""

from __future__ import annotations

import datetime
import functools
import hashlib
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Literal, NamedTuple
from urllib.parse import unquote

import httpx
import yaml
from pydantic import BaseModel, Field

from . import USER_AGENT
from .pdf.extract import EXTRACT_VERSION, Page, note_pages, ocr_engine, read_pages
from .pdf.ocr_cache import OCR_CACHE_VERSION, file_sha256
from .pdf.ocr_fix import broken_text_layers, dictionary_words, lexicon, map_lookalikes
from .pdf.paragraphs import lines_apart, stored_paragraphs, with_paragraphs
from .pdf.tables import stored_tables, with_tables
from .sources import dharmasastra
from .sources.dharmasastra import Mapping
from .yamlio import load_yaml

JENIS = ("uu", "perppu", "pp", "perpres")   # decision 0032: kept in this repository
# Perda are kept in the repository hukum-rapih-perda and read only when asked for (decision 0085)
READABLE = (*JENIS, "perda")
PAGE_END = "\f"
FILE_MINUTES = 30
OPENING_CHARS = 4000   # of a text, in which a law prints its number and its Menimbang
MIN_WORDS = 20        # a page with fewer words is not judged (a signature page, a cover)
PAGE_KNOWN = 0.7      # a page below this is listed in ``low_pages``
# An OCR'd page below this is listed in ``doubtful_pages``, whatever the verdict: a worn typescript
# at 0.81 (Perda Kab. Kebumen 1/1977) has a wrong word in most lines (decision 0085)
OCR_KNOWN = 0.9
POOR = 0.9            # a file below this is poor
BAD = 0.7             # ... and below this bad
DOWNLOAD_TRIES = 3
STOP_AFTER = 5        # downloads failed in a row: archive.org is down, stop the run
WORD = re.compile(r"[^\W\d_]{2,}")
# Hunspell's dictionaries for pages in another language, read right but unknown to Indonesian and
# English ones: Dutch in colonial-era texts (perppu_5_1964 page 12, a tariff list), the others in
# treaties a law ratifies (perpres_30_2026_2: the International Coffee Agreement in Portuguese)
LANGUAGES = {"nl": "nl_NL", "pt": "pt_PT,pt_BR", "fr": "fr_FR", "es": "es_ES", "de": "de_DE",
             "cs": "cs_CZ"}    # perpres_67_2022_2: an air services agreement in Czech
# A language's dictionary must know this share of a page's words on its own: Czech's accepts
# many fragments of Indonesian place names ("kec", "web"; perpres_18_2020_4, a table of districts)
OWN_KNOWN = 0.5
# Hunspell has no Chinese: a page mostly in Han characters is Chinese by its script
# (perpres_18_2019_3, a maritime convention); its words count as known
SCRIPTS = {"zh": re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")}
# A map sheet's text is its labels: grid codes ("La-031"), coordinates ("110° 22' 40\" BT"), place
# names. A page holding MAP_MARKS of these marks whose words are too few to judge or under
# PAGE_KNOWN is a map; its words are left out of the share (102 of the 112 bad Perpres, 2026-12-10:
# border-area spatial plans). A boundary article in prose is mostly known words and stays judged.
MAP_MARK = re.compile(r"\b(?:BT|BB|LU|LS)\b|LEMBAR\s*:|INDEKS PETA|SUMBER PETA|(?i:\bskala\s*1\s*:)")
MAP_MARKS = 2
MAP_SHARE = 0.5       # a file whose pages with text are at least this share maps is a map
# An abbreviation printed in capitals ("MFN", "KBLI", "PLTU") counts as known: tariff schedules and
# tables are full of them, and OCR seldom misreads a word into 2 to 4 capitals (decision 0036)
ABBREVIATION = re.compile(r"\b[A-Z]{2,4}\b")
# 2: pages in LANGUAGES; 3: cs, SCRIPTS and maps; 4: numbers, look-alike letters, ABBREVIATION.
# A text judged by an older version is judged again
JUDGE_VERSION = 4
Verdict = Literal["ok", "poor", "bad", "map", "failed"]


class Ocr(BaseModel):
    engine: str
    version: int                                    # OCR_CACHE_VERSION of the call
    pages: list[int]                                # read with our OCR, counted from 1
    head_cut: list[int] = Field(default_factory=list)   # pages whose header edges.py took off
    edge_rows: dict[int, list[int]] = Field(default_factory=dict)   # page -> header/footer rows, from 0


class Quality(BaseModel):
    words: int
    known: float                                    # share of words that are known
    low_pages: list[int] = Field(default_factory=list)     # pages below PAGE_KNOWN
    doubtful_pages: list[int] = Field(default_factory=list)   # OCR'd pages below OCR_KNOWN
    blank_pages: list[int] = Field(default_factory=list)   # a picture and no text read
    maps: list[int] = Field(default_factory=list)          # map sheets, not judged
    languages: dict[str, list[int]] = Field(default_factory=dict)   # language -> pages in it


class Checked(BaseModel):
    """Pages a model compared with their picture (decision 0034): ``same``, read right as they
    are (a table of medicine names the dictionaries do not know), ``read``, its rows stored instead of
    what OCR gave, or ``unreadable`` in the picture too. The words of the first two count as
    known; none of them is queued again."""

    by: str                                         # who compared them, as the answer names it
    on: str                                         # when the answer was applied
    same: list[int] = Field(default_factory=list)   # counted from 1
    read: list[int] = Field(default_factory=list)
    unreadable: list[int] = Field(default_factory=list)
    edge_rows: dict[int, list[int]] = Field(default_factory=dict)   # read page -> header/footer rows

    def pages(self) -> set[int]:
        """The pages whose text a model vouches for."""
        return {*self.same, *self.read}


class StoredText(BaseModel):
    id: str
    jenis: str
    tahun: str
    archive_url: str | None = None                  # None: a record's file the archive lacks
    bpk_url: str
    sha256: str                                     # of the file read
    bpk_sha256: str | None = None                   # BPK's file, when the archive repaired it
    # a repaired copy: BPK's own file was read from the Hugging Face mirror ("mirror", sha256 is
    # then bpk_sha256), or the mirror lacks it and the repaired copy was read ("missing")
    original: Literal["mirror", "missing"] | None = None
    extract_version: int
    judge_version: int = 1                          # JUDGE_VERSION of the verdict
    read_on: str
    pages: int = 0
    # page of the PDF that holds two printed side by side -> row, from 0, the second starts at
    sheets: dict[int, int] | None = None
    ocr: Ocr | None = None
    quality: Quality | None = None
    checked: Checked | None = None
    verdict: Verdict
    problems: list[str] = Field(default_factory=list)


class Read(BaseModel):
    """What the child process returns."""

    pages: list[dict]
    pictures: list[int]                             # pages holding an image, from 0
    stats: dict


# ---- the text file ------------------------------------------------------------------------

def dump(pages: list[Page]) -> str:
    """The ``.txt`` of ``pages``. A row holding a line break or form feed cannot be stored."""
    out = []
    for n, page in enumerate(pages, 1):
        for row in page.rows:
            if "\n" in row or PAGE_END in row:
                raise ValueError(f"page {n}: a line holds a line break or form feed")
            out.append(row + "\n")
        out.append(PAGE_END + "\n")
    return "".join(out)


def parse(text: str) -> list[list[str]]:
    """The rows of each page of a ``.txt``."""
    chunks = text.split(PAGE_END + "\n")
    return [chunk.split("\n")[:-1] for chunk in chunks[:-1]]


def paths(root: Path, jenis: str, tahun: str, id_: str) -> tuple[Path, Path]:
    folder = root / jenis / tahun
    return folder / f"{id_}.txt", folder / f"{id_}.yaml"


def store_dir() -> Path | None:
    """``$HUKUM_RAPIH_TEXT_STORE`` (``off`` or empty: none), else the repository's
    ``data/sources/text``; the parser reads stored pages from here (``stored_lines``)."""
    value = os.environ.get("HUKUM_RAPIH_TEXT_STORE")
    if value is None:
        return Path(__file__).resolve().parents[3] / "data" / "sources" / "text"
    return None if value.strip().lower() in ("", "off") else Path(value)


def current(s: StoredText) -> bool:
    """Read by this extraction and, for scans, this OCR call and engine: what ``page_lines``
    would give now. A file listed as having a broken text layer is current once OCR read it all."""
    broken = s.sha256 in broken_text_layers() and (s.ocr is None or len(s.ocr.pages) < s.pages)
    return (s.verdict != "failed" and s.extract_version == EXTRACT_VERSION and not broken
            and (s.ocr is None or (s.ocr.version == OCR_CACHE_VERSION and s.ocr.engine == ocr_engine())))


@functools.cache
def _current_texts(root: Path) -> tuple[tuple[StoredText, Path], ...]:
    """Every current stored text, with its ``.yaml``."""
    texts = ((StoredText.model_validate(load_yaml(meta.read_text())), meta)
             for meta in sorted(root.glob("*/*/*.yaml")))
    return tuple((s, meta) for s, meta in texts if current(s))


@functools.cache
def _by_sha256(root: Path) -> dict[str, Path]:
    """sha256 of the file read -> its ``.yaml``, for every current stored text."""
    return {s.sha256: meta for s, meta in _current_texts(root)}


@functools.cache
def _repaired(root: Path) -> dict[str, str]:
    """BPK's sha256 -> the sha256 of the archive's repaired copy read in its place, when the
    mirror lacks BPK's own file (``original: missing``)."""
    return {s.bpk_sha256: s.sha256 for s, _ in _current_texts(root) if s.original == "missing"}


@functools.cache
def _originals(root: Path) -> dict[str, str]:
    """archive.org URL of a repaired copy -> the sha256 of BPK's own file, read in its place
    (``original: mirror``)."""
    return {s.archive_url: s.sha256 for s, _ in _current_texts(root) if s.original == "mirror" and s.archive_url}


class StoredPdf(NamedTuple):
    """A PDF known only by its sha256, whose current text the store holds (``stored_pdf``): the
    parser reads its pages from the store, so it is converted without its bytes."""

    sha256: str


def stored_meta(sha256: str) -> Path | None:
    root = store_dir()
    return _by_sha256(root).get(sha256) if root and root.is_dir() else None


def stored_pdf(sha256: str | None) -> StoredPdf | None:
    """The PDF of these bytes as a ``StoredPdf``, when the store holds its current text, else
    the archive's repaired copy of them that the store read because the mirror lacks BPK's own
    file: the same document in other bytes (2026-12-18: UU 1/2021's English annex)."""
    root = store_dir()
    if not sha256 or not root or not root.is_dir():
        return None
    if sha256 in _by_sha256(root):
        return StoredPdf(sha256)
    copy = _repaired(root).get(sha256)
    return StoredPdf(copy) if copy else None


def stored_original(copy_url: str | None) -> StoredPdf | None:
    """BPK's own file, when the store holds its text and a record holds the bytes of the
    archive's repaired copy at ``copy_url``: the same document in other bytes (2026-12-24:
    PP 28/1949, one of 336 laws the reparse skipped)."""
    root = store_dir()
    if not copy_url or not root or not root.is_dir():
        return None
    own = _originals(root).get(copy_url)
    return StoredPdf(own) if own else None


def stored_body(bundle_url: str, number: str, year: int) -> StoredPdf | None:
    """The law's own text among the files of the zip BPK lists at ``bundle_url``: the one whose
    text opens with the law's number and goes on to its Menimbang (2026-12-24: Perpres 54/2010,
    one of 55 files). None when no file or several do."""
    root = store_dir()
    if not root or not root.is_dir():
        return None
    opens = re.compile(rf"\A(?:(?!^\s*LAMPIRAN).)*?NOMOR\s+{re.escape(number)}\s+TAHUN\s+{year}\b.*?^\s*Menimbang",
                       re.DOTALL | re.MULTILINE)
    bodies = [s for s, meta in _current_texts(root)
              if unquote(s.bpk_url) == unquote(bundle_url) and s.verdict != "failed"
              and opens.search(meta.with_suffix(".txt").read_text()[:OPENING_CHARS])]
    return StoredPdf(bodies[0].sha256) if len(bodies) == 1 else None


def sha256_of(pdf: Path | StoredPdf) -> str:
    return pdf.sha256 if isinstance(pdf, StoredPdf) else file_sha256(pdf)


def stored_lines(pdf: Path | StoredPdf, stats: dict) -> list[list[str]] | None:
    """``page_lines(pdf, stats)`` from the store, without reading the PDF's pages again, when the
    store holds a current text of these exact bytes; else None (never for a ``StoredPdf``)."""
    meta = stored_meta(sha256_of(pdf))
    return lines_of(meta, stats) if meta else None


def lines_of(meta: Path, stats: dict) -> list[list[str]]:
    """The stored text whose ``.yaml`` is ``meta`` as the parser takes it from ``page_lines``:
    the lines of each page, and in ``stats`` what ``clean_lines`` and the parser's warnings read
    (added to what earlier files of the same law put there)."""
    stored, pages = stored_pages(meta)
    scanned = sum(p.ocr for p in pages)
    stats["ocr_pages"] = stats.get("ocr_pages", 0) + scanned
    # every OCR'd page comes from the store, as it would from the OCR cache
    stats["ocr_cached"] = stats.get("ocr_cached", 0) + scanned
    if stored.ocr:
        stats["ocr_engine"] = stored.ocr.engine
    # data/sources/tables (S44) and data/sources/paragraphs (S56) beside data/sources/text
    file = (stored.jenis, stored.tahun, stored.id, stored.sha256)
    tables = stored_tables(meta.parents[3] / "tables", *file)
    paragraphs = stored_paragraphs(meta.parents[3] / "paragraphs", *file)
    return lines_apart(note_pages(with_tables(with_paragraphs(pages, paragraphs, tables), tables), stats))


def stored_pages(meta: Path) -> tuple[StoredText, list[Page]]:
    """The stored text whose ``.yaml`` is ``meta``, and its pages with their header and footer
    rows; a page a model read (``Checked.read``) is not OCR's."""
    stored = StoredText.model_validate(load_yaml(meta.read_text()))
    ocr, checked = stored.ocr, stored.checked
    read = set(checked.read) if checked else set()

    def page(n: int, rows: list[str]) -> Page:
        if n in read:
            return Page(tuple(rows), frozenset(checked.edge_rows.get(n, ())), ocr=False)
        return Page(tuple(rows), frozenset(ocr.edge_rows.get(n, ())) if ocr else frozenset(),
                    ocr=bool(ocr) and n in ocr.pages, head_cut=bool(ocr) and n in ocr.head_cut,
                    second=(stored.sheets or {}).get(n, 0))

    rows = parse(meta.with_suffix(".txt").read_text())
    return stored, [page(n, r) for n, r in enumerate(rows, 1)]


# ---- how good the text looks --------------------------------------------------------------

def known_words(words: set[str]) -> set[str]:
    """The ``words`` (lower case) our typed texts or Hunspell know. Without Hunspell every
    verdict would be wrong, so it is required."""
    lex = lexicon()
    rest = {w for w in words if w not in lex}
    ok = dictionary_words(rest)
    if ok is None:
        raise RuntimeError("Hunspell with the id_ID and en_US dictionaries is needed to judge texts")
    return (words - rest) | ok


def judge(pages: list[Page], pictures: set[int], checked: set[int]) -> tuple[Quality, Verdict, list[str]]:
    """How good the text of ``pages`` looks; ``pictures``: pages holding an image (from 0);
    ``checked``: pages a model compared with their picture (from 1), whose words all count."""
    texts = [" ".join(p.lines) for p in pages]
    # as the parser reads OCR'd pages (ocr_fix.fix_lines): "Penıngkatan" is "Peningkatan"
    words = [[(map_lookalikes(w) if p.ocr else w).lower() for w in WORD.findall(text)]
             for p, text in zip(pages, texts, strict=True)]
    plain = known_words({w for ws in words for w in ws})
    known = plain | {a.lower() for t in texts for a in ABBREVIATION.findall(t)}
    hits = [len(ws) if n in checked else sum(w in known for w in ws) for n, ws in enumerate(words, 1)]
    # a map sheet's labels are abbreviations too ("KEC", "BT"): it is told by the words alone
    plain_hits = [sum(w in plain for w in ws) for ws in words]
    script = {n: lang for n, p in enumerate(pages, 1) if n not in checked and (lang := in_script(p.lines))}
    for n in script:
        hits[n - 1] = len(words[n - 1])
    maps = [n for n, p in enumerate(pages, 1)
            if n not in checked and is_map(p.lines, len(words[n - 1]), plain_hits[n - 1])]
    low = [n for n, ws in enumerate(words, 1)
           if n not in maps and len(ws) >= MIN_WORDS and hits[n - 1] / len(ws) < PAGE_KNOWN]
    foreign = in_languages({n: words[n - 1] for n in low}, known)
    for n, (_, hit) in foreign.items():
        hits[n - 1] = hit
    low = [n for n in low if n not in foreign]
    doubtful = [n for n, ws in enumerate(words, 1)
                if pages[n - 1].ocr and n not in maps and n not in foreign and len(ws) >= MIN_WORDS
                and hits[n - 1] / len(ws) < OCR_KNOWN]
    judged = [n for n in range(1, len(words) + 1) if n not in maps]
    total = sum(len(words[n - 1]) for n in judged)
    share = round(sum(hits[n - 1] for n in judged) / total, 3) if total else 0.0
    # a page of numbers (a pension table) is read; a picture with nothing read on it is not
    blank = [n + 1 for n in sorted(pictures) if n < len(pages) and not "".join(pages[n].lines).strip()
             and n + 1 not in checked]
    pages_in = {**{n: lang for n, (lang, _) in foreign.items()}, **script}
    languages = {lang: sorted(n for n, lg in pages_in.items() if lg == lang) for lang in [*LANGUAGES, *SCRIPTS]}
    quality = Quality(words=total, known=share, low_pages=low, doubtful_pages=doubtful,
                      blank_pages=blank, maps=maps,
                      languages={lang: ns for lang, ns in languages.items() if ns})
    mostly_maps = bool(maps) and len(maps) >= MAP_SHARE * sum(bool(ws) for ws in words)
    return quality, *_verdict(quality, mostly_maps)


def _verdict(q: Quality, mostly_maps: bool) -> tuple[Verdict, list[str]]:
    problems = []
    if not q.words and not mostly_maps:
        problems.append("no text read")
    elif q.words and q.known < POOR:
        problems.append(f"{q.known:.0%} of the words are known")
    problems += [f"page {n}: under {PAGE_KNOWN:.0%} of its words known" for n in q.low_pages]
    problems += [f"page {n}: a picture and no text" for n in q.blank_pages]
    verdict: Verdict = ("map" if mostly_maps else "bad" if not q.words or q.known < BAD
                        else "poor" if problems else "ok")
    return verdict, problems


def in_script(lines: list[str] | tuple[str, ...]) -> str | None:
    """The language of ``SCRIPTS`` whose characters are at least half the page's letters."""
    text = "".join(lines)
    letters = sum(c.isalpha() for c in text)
    return next((lang for lang, chars in SCRIPTS.items()
                 if letters and len(chars.findall(text)) * 2 >= letters), None)


def is_map(lines: list[str] | tuple[str, ...], words: int, hits: int) -> bool:
    """A map sheet: ``MAP_MARKS`` map marks, and too few words to judge or under ``PAGE_KNOWN``
    of them (``hits``) known."""
    marks = sum(len(MAP_MARK.findall(line)) for line in lines)
    return marks >= MAP_MARKS and (words < MIN_WORDS or hits / words < PAGE_KNOWN)


def in_languages(pages: dict[int, list[str]], known: set[str]) -> dict[int, tuple[str, int]]:
    """Page -> (language, words known) for each of ``pages`` (number -> its words, lower case)
    whose words ``known`` and the dictionary of one of ``LANGUAGES`` together know at
    ``PAGE_KNOWN``, that dictionary alone knowing ``OWN_KNOWN`` of them: the language that knows
    most of them (Spanish and Portuguese share many)."""
    if not pages:
        return {}
    every = {w for ws in pages.values() for w in ws}
    out: dict[int, tuple[str, int]] = {}
    for lang, dictionaries in LANGUAGES.items():
        ok = dictionary_words(every, dictionaries)
        if ok is None:
            raise RuntimeError(f"Hunspell's {dictionaries} dictionary is needed to judge texts")
        for n, ws in pages.items():
            hit = sum(w in known or w in ok for w in ws)
            own = sum(w in ok for w in ws)
            if hit / len(ws) >= PAGE_KNOWN and own / len(ws) >= OWN_KNOWN and hit > out.get(n, ("", 0))[1]:
                out[n] = (lang, hit)
    return out


# ---- reading one file ---------------------------------------------------------------------

def _child(pdf: str, out: str) -> None:
    """``python -m hukum_rapih.textstore <pdf> <out.json>``: read the PDF, or the PDF of a Word
    file, and write a ``Read``."""
    import pymupdf

    from .pdf.word import is_word, to_pdf

    if is_word(Path(pdf)):
        pdf = str(to_pdf(Path(pdf), Path(out).parent))
    stats: dict = {}
    pages = read_pages(Path(pdf), stats)
    with pymupdf.open(pdf) as doc:
        pictures = [p.number for p in doc if p.get_images()]
    stats = {k: v for k, v in stats.items() if k in ("ocr_engine", "ocr_missing", "ocr_fallback")}
    Path(out).write_text(Read(pages=[{"rows": p.rows, "gone": sorted(p.gone), "ocr": p.ocr,
                                      "head_cut": p.head_cut, "second": p.second} for p in pages],
                              pictures=pictures, stats=stats).model_dump_json())


def extract(pdf: Path, minutes: float = FILE_MINUTES) -> Read:
    """Read ``pdf`` in a child process; ``TimeoutError`` after ``minutes`` (the child and its
    OCR workers are stopped), ``RuntimeError`` when it fails."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "read.json"
        child = subprocess.Popen([sys.executable, "-m", "hukum_rapih.textstore", str(pdf), str(out)],
                                 stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True,
                                 start_new_session=True)   # its own group, to stop its OCR workers too
        try:
            _, err = child.communicate(timeout=minutes * 60)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGKILL)
            child.wait()
            raise TimeoutError(f"not read in {minutes:g} min") from None
        if child.returncode or not out.exists():
            last = (err or "").strip().splitlines()[-1:] or [f"exit {child.returncode}"]
            raise RuntimeError(last[0][:200])
        return Read.model_validate_json(out.read_text())


def original(m: Mapping, to: Path, data_dir: Path) -> bool:
    """For a copy the archive repaired: BPK's own file into ``to`` from the Hugging Face mirror
    (``data/sources/mirrors/id_reg.json``), when the mirror has it with the archive's
    ``bpk_sha256``. Our records hold BPK's bytes, so its text is the one the parser meets."""
    import zipfile

    from remotezip import RemoteZipError

    from .sources.peraturan_bpk import from_mirror

    try:
        got = from_mirror(m.bpk_filename, data_dir)
    except (OSError, RemoteZipError, zipfile.BadZipFile, KeyError):   # network, or not in the zip
        return False
    if got is None or hashlib.sha256(got[0]).hexdigest() != m.bpk_sha256:
        return False
    to.write_bytes(got[0])
    return True


def download(client: httpx.Client, m: Mapping, to: Path) -> None:
    """The archive.org copy into ``to``, its sha256 checked; ``httpx.HTTPError`` or
    ``ValueError`` after ``DOWNLOAD_TRIES``."""
    for attempt in range(1, DOWNLOAD_TRIES + 1):
        try:
            h = hashlib.sha256()
            with client.stream("GET", m.archive_url) as r, open(to, "wb") as f:
                r.raise_for_status()
                for block in r.iter_bytes(1 << 20):
                    h.update(block)
                    f.write(block)
            if h.hexdigest() != m.sha256:
                raise ValueError(f"sha256 {h.hexdigest()[:12]}… is not the mapping's")
            return
        except (httpx.HTTPError, ValueError):
            if attempt == DOWNLOAD_TRIES:
                raise
            time.sleep(10 * attempt)


def store(root: Path, m: Mapping, read: Read | Exception,
          original: Literal["mirror", "missing"] | None = None) -> StoredText:
    """Write the ``.txt`` and ``.yaml`` of ``m`` from what reading it gave; ``original``: which
    file of a repaired copy was read (``StoredText.original``)."""
    base = {"id": m.id, "jenis": m.jenis, "tahun": m.tahun, "archive_url": m.archive_url or None,
            "bpk_url": m.bpk_url, "sha256": m.bpk_sha256 if original == "mirror" else m.sha256,
            "bpk_sha256": m.bpk_sha256, "original": original,
            "extract_version": EXTRACT_VERSION, "judge_version": JUDGE_VERSION,
            "read_on": datetime.date.today().isoformat()}
    txt, meta = paths(root, m.jenis, m.tahun, m.id)
    before = stored_pages(meta) if txt.exists() else None
    stored, text = (_failed(base, read), None) if isinstance(read, Exception) else _judged(base, read, before)
    meta.parent.mkdir(parents=True, exist_ok=True)
    if text is None:
        txt.unlink(missing_ok=True)
    else:
        txt.write_text(text)
    _write(meta, stored)
    return stored


def _write(meta: Path, stored: StoredText) -> None:
    meta.write_text(yaml.safe_dump(stored.model_dump(exclude_none=True), sort_keys=False,
                                   allow_unicode=True, width=100, default_flow_style=None))


def store_judged(meta: Path, stored: StoredText, pages: list[Page]) -> StoredText:
    """Write ``pages`` again as the text of ``stored``, judged anew: after a model's answer set
    its ``checked`` (decision 0034), or by a newer ``JUDGE_VERSION``. Pages that held a picture
    and no text are taken to hold it still."""
    pictures = {n - 1 for n in stored.quality.blank_pages} if stored.quality else set()
    quality, verdict, problems = judge(pages, pictures, stored.checked.pages() if stored.checked else set())
    kept = [p for p in stored.problems if p.startswith("read with ")]   # an OCR fallback
    new = stored.model_copy(update={"quality": quality, "verdict": verdict, "problems": problems + kept,
                                    "judge_version": JUDGE_VERSION})
    meta.with_suffix(".txt").write_text(dump(pages))
    _write(meta, new)
    return new


def _failed(base: dict, error: Exception) -> StoredText:
    return StoredText(**base, verdict="failed", problems=[f"{type(error).__name__}: {error}"])


def _judged(base: dict, read: Read, before: tuple[StoredText, list[Page]] | None) -> tuple[StoredText, str | None]:
    """The record of a file that was read, and its text; failed when the text cannot be stored.
    ``before``: the text stored for the file until now, whose checked pages are kept (``_carry``)."""
    pages = [Page(tuple(p["rows"]), frozenset(p["gone"]), p["ocr"], p["head_cut"], p.get("second", 0)) for p in read.pages]
    pages, checked = _carry(before, base["sha256"], pages)
    try:
        text = dump(pages)
    except ValueError as e:
        return _failed(base, e), None
    quality, verdict, problems = judge(pages, set(read.pictures), checked.pages() if checked else set())
    ocr = _ocr(pages, read.stats.get("ocr_engine", ""))
    if ocr and (fallback := read.stats.get("ocr_fallback")):
        problems.append(f"read with {ocr.engine}: {fallback}")
    return StoredText(**base, pages=len(pages), sheets={n: p.second for n, p in enumerate(pages, 1) if p.second} or None, ocr=ocr, quality=quality, checked=checked,
                      verdict=verdict, problems=problems), text


def _carry(before: tuple[StoredText, list[Page]] | None, sha256: str,
           pages: list[Page]) -> tuple[list[Page], Checked | None]:
    """What a model checked on an earlier reading of the same bytes, kept on this one: the
    pages it read, and the pages it found right while they still read the same."""
    if before is None or before[0].checked is None or before[0].sha256 != sha256 or len(before[1]) != len(pages):
        return pages, None
    was, old = before[0].checked, before[1]
    pages = [old[n - 1] if n in was.read else p for n, p in enumerate(pages, 1)]
    def kept(ns: list[int]) -> list[int]:
        return [n for n in ns if pages[n - 1].rows == old[n - 1].rows]

    return pages, was.model_copy(update={"same": kept(was.same), "unreadable": kept(was.unreadable)})


def _ocr(pages: list[Page], engine: str) -> Ocr | None:
    """Which pages our OCR read, and the header and footer rows edges.py found on them."""
    scanned = [n for n, p in enumerate(pages, 1) if p.ocr]
    if not scanned:
        return None
    return Ocr(engine=engine, version=OCR_CACHE_VERSION, pages=scanned,
               head_cut=[n for n, p in enumerate(pages, 1) if p.head_cut],
               edge_rows={n: sorted(p.gone) for n, p in enumerate(pages, 1) if p.gone and p.ocr})


# ---- the run ------------------------------------------------------------------------------

def rejudge(root: Path, jenis: tuple[str, ...]) -> int:
    """Judge again every text of ``jenis`` judged by an older ``JUDGE_VERSION``, from its stored
    pages (nothing is downloaded); how many."""
    count = 0
    for j in jenis:
        for meta in sorted((root / j).glob("*/*.yaml")):
            s = StoredText.model_validate(load_yaml(meta.read_text()))
            if s.verdict != "failed" and s.judge_version < JUDGE_VERSION:
                store_judged(meta, *stored_pages(meta))
                count += 1
    return count


def need_dictionaries() -> None:
    """Stop before any download when a dictionary the verdicts need is missing."""
    known_words({"dan"})
    for dictionaries in LANGUAGES.values():
        if dictionary_words({"de"}, dictionaries) is None:
            raise RuntimeError(f"Hunspell's {dictionaries} dictionary is needed to judge texts")


def stored_texts(root: Path) -> Iterator[StoredText]:
    for meta in sorted(root.glob("*/*/*.yaml")):
        yield StoredText.model_validate(load_yaml(meta.read_text()))


def due(m: Mapping, root: Path, retry_failed: bool) -> bool:
    """Not stored yet, stored from other bytes, by an older extraction or OCR call, or with an
    engine other than this run's (a fallback), a repaired copy whose original was not looked
    for, or failed and ``retry_failed``."""
    meta = paths(root, m.jenis, m.tahun, m.id)[1]
    if not meta.exists():
        return True
    s = StoredText.model_validate(load_yaml(meta.read_text()))
    if s.verdict == "failed":
        return retry_failed or s.extract_version < EXTRACT_VERSION
    if m.bpk_sha256 and s.original is None:     # a repaired copy, stored before the mirror was asked
        return True
    return s.sha256 != (m.bpk_sha256 if s.original == "mirror" else m.sha256) or not current(s)


def record_files(data_dir: Path, archived: list[Mapping], jenis: tuple[str, ...]) -> list[Mapping]:
    """Files of our records that the archive lacks but the Hugging Face mirror holds by name
    (most Perppu, 2026-12-10), as mappings with no archive copy: BPK's own file is read from
    the mirror (``original``). Ids follow the archive's (``perppu_10_1960``, ``_2`` for a
    regulation's second file in BPK's order); an id the archive uses is left to the archive."""
    import json

    from .yamlio import load_yaml as read

    index = data_dir / "sources" / "mirrors" / "id_reg.json"
    mirror = json.loads(index.read_text())["files"] if index.exists() else {}
    shas = {m.sha256 for m in archived} | {m.bpk_sha256 for m in archived if m.bpk_sha256}
    ids = {m.id for m in archived}
    out = []
    for j in jenis:
        for path in sorted((data_dir / "peraturan" / j).glob("*/*/*.yaml")):
            rec = read(path.read_text())
            for n, f in enumerate((rec.get("bpk") or {}).get("files") or [], 1):
                file_id = rec["id"] if n == 1 else f"{rec['id']}_{n}"
                sha = f.get("sha256")
                if sha and sha not in shas and file_id not in ids and f["filename"].replace(" ", "_") in mirror:
                    out.append(Mapping(file_id, j, str(rec["year"]), "", sha, f["url"], sha,
                                       int(f.get("bytes") or 0), f["filename"]))
    return out


def all_files(root: Path, jenis: tuple[str, ...]) -> list[Mapping]:
    """The archive's mappings and the records' files it lacks (``record_files``)."""
    archived = dharmasastra.read_all(dharmasastra.tarball())
    return archived + record_files(root.parents[1], archived, jenis)


def todo(mappings: list[Mapping], root: Path, jenis: tuple[str, ...], only: set[str],
         retry_failed: bool) -> list[Mapping]:
    """The mappings to read, newest year first within each type, in ``jenis`` order: the files named
    in ``only``, stored well or not, else those that are due."""
    picked = [m for m in mappings if m.jenis in jenis and (m.id in only if only else due(m, root, retry_failed))]
    return sorted(picked, key=lambda m: (jenis.index(m.jenis), -int(m.tahun) if m.tahun.isdigit() else 0, m.id))


def _read_and_delete(pdf: Path) -> Read | Exception:
    try:
        return extract(pdf)
    except (TimeoutError, RuntimeError) as e:
        return e
    finally:
        pdf.unlink(missing_ok=True)


def run(root: Path, jenis: tuple[str, ...] = JENIS, limit: int = 0, only: set[str] | None = None,
        retry_failed: bool = False) -> Iterator[str]:
    """Read and store the due files; one line per file (``ok``, ``FAIL``, ``skip``), ``STOP``
    when archive.org stops answering, ``done`` at the end."""
    need_dictionaries()
    if count := rejudge(root, jenis):
        yield f"rejudged {count} stored text(s)"
    mappings = all_files(root, jenis)
    due_now = todo(mappings, root, jenis, only or set(), retry_failed)
    yield f"due {len(due_now)} of {sum(m.jenis in jenis for m in mappings)} mapped file(s)"
    failed_downloads = 0
    timeout = httpx.Timeout(30, read=300)
    with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True, timeout=timeout) as client, \
            tempfile.TemporaryDirectory() as tmp:
        for m in due_now[:limit or None]:
            pdf = Path(tmp) / f"{m.id}.pdf"
            source = ("mirror" if original(m, pdf, root.parents[1]) else "missing") if m.bpk_sha256 else None
            try:
                if source != "mirror":
                    if not m.archive_url:
                        raise ValueError("not in the mirror now, and the archive has no copy")
                    download(client, m, pdf)
            except (httpx.HTTPError, ValueError) as e:
                failed_downloads += 1
                yield f"skip {m.id}: download: {type(e).__name__}: {str(e)[:120]}"
                if failed_downloads >= STOP_AFTER:
                    yield f"STOP {STOP_AFTER} downloads failed in a row"
                    return
                continue
            failed_downloads = 0
            read = _read_and_delete(pdf)
            if isinstance(read, Read) and read.stats.get("ocr_missing"):
                yield f"STOP no OCR on this runner: {read.stats['ocr_missing']}"
                return
            if only and isinstance(read, Exception) and paths(root, m.jenis, m.tahun, m.id)[0].exists():
                yield f"skip {m.id}: not read again, its stored text is kept: {type(read).__name__}: {str(read)[:120]}"
                continue
            s = store(root, m, read, source)
            q = f" {s.pages} pages, {s.quality.known:.3f} known" if s.quality else ""
            yield f"{'FAIL' if s.verdict == 'failed' else 'ok'} {m.id} {s.verdict}{q}" + \
                (f" ({'; '.join(s.problems)[:200]})" if s.problems else "")
    yield "done"


def mapped_counts(root: Path, jenis: tuple[str, ...] = JENIS) -> dict[str, int]:
    """Type -> files to read (``all_files``), in ``jenis`` order."""
    mappings = all_files(root, jenis)
    return {j: sum(m.jenis == j for m in mappings) for j in jenis}


if __name__ == "__main__":
    _child(*sys.argv[1:3])
