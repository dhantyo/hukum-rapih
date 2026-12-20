"""What an MK ruling's PDF says that BPK's page leaves out (decisions 0028, 0068): the PDF on BPK,
or on s.mkri.id for a ruling from MK's own list (decision 0071), which has no amar of BPK's.

The day it was read out: the closing "… diucapkan
dalam Sidang Pleno Mahkamah Konstitusi terbuka untuk umum pada hari Rabu, tanggal 15 Desember
2004", or in words, "tanggal tiga belas, bulan Desember, tahun dua ribu dua puluh tiga". The
first years' rulings close "… dan diucapkan pada hari ini Rabu, tanggal 15 Desember 2004" or
"diucapkan dalam Sidang terbuka untuk umum". A ruling whose PDF gives no such date keeps none:
no date is guessed.

What the court decided, in its own words: the text under "MENGADILI", up to "Demikian
diputuskan", kept as ``mengadili`` beside BPK's ``amar``, which can leave a point out (UU 15/1985
applying again is not in BPK's amar of ruling 001-021-022/PUU-I/2003). ``rulings.py`` reads
both. A law the text says applies again is listed on the run's log, marked "amar" or
"reasoning" (outside the amar). Where the court's own reasoning, under its last "PERTIMBANGAN
HUKUM" before the amar, says so ("Menimbang bahwa guna menghindari kekosongan hukum
(rechtsvacuum), maka … berlaku kembali", 001-021-022/PUU-I/2003), that sentence is kept as
``berlaku_kembali`` (decision 0070). A party's words stand before that heading and are not kept.

Run on GitHub Actions (``ruling-dates.yml``), where BPK's Cloudflare check is passed
(``docs/sources.md``; s.mkri.id has none); the PDFs are not kept.
"""

from __future__ import annotations

import re
import tempfile
from collections import Counter
from collections.abc import Callable, Iterator
from pathlib import Path

from .records import load_record, save_record
from .relations import cite_id
from .rulings import REVIVED_RE, SHORT_UU_RE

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
    rf"merdeka barat).{{0,500}}?{SITE}(?:\s*diunduh dari laman\s*:\s*www\s*\.\s*{SITE})?",
    re.IGNORECASE)
AMAR_HEAD_RE = re.compile(r"m\s?e\s?n\s?g\s?a\s?d\s?i\s?l\s?i\b\s*:?", re.IGNORECASE)
DECIDED_RE = re.compile(r"demikian(?:lah)?\s+diputus", re.IGNORECASE)
REASONING_RE = re.compile(r"P\s?E\s?R\s?T\s?I\s?M\s?B\s?A\s?N\s?G\s?A\s?N\s+H\s?U\s?K\s?U\s?M\b")
AGAIN_RE = re.compile(r"berlaku\s+(?:kembali|untuk\s+sementara\s+waktu)\b", re.IGNORECASE)
SENTENCE_RE = re.compile(r"menimbang\b|\[\d+(?:\.\d+)*\]", re.IGNORECASE)
SAME_DAY_RE = re.compile(r"[^,.;]{0,60}?pada hari itu juga\b")
NEAR = 400                                  # how far after "diucapkan" the date stands
SHOWN = 160                                 # how much a "none" line shows with no closing
REACH = 1200                                # how far before "berlaku kembali" its sentence starts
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
    return _squashed(text).lower()


def _squashed(text: str) -> str:
    """``text`` on one line, as printed but for the court's notice."""
    return " ".join(NOTICE_RE.sub(" ", text).split())


def mengadili(text: str) -> str | None:
    """What the court decided: the words after the last "MENGADILI" (printed "M E N G A D I L I"
    too) before "Demikian(lah) diputuskan"; none when the ruling prints no such closing."""
    squashed = _squashed(text)
    span = _amar(squashed)
    if not span:
        return None
    return squashed[span[0]:span[1]].strip() or None


def _amar(squashed: str) -> tuple[int, int] | None:
    """Where the amar of ``squashed`` stands: after its last "MENGADILI" before "Demikian(lah)
    diputuskan"."""
    decided = list(DECIDED_RE.finditer(squashed))
    heads = decided and list(AMAR_HEAD_RE.finditer(squashed, 0, decided[-1].start()))
    return (heads[-1].end(), decided[-1].start()) if heads else None


