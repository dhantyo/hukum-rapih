"""peraturan.go.id: listing pages -> detail metadata -> PDF -> Bluebell text in data/.

Writes, per regulation (docs/NAMING.md):
    data/peraturan/<jenis>/<tahun>/<jenis>_<nomor>_<tahun>/<id>.yaml
    data/peraturan/<jenis>/<tahun>/<id>/<id>_<date>.txt         (when the PDF parses)
and a manifest line in data/sources/manifests/peraturan.go.id.jsonl. PDFs are not kept.
Already imported regulations are skipped, so runs resume. Nothing is uploaded to archive.org
(decision 0014).

``typed_pdfs`` (decision 0030): for laws whose BPK text was read with OCR, the site's PDFs of the
law through Indonesian proxies (proxies.py), read as one text in the order their names give when
each has a text layer.
"""

from __future__ import annotations

import html
import json
import re
import tempfile
import time
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, NamedTuple

import httpx

from .. import USER_AGENT
from ..akn.quotes import drop_quotes
from ..manifest import ManifestEntry, entry_for_file, manifest_path
from ..records import load_record, save_record
from .proxies import NotReached

if TYPE_CHECKING:
    from ..textstore import StoredPdf

BASE = "https://peraturan.go.id"
SOURCE = "peraturan.go.id"     # a text version's ``pdf_source`` for a PDF from here
BULAN = {b: i for i, b in enumerate(
    ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september",
     "oktober", "november", "desember"], start=1)}
STATUS = {"berlaku": "berlaku", "dicabut": "dicabut", "diubah": "diubah",
          "tidak berlaku": "tidak_berlaku"}
PDF_LINK = re.compile(r'href="(/files/[^"]+\.pdf)"', re.IGNORECASE)
JENIS_TITLE = {"uu": "Undang-Undang", "pp": "Peraturan Pemerintah",
               "perpres": "Peraturan Presiden", "perppu": "Peraturan Pemerintah Pengganti Undang-Undang"}


@dataclass
class Listing:
    detail: str   # "/id/uu-no-1-tahun-2026"
    pdf: str | None


class Client:
    """Polite client: identifiable, rate-limited, retries with backoff (the site is flaky)."""

    def __init__(self, delay: float = 2.0):
        self.delay = delay
        self.http = httpx.Client(headers={"User-Agent": USER_AGENT}, http2=False,
                                 timeout=httpx.Timeout(60, read=300), follow_redirects=True)
        self._last = 0.0

    def get(self, path: str, retries: int = 6) -> httpx.Response:
        for attempt in range(retries):
            wait = self.delay - (time.monotonic() - self._last)
            if wait > 0:
                time.sleep(wait)
            self._last = time.monotonic()
            try:
                r = self.http.get(BASE + path if path.startswith("/") else path)
                if r.status_code < 500:
                    r.raise_for_status()
                    return r
            except httpx.HTTPError:
                pass
            time.sleep(min(300, 10 * 2 ** attempt))
        raise RuntimeError(f"giving up on {path}")


def listings(client: Client, jenis: str) -> Iterator[Listing]:
    page = 1
    while True:
        text = client.get(f"/{jenis}?page={page}").text
        details = list(dict.fromkeys(re.findall(rf'href="(/id/{jenis}-no-[^"#]+)"', text)))
        if not details:
            return
        pdfs = PDF_LINK.findall(text)
        for d in details:
            slug = d.rsplit("/", 1)[-1]
            yield Listing(d, next((p for p in pdfs if slug in p), None))
        page += 1


def detail(client: Client, path: str) -> dict[str, str]:
    text = client.get(path).text
    meta = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", text, re.DOTALL):
        cells = [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", c))).strip()
                 for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.DOTALL)]
        if len(cells) == 2 and cells[0]:
            meta[cells[0]] = cells[1]
    pdfs = PDF_LINK.findall(text)
    if pdfs:
        meta["_pdf"] = pdfs[0]
    return meta


def page_pdfs(client, path: str) -> list[str]:
    """Every PDF the page at ``path`` links, as URLs, once each, in the page's order."""
    return [BASE + p for p in dict.fromkeys(PDF_LINK.findall(client.get(path).text))]


