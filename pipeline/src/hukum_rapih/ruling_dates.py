"""The day an MK ruling was read out, from its PDF (decision 0028): the closing "… diucapkan
dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Rabu, tanggal 15 Desember
2004", or in words, "tanggal tiga belas, bulan Desember, tahun dua ribu dua puluh tiga". The
first years' rulings close "… dan diucapkan pada hari ini Rabu, tanggal 15 Desember 2004" or
"diucapkan dalam Sidang terbuka untuk umum".

A ruling whose PDF gives no such date keeps none: no date is guessed. Run on GitHub Actions
(``ruling-dates.yml``), where BPK's Cloudflare check is passed (``docs/sources.md``); the PDFs
are not kept.
"""

from __future__ import annotations

import re
import tempfile
from collections import Counter
from collections.abc import Callable, Iterator
from pathlib import Path

from .records import load_record, save_record

MONTHS = {"januari": 1, "februari": 2, "pebruari": 2, "maret": 3, "april": 4, "mei": 5,
          "juni": 6, "juli": 7, "agustus": 8, "september": 9, "oktober": 10, "november": 11,
          "nopember": 11, "desember": 12}
MONTH = "(" + "|".join(MONTHS) + ")"
ONES = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7,
        "delapan": 8, "sembilan": 9}
SPOKEN_RE = re.compile(r"diucap\s*-?\s*kan\s+(?:dalam\s+sidang\b|pada\s+hari\s+ini\b)")
DIGITS_RE = re.compile(rf"(?:tanggal\s+)?(\d{{1,2}})\s+{MONTH}\s+(\d{{4}})\b")
WORDS_RE = re.compile(rf"tanggal\s+([a-z ]+?)\s*,?\s+bulan\s+{MONTH}\s*,?\s+tahun\s+([a-z ]+?)"
                      r"\s*(?:[,.;]|\bselesai\b|\boleh\b|\bdan\b|$)")
SITE = r"mahkamahkonstitusi\s*\.?\s*go\s*\.?\s*id"
NOTICE_RE = re.compile(          # the court's notice at a page's foot, OCR'd as "ji."/"jj." too
    r"(?:salinan putusan ini tidak untuk|untuk mendapatkan salinan resmi|\bj\w?\.\s*(?:medan\s+)?"
    rf"merdeka barat).{{0,500}}?{SITE}(?:\s*diunduh dari laman\s*:\s*www\s*\.\s*{SITE})?")
SAME_DAY_RE = re.compile(r"[^,.;]{0,60}?pada hari itu juga\b")
NEAR = 400                                  # how far after "diucapkan" the date stands
SHOWN = 160                                 # how much a "none" line shows with no closing
MANY_PAGES = 4                              # fewer pages tell no notice from the text


def spoken_on(text: str) -> str | None:
    """The date after the last closing of ``text`` ("diucapkan dalam Sidang …", "diucapkan pada
    hari ini …"), as YYYY-MM-DD; for
    "… pada hari itu juga", the day it was decided, given just before."""
    flat = _flat_ruling(text)
    spoken = list(SPOKEN_RE.finditer(flat))
    if not spoken:
        return None
    start, end = spoken[-1].span()
    if SAME_DAY_RE.match(flat, end):
        found = _dates(flat[max(0, start - NEAR):start])[-1:]
    else:
        found = _dates(flat[end:end + NEAR])[:1]
    if not found:
        return None
    day, month, year = found[0].groups()
    day, year = (int(n) if n.isdigit() else _number(n) for n in (day, year))
    if not (1 <= day <= 31 and 2003 <= year <= 2100):   # the court sat first in 2003
        return None
    return f"{year:04d}-{MONTHS[month]:02d}-{day:02d}"


def _dates(flat: str) -> list[re.Match[str]]:
    """The dates of ``flat``, in digits or in words, in the order they stand."""
    return sorted([*DIGITS_RE.finditer(flat), *WORDS_RE.finditer(flat)], key=lambda m: m.start())


def body(pages: list[list[str]]) -> str:
    """A ruling's text without what its pages repeat: the court's notice printed on each page
    ("Untuk mendapatkan salinan resmi, hubungi Kepaniteraan …"), and a page's number, both of
    which can stand inside the closing's date where it runs over a page."""
    if len(pages) < MANY_PAGES:
        repeated: set[str] = set()
    else:
        seen = Counter(key for page in pages for key in {_flat(line) for line in page})
        repeated = {key for key, n in seen.items() if n >= len(pages) / 2}
    kept = [line for page in pages for i, line in enumerate(page)
            if _flat(line) not in repeated
            and not (i in (0, len(page) - 1) and line.strip().isdigit())]
    return "\n".join(kept)


def _flat(text: str) -> str:
    return " ".join(text.lower().split())


def _flat_ruling(text: str) -> str:
    """``text`` flat, without the court's notice, which can stand inside the closing's date."""
    return " ".join(NOTICE_RE.sub(" ", _flat(text)).split())


def closing(text: str) -> str:
    """What a "none" line shows of ``text``, to tell why no date was read: the words after the
    last closing, as far as the date is looked for; with none, the words around the last "ucapkan"; with
    neither, the text's end."""
    flat = _flat_ruling(text)
    if spoken := list(SPOKEN_RE.finditer(flat)):
        return f"after closing: {flat[spoken[-1].end():spoken[-1].end() + NEAR]!r}"
    if (said := flat.rfind("ucapkan")) >= 0:
        return f"around 'ucapkan': {flat[max(0, said - SHOWN // 2):said + SHOWN]!r}"
    return f"no closing in {len(flat)} chars, ends: {flat[-SHOWN:]!r}"


def _number(words: str) -> int:
    """An Indonesian number in words: "dua puluh tiga" is 23, "dua ribu empat" is 2004; 0 when a
    word is not one, which ``spoken_on`` then turns down as a day or year."""
    total = current = 0
    for word in words.split():
        if word in ONES:
            current += ONES[word]
        elif word in ("sepuluh", "sebelas"):
            current += 10 if word == "sepuluh" else 11
        elif word == "belas":
            current += 10
        elif word == "puluh":
            current *= 10
        elif word == "seribu":
            total += 1000
        elif word == "ribu":
            total, current = total + current * 1000, 0
        else:
            return 0
    return total + current


def fill(data_dir: Path, fetch: Callable[[str], bytes], read: Callable[[Path], list[list[str]]],
         only: set[str] | None = None) -> Iterator[str]:
    """Give each ruling with no date the one its PDF prints; one line per ruling tried.
    ``fetch`` downloads a URL (raising ``OSError`` for that file alone), ``read`` gives a PDF's
    lines, page by page."""
    for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml")):
        if path.stem != path.parent.name or (only and path.stem not in only):
            continue
        rec = load_record(path)
        pending = [r for r in rec.get("uji_materi") or [] if not r.get("date")]
        for ruling in pending:
            with tempfile.TemporaryDirectory() as folder:
                pdf = Path(folder) / "putusan.pdf"
                try:
                    pdf.write_bytes(fetch(ruling["url"]))
                except OSError as e:            # HTTP 404 and the like: the others go on
                    yield f"FAIL {path.stem} {ruling['putusan']} {e}"
                    continue
                text = body(read(pdf))
            date = spoken_on(text)
            if date:
                ruling["date"] = date
            yield f"{'ok' if date else 'none'} {path.stem} {ruling['putusan']} {date or closing(text)}"
        if any(r.get("date") for r in pending):
            save_record(path, rec)