def reasoned(text: str) -> list[str]:
    """Each sentence of the court's reasoning that says a law applies again, as printed: from its
    "Menimbang" or paragraph number ("[3.12]") to "berlaku kembali" ("berlaku untuk sementara
    waktu"); only under the last "PERTIMBANGAN HUKUM" before the amar, where the court speaks."""
    squashed = _squashed(text)
    span = _amar(squashed)
    heads = span and list(REASONING_RE.finditer(squashed, 0, span[0]))
    if not heads:
        return []
    found = []
    for again in AGAIN_RE.finditer(squashed, heads[-1].end(), span[0]):
        starts = list(SENTENCE_RE.finditer(squashed, max(heads[-1].end(), again.start() - REACH),
                                           again.start()))
        sentence = starts and squashed[starts[-1].start():again.end()]
        if sentence and _names_the_law(sentence):
            found.append(sentence)
    return found


def _names_the_law(sentence: str) -> bool:
    """Whether ``sentence`` ends with a law's citation and "berlaku kembali"."""
    upper = _upper(sentence)
    return any(m.end() == len(upper) for m in REVIVED_RE.finditer(upper))


def revivals(text: str, amar: str | None) -> list[str]:
    """Each law ``text`` says applies again, with where it stands ("amar" inside ``amar``,
    "reasoning" outside) and the words before it, which tell the court's own words from a
    party's."""
    upper = _upper(text)
    own = _upper(amar) if amar else None
    start = upper.rfind(own) if own else -1
    inside = range(start, start + len(own)) if own and start >= 0 else range(0)
    return [f"{cite_id(m)} in {'amar' if m.start() in inside else 'reasoning'}: "
            f"{upper[max(0, m.start() - SHOWN):m.end()]!r}" for m in REVIVED_RE.finditer(upper)]


def no_amar(text: str) -> str:
    """What an "amar none" line shows, to tell why: the words before the last "Demikian
    diputuskan", where "MENGADILI" was looked for."""
    squashed = _squashed(text)
    decided = list(DECIDED_RE.finditer(squashed))
    if not decided:
        spoken = list(SPOKEN_RE.finditer(squashed.lower()))
        end = spoken[-1].start() if spoken else len(squashed)
        return f"no 'demikian diputus', before closing: {squashed[max(0, end - NEAR):end]!r}"
    end = decided[-1].start()
    return f"before closing: {squashed[max(0, end - NEAR):end]!r}"


def _upper(text: str) -> str:
    return SHORT_UU_RE.sub("UNDANG-UNDANG", _squashed(text).upper())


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
    """Give each ruling with no date or no ``mengadili`` what its PDF prints, and each ruling of
    the laws ``only`` names, read again for ``berlaku_kembali``; lines per ruling tried.
    ``fetch`` downloads a URL (raising ``OSError`` for that file alone), ``read`` gives a PDF's
    lines, page by page."""
    for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml")):
        if path.stem != path.parent.name or (only and path.stem not in only):
            continue
        rec = load_record(path)
        pending = [r for r in rec.get("uji_materi") or []
                   if only or not (r.get("date") and r.get("mengadili"))]
        before = repr(pending)
        for ruling in pending:
            with tempfile.TemporaryDirectory() as folder:
                pdf = Path(folder) / "putusan.pdf"
                try:
                    pdf.write_bytes(fetch(ruling["url"]))
                except OSError as e:            # HTTP 404 and the like: the others go on
                    yield f"FAIL {path.stem} {ruling['putusan']} {e}"
                    continue
                text = body(read(pdf))
            yield from _take(path.stem, ruling, text)
        if repr(pending) != before:
            save_record(path, rec)


def _take(law_id: str, ruling: dict, text: str) -> Iterator[str]:
    """Set what ``ruling`` lacks from its PDF's ``text``, and say what was read."""
    named = f"{law_id} {ruling['putusan']}"
    if not ruling.get("date"):
        date = spoken_on(text)
        if date:
            ruling["date"] = date
        yield f"{'ok' if date else 'none'} {named} {date or closing(text)}"
    if not ruling.get("mengadili"):
        amar = mengadili(text)
        if amar:
            ruling["mengadili"] = amar
        yield f"amar ok {named}" if amar else f"amar none {named} {no_amar(text)}"
    for revived in revivals(text, ruling.get("mengadili")):
        yield f"revives {named} {revived}"
    ruling.pop("berlaku_kembali", None)
    if sentences := reasoned(text):
        ruling["berlaku_kembali"] = sentences
        yield f"kept {named} {len(sentences)} sentence(s) of reasoning"