def tanggal_iso(text: str) -> str | None:
    m = re.match(r"(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})", text or "")
    if not m or m[2].lower() not in BULAN:
        return None
    iso = f"{m[3]}-{BULAN[m[2].lower()]:02d}-{int(m[1]):02d}"
    return None if iso == "1970-01-01" else iso     # an empty date in their database, not a date


def import_one(client: Client, item: Listing, jenis: str, data_dir: Path) -> str:
    from ..naming import validate_id

    m = re.search(rf"{jenis}-no-([0-9a-z]+)-tahun-(\d{{4}})", item.detail)
    if not m:
        return f"skip {item.detail}: unrecognised"
    nomor, tahun = m[1], m[2]
    work = validate_id(f"{jenis}_{nomor}_{tahun}")
    folder = data_dir / "peraturan" / jenis / tahun / work
    record = folder / f"{work}.yaml"
    if record.exists():
        return f"skip {work}: already imported"

    meta = detail(client, item.detail)
    pdf_path = meta.get("_pdf") or item.pdf
    date = tanggal_iso(meta.get("Ditetapkan Tanggal", ""))
    rec: dict = {
        "id": work,
        "akn": f"/akn/id/act/{jenis}/{tahun}/{nomor}",
        "type": jenis,
        "number": nomor,
        "year": int(tahun),
        "title": f"{JENIS_TITLE.get(jenis, jenis.upper())} Nomor {nomor} Tahun {tahun}"
                 + (f" tentang {meta['Tentang'].title()}" if meta.get("Tentang") else ""),
        "tentang": meta.get("Tentang"),
        "short_name": None,
        "status": STATUS.get(meta.get("Status", "").lower(), meta.get("Status") or None),
        "tanggal_penetapan": date,
        "tempat_penetapan": meta.get("Tempat Penetapan"),
        "pejabat_penetapan": meta.get("Pejabat yang Menetapkan"),
        "pemrakarsa": meta.get("Pemrakarsa"),
        "source_url": BASE + item.detail,
        "source_pdf_url": BASE + pdf_path if pdf_path else None,
        "relationships": {"amends": [], "amended_by": [], "revokes": [], "revoked_by": []},
        "versions": [],
    }
    note = convert(client, rec, folder, data_dir) if pdf_path else "no PDF"
    folder.mkdir(parents=True, exist_ok=True)
    save_record(record, rec)
    return f"ok   {work}: {note}"


def convert(client: Client, rec: dict, folder: Path, data_dir: Path) -> str:
    """Download the record's PDF, record it in the manifest, and (re)write its text version.
    Updates ``rec`` in place (versions, pdf_sha256, pdf_quality, parse_error)."""
    url = rec["source_pdf_url"]
    pdf_path = url.removeprefix(BASE)
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "doc.pdf"
        pdf.write_bytes(client.get(pdf_path).content)      # raises on failure: nothing changed
        entry = entry_for_file(pdf, url, None, rec["id"], pdf_path.rsplit("/", 1)[-1])
        if rec.get("pdf_sha256") != entry.sha256:          # new or changed upstream
            rec["pdf_sha256"] = entry.sha256
            _append_to_manifest(data_dir, entry)
        return convert_pdf(pdf, rec, folder, source=SOURCE)


def _append_to_manifest(data_dir: Path, entry: ManifestEntry) -> None:
    manifest = manifest_path(data_dir, entry.source_url)
    manifest.parent.mkdir(parents=True, exist_ok=True)
    with manifest.open("a") as f:
        f.write(json.dumps(entry.to_dict(), ensure_ascii=False) + "\n")


