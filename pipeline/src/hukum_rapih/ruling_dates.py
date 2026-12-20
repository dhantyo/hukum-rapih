"""The day an MK ruling was read out, from its PDF (decision 0028): the closing "… diucapkan
dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Rabu, tanggal 15 Desember
2004", or in words, "tanggal tiga belas, bulan Desember, tahun dua ribu dua puluh tiga".

A ruling whose PDF gives no such date keeps none: no date is guessed. Run on GitHub Actions
(``ruling-dates.yml``), where BPK's Cloudflare check is passed (``docs/sources.md``); the PDFs
are not kept.
"""

from __future__ import annotations

import re
import tempfile
from collections.abc import Callable, Iterator
from pathlib import Path

from .records import load_record, save_record

MONTHS = {"januari": 1, "februari": 2, "pebruari": 2, "maret": 3, "april": 4, "mei": 5,
          "juni": 6, "juli": 7, "agustus": 8, "september": 9, "oktober": 10, "november": 11,
          "nopember": 11, "desember": 12}
MONTH = "(" + "|".join(MONTHS) + ")"
ONES = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7,
        "delapan": 8, "sembilan": 9}
SPOKEN_RE = re.compile(r"diucap\s*-?\s*kan\s+dalam\s+sidang\s+pleno\b")
DIGITS_RE = re.compile(rf"(?:tanggal\s+)?(\d{{1,2}})\s+{MONTH}\s+(\d{{4}})\b")
WORDS_RE = re.compile(rf"tanggal\s+([a-z ]+?)\s*,?\s+bulan\s+{MONTH}\s*,?\s+tahun\s+([a-z ]+?)"
                      r"\s*(?:[,.;]|\bselesai\b|\boleh\b|$)")
NEAR = 400                                  # how far after "diucapkan" the date stands
SHOWN = 160                                 # how much of the closing a "none" line shows


def spoken_on(text: str) -> str | None:
    """The date after the last "diucapkan dalam Sidang Pleno" of ``text``, as YYYY-MM-DD."""
    flat = " ".join(text.lower().split())
    spoken = list(SPOKEN_RE.finditer(flat))
    if not spoken:
        return None
    after = flat[spoken[-1].end():spoken[-1].end() + NEAR]
    found = sorted((m for m in (DIGITS_RE.search(after), WORDS_RE.search(after)) if m),
                   key=lambda m: m.start())
    if not found:
        return None
    day, month, year = found[0].groups()
    day, year = (int(n) if n.isdigit() else _number(n) for n in (day, year))
    if not (1 <= day <= 31 and 2003 <= year <= 2100):   # the court sat first in 2003
        return None
    return f"{year:04d}-{MONTHS[month]:02d}-{day:02d}"


def closing(text: str) -> str:
    """What a "none" line shows of ``text``, to tell why no date was read: the words after the
    last "diucapkan dalam Sidang Pleno", or the text's end when it has none."""
    flat = " ".join(text.lower().split())
    spoken = list(SPOKEN_RE.finditer(flat))
    if spoken:
        return f"after closing: {flat[spoken[-1].end():spoken[-1].end() + SHOWN]!r}"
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


def fill(data_dir: Path, fetch: Callable[[str], bytes], read: Callable[[Path], str],
         only: set[str] | None = None) -> Iterator[str]:
    """Give each ruling with no date the one its PDF prints; one line per ruling tried.
    ``fetch`` downloads a URL (raising ``OSError`` for that file alone), ``read`` gives a PDF's
    text."""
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
                text = read(pdf)
            date = spoken_on(text)
            if date:
                ruling["date"] = date
            yield f"{'ok' if date else 'none'} {path.stem} {ruling['putusan']} {date or closing(text)}"
        if any(r.get("date") for r in pending):
            save_record(path, rec)