def convert_pdf(pdf: Path | StoredPdf, rec: dict, folder: Path, source: str,
                extra: list[Path | StoredPdf] | None = None) -> str:
    """Parse a local PDF of the record and (re)write its text version. A failed parse never
    costs the text we already have (2026-11-21: an outage deleted three texts); the new text
    replaces the old one only once it exists, and only when it fails no self-check the stored
    text passes, both read against the same PDF (decision 0026). ``source``: where the PDF came
    from; ``extra``: further PDFs of the law read after it (a Penjelasan published separately)."""
    from ..akn.bluebell import to_bluebell
    from ..akn.build import to_akn
    from ..checks import read_words, run_checks
    from ..pdf.structure import PARSER_VERSION, parse_pdf
    from ..textstore import sha256_of

    work, date = rec["id"], rec.get("tanggal_penetapan")
    old = [v for v in rec.get("versions") or [] if v.get("text")]

    def replace_versions(new: list[dict]) -> None:
        for v in old:
            if not any(n["text"] == v["text"] for n in new):
                (folder / v["text"]).unlink(missing_ok=True)
        rec["versions"] = new
        rec.pop("pdf_quality", None)
        rec.pop("parse_error", None)
        rec.pop("reparse_error", None)
        rec.pop("recheck", None)

    try:
        stats: dict = {}
        doc = parse_pdf(pdf, extra or [], stats)
        if doc.pasal_count == 0:
            if old:                                        # keep the text we have
                rec["reparse_error"] = f"v{PARSER_VERSION}: no pasal found"
                return "kept old text (new parse found no pasal)"
            rec.pop("parse_error", None)
            rec["pdf_quality"] = "image_only_or_unparsed"
            return "no pasal found (scanned PDF?)"
        text = to_bluebell(doc)
        if old:                                            # never replace a text with a poorer one
            reason = _poorer_than_stored(folder / old[0]["text"], text, doc.amending)
            if reason:
                rec["reparse_error"] = f"v{PARSER_VERSION}: {reason}"
                return f"kept old text ({reason})"
        to_akn(text, rec["akn"], "act")                    # validates structure and markup
        pdf_words = read_words(stats["lines"], doc.left_out)
        # of the law's own file: a joined treaty in French or a list of villages is well read and
        # unknown to the dictionaries (2026-12-25: 28 Perpres kept their text without it)
        ocr_unknown = stats["own_suspects"] if doc.ocr_fixes else None
        checks = run_checks(rec, text, pdf_words, ocr_unknown)
        if old and (folder / old[0]["text"]).exists():
            stored = run_checks(rec, (folder / old[0]["text"]).read_text(), pdf_words,
                                old[0].get("ocr_unknown"))
            if worse := ", ".join(checks.worse_than(stored)):
                rec["reparse_error"] = f"v{PARSER_VERSION}: check {worse} worse"
                return f"kept old text (check {worse} worse)"
        version = f"{work}_{date or rec['year']}"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{version}.txt").write_text(text)
        replace_versions([{
            "id": version, "kind": "asli", "source": "official",
            "date": date, "date_basis": "tanggal_penetapan",
            "text": f"{version}.txt", "pasal_count": doc.pasal_count,
            "parser_version": PARSER_VERSION,
            "pdf_source": source, "pdf_sha256": sha256_of(pdf),
            **({"extra_pdf_sha256": [sha256_of(x) for x in extra]} if extra else {}),
            **({"ocr": True, "ocr_engine": _ocr_engine(doc.warnings)}
               if any(w.startswith("ocr:") for w in doc.warnings) else {}),
            **({"ocr_fixed": len(doc.ocr_fixes.changed), "ocr_unknown": ocr_unknown}
               if doc.ocr_fixes else {}),
            "checks": checks.as_record(),
        }])
        return f"{doc.pasal_count} pasal"
    except Exception as e:  # noqa: BLE001 - record and move on; never guess
        err = f"{type(e).__name__}: {str(e)[:200]}"
        if old:
            rec["reparse_error"] = f"v{PARSER_VERSION}: {err}"
            return f"kept old text (parse error: {err[:80]})"
        rec["parse_error"] = err
        return f"parse error: {err[:80]}"


def _ocr_engine(warnings: list[str]) -> str:
    """The OCR engine named in the parser's "ocr: N scanned page(s) read with <engine>"."""
    for w in warnings:
        if w.startswith("ocr:"):
            return w.rsplit(" ", 1)[-1].lower()
    return "unknown"


WORDS_KEPT = 0.85   # a new text must keep at least this share of the stored text's words
BODY_END = re.compile(r"^ATTACHMENT\b", re.MULTILINE)
# The Penjelasan's own "TAMBAHAN LEMBARAN NEGARA REPUBLIK INDONESIA NOMOR n" line closes it;
# what follows is no Penjelasan (a map's OCR noise in UU 16/2022). Upper case only: quoted
# references inside the text read "Tambahan Lembaran Negara"; "-" and spacing as OCR gives them.
PENJELASAN_END = re.compile(r"^[ \t]*TAMBAHAN\s+LEMBARAN[\s-]+NEGARA\b", re.MULTILINE)


class Counts(NamedTuple):
    pasal: int        # ART lines of the body (not of the Penjelasan or a Lampiran)
    words: int        # all words of the text
    penjelasan: int   # words of the Penjelasan proper


def measure(text: str) -> Counts:
    """What the importer compares between a stored text and a new one, read from the Bluebell
    text itself (a record's ``pasal_count`` can be stale: uu_17_2016 says 3, its text has 2)."""
    cut = BODY_END.search(text)
    body = text[:cut.start()] if cut else text
    _, _, rest = text.partition("ATTACHMENT Penjelasan")
    end = PENJELASAN_END.search(rest)
    penjelasan = rest[:end.start()] if end else rest
    own = len(re.findall(r"^\s*ART\b", drop_quotes(body), re.MULTILINE))       # not the pasal a law quotes
    return Counts(own, _words(text), _words(penjelasan))


def _words(text: str) -> int:
    return len(re.findall(r"\w+", text))


def _poorer_than_stored(stored: Path, new: str, amending: bool) -> str | None:
    """Why ``new`` looks poorer than the stored text, or None: fewer pasal (not for an
    amending law, whose older texts counted the quoted pasal inside Pasal I as their own:
    UU 1/2025, 31 for Pasal I, II; its word counts are still compared), or fewer than
    WORDS_KEPT of the words, in all or in the Penjelasan (UU 2/2025 once lost its Penjelasan to
    a parser bug while its pasal count stayed the same). No stored text, nothing to lose."""
    if not stored.exists():
        return None
    old, now = measure(stored.read_text()), measure(new)
    if now.pasal < old.pasal and not amending:
        return f"new text has {now.pasal} pasal, stored text {old.pasal}"
    if now.words < WORDS_KEPT * old.words:
        return f"new text has {now.words} words, stored text {old.words}"
    if old.penjelasan > 50 and now.penjelasan < WORDS_KEPT * old.penjelasan:
        return f"new Penjelasan has {now.penjelasan} words, stored {old.penjelasan}"
    return None


def reparse(client: Client, jenis: str, data_dir: Path,
            only: set[str] | None = None) -> Iterator[str]:
    """Re-convert imported regulations whose text came from an older parser version (or
    that have no text yet), from their PDFs. Metadata is kept. ``only``: just these ids,
    first (so a sample can be redone before the whole collection)."""
    from ..pdf.structure import PARSER_VERSION

    records = sorted((data_dir / "peraturan" / jenis).glob("*/*/*.yaml"))
    if only:
        records = [r for r in records if r.stem in only]
    for record in records:
        rec = load_record(record)
        versions = rec.get("versions") or []
        if versions and all(v.get("parser_version") == PARSER_VERSION for v in versions):
            continue
        if not rec.get("source_pdf_url"):
            continue
        if str(rec.get("reparse_error", "")).startswith(f"v{PARSER_VERSION}:"):
            continue                                      # tried with this parser; old text kept
        if not versions and rec.get("parser_version_tried") == PARSER_VERSION:
            continue                                      # scanned: OCR needed, not a re-parse
        try:
            note = convert(client, rec, record.parent, data_dir)
        except Exception as e:  # noqa: BLE001 - keep going; resumable
            yield f"FAIL {rec['id']}: {e}"
            continue
        if not rec["versions"]:
            rec["parser_version_tried"] = PARSER_VERSION
        save_record(record, rec)
        yield f"ok   {rec['id']}: reparsed, {note}"


# ---- typed PDFs for laws whose BPK text was read with OCR (decision 0030) --------------------

# A PDF whose pages that are not scans carry fewer characters than this, per page, is a scan:
# the parser would OCR it again. Probe run 46144501940 (2026-11-28): the site's typed PDFs had
# 1,008 to 1,904 characters a page, a scan 0.
TYPED_CHARS_PER_PAGE = 100
# Outcomes (``TypedPdf`` in records.py) that hold for the same files whatever the parser: the law
# is not looked at again.
FINAL = {"scan", "differs", "no_pdf", "unclear"}
# What the end of a PDF's name on the site says the file holds, the case ignored (2026-11-28, the
# site's /files/uu* names in the Wayback Machine): uu12-2011bt.pdf the body, uu12-2011pjl.pdf the
# Penjelasan, uu1-2012lamp.pdf, uu12-2011lmp1.pdf a Lampiran and its number; a name that ends in
# a digit (its year: uu1-1945.pdf, UU+Nomor+3+Tahun+2010.pdf) is the body too.
NAME_ENDING = re.compile(r"(?:\d|bt|(pjl)|(?:lamp|lmp)(\d*))\.pdf$", re.IGNORECASE)


class Recorded(NamedTuple):
    """What data/sources/manifests/peraturan.go.id.jsonl holds on the site's PDFs."""
    sha256: dict[str, str]         # PDF URL -> its sha256 (the last line wins)
    urls: dict[str, list[str]]     # doc_id (a law's id) -> its PDF URLs


def recorded(data_dir: Path) -> Recorded:
    path = manifest_path(data_dir, BASE)
    sha, urls = {}, {}
    for line in path.read_text().splitlines() if path.exists() else []:
        if line.strip():
            e = json.loads(line)
            sha[e["source_url"]] = e["sha256"]
            if e.get("doc_id"):
                urls.setdefault(e["doc_id"], []).append(e["source_url"])
    return Recorded(sha, urls)


def wants_typed_pdf(rec: dict) -> bool:
    """The law's text was read with OCR, or came from a typed PDF here, and the last look at the
    site found no scan or other file and is older than PARSER_REDO_BELOW (or there was none). A
    look that kept the old text and names no ``files`` read the law's first PDF only, before the
    files were joined (run 46150453977: uu_10_2014's body without its Penjelasan): it is redone."""
    from ..pdf.structure import PARSER_REDO_BELOW

    look = rec.get("typed_pdf")
    one_file_kept = look and look["outcome"] == "kept" and "files" not in look
    if look and not one_file_kept and (look["outcome"] in FINAL
                                       or look["parser_version"] >= PARSER_REDO_BELOW):
        return False
    return any(v.get("ocr") or v.get("pdf_source") == SOURCE
               for v in rec.get("versions") or [] if v.get("text"))


def known_pdfs(rec: dict, known: Recorded) -> list[str]:
    """The law's PDF URLs on the site that its record or the manifest names."""
    urls = [rec.get("source_pdf_url"),
            *(o.get("source_pdf_url") for o in rec.get("other_sources") or []),
            *known.urls.get(rec["id"], [])]
    return [u for u in dict.fromkeys(urls) if u and u.startswith(BASE + "/")]


def reading_order(urls: list[str]) -> list[str] | None:
    """One law's PDFs in reading order by what their names say (``NAME_ENDING``): the body, the
    Penjelasan, then the Lampiran by number. None when the names do not place every file: a name
    with another ending, or two files in one place (two bodies). A single file needs no order."""
    if len(urls) == 1:
        return urls
    places = []
    for url in urls:
        m = NAME_ENDING.search(url)
        if m is None:
            return None
        places.append((1, 0) if m[1] else (2, int(m[2] or 0)) if m[2] is not None else (0, 0))
    if len(set(places)) < len(places):
        return None
    return [url for _, url in sorted(zip(places, urls))]


def typed_chars_per_page(pdf: Path) -> float:
    """Characters of the PDF's own text layer per page, on its pages that are not scans: the
    parser OCRs a scanned page whatever text it carries (``is_scan`` in pdf/extract.py)."""
    import pymupdf

    from ..pdf.extract import is_scan

    with pymupdf.open(pdf) as doc:
        return sum(len(p.get_text().strip()) for p in doc if not is_scan(p)) / max(doc.page_count, 1)


def download(client, urls: list[str], folder: Path) -> list[Path]:
    """Each of ``urls`` saved in ``folder``, in order; raises NotReached for an answer that is no
    PDF."""
    pdfs = []
    for k, url in enumerate(urls):
        content = client.get(url).content
        if not content.startswith(b"%PDF"):
            raise NotReached(f"{url}: not a PDF")
        pdfs.append(folder / f"{k}.pdf")
        pdfs[-1].write_bytes(content)
    return pdfs


def typed_pdf(client, rec: dict, folder: Path, data_dir: Path,
              known: Recorded) -> tuple[str, str, list[str]]:
    """The law's PDFs here, through ``client`` (a ``proxies.Rotating``): every one its page links
    or ``known_pdfs`` names, read as one text in ``reading_order`` (decision 0023) when each is
    the file the manifest records (if it records one) and has a text layer; the self-check gate
    of convert_pdf decides whether that text replaces the stored one. A file the manifest does not
    know gets a line there. Returns (outcome, note, the files in reading order); raises
    NotReached when the page or a PDF could not be had."""
    page = f"/id/{rec['type']}-no-{rec['number']}-tahun-{rec['year']}"
    urls = list(dict.fromkeys(page_pdfs(client, page) + known_pdfs(rec, known)))
    if not urls:
        return "no_pdf", "its page on peraturan.go.id links no PDF", []
    files = reading_order(urls)
    if files is None:
        return "unclear", f"no reading order in the names {', '.join(urls)}", urls
    with tempfile.TemporaryDirectory() as tmp:
        pdfs = download(client, files, Path(tmp))
        entries = [entry_for_file(pdf, url, None, rec["id"], url.rsplit("/", 1)[-1])
                   for pdf, url in zip(pdfs, files)]
        for entry in entries:
            want = known.sha256.get(entry.source_url)
            if want and want != entry.sha256:
                note = f"{entry.source_url}: sha256 {entry.sha256[:12]}, recorded {want[:12]}"
                return "differs", note, files
        for entry in entries:
            if entry.source_url not in known.sha256:
                _append_to_manifest(data_dir, entry)
        scans = [url for pdf, url in zip(pdfs, files)
                 if typed_chars_per_page(pdf) < TYPED_CHARS_PER_PAGE]
        if scans:
            return "scan", f"{', '.join(scans)}: no text layer", files
        before = list(rec["versions"])
        note = convert_pdf(pdfs[0], rec, folder, source=SOURCE, extra=pdfs[1:])
    outcome = "replaced" if rec["versions"] != before else "kept"
    return outcome, f"{' + '.join(files)}: {note}", files


def typed_pdfs(client, jenis: str, data_dir: Path, only: set[str] | None = None,
               years: range | None = None) -> Iterator[str]:
    """``typed_pdf`` for each record of ``jenis`` (of ``years``, if given) that
    ``wants_typed_pdf``, its outcome kept as the record's ``typed_pdf``. A law whose PDFs could
    not be had is tried again on the next run."""
    from ..pdf.structure import PARSER_VERSION

    known = recorded(data_dir)
    for path in sorted((data_dir / "peraturan" / jenis).glob("*/*/*.yaml")):
        rec = load_record(path)
        if ((only and rec["id"] not in only) or (years is not None and rec["year"] not in years)
                or not wants_typed_pdf(rec)):
            continue
        try:
            outcome, note, files = typed_pdf(client, rec, path.parent, data_dir, known)
        except NotReached as e:
            yield f"FAIL {rec['id']}: {e}"
            continue
        rec["typed_pdf"] = {"outcome": outcome, "note": note, "parser_version": PARSER_VERSION,
                            "files": files}
        save_record(path, rec)
        yield f"ok   {rec['id']}: {outcome}; {note}"
