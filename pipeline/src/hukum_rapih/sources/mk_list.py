"""The Constitutional Court's own list of PUU rulings (www.mkri.id, docs/sources.md): the granted
rulings BPK's pages (``uji_materi``) lack are added to the laws they test, marked ``sumber: mk``.
The owner asked for them on 2026-12-20 (decision 0071).

The list sits behind a Cloudflare managed challenge. Each page is fetched in one Scrapling
``StealthySession``, which solves the check again when it comes back: the clearance that works
for BPK in curl_cffi was challenged again here. A ruling comes in the page's Next.js data
(``self.__next_f.push`` strings) as an object that opens ``{"jenisnya":"PUU"``.

An added ruling keeps MK's number, its PDF on s.mkri.id and the day it was read out; MK's short
amar ("Dikabulkan Sebagian") is not kept: ``ruling_pdfs.py`` reads the court's own words from the
PDF. The applicants' names are not read.
"""

from __future__ import annotations

import json
import re
import time
from collections.abc import Iterable, Iterator
from pathlib import Path

from ..records import load_record, save_record
from ..relations import cite_id
from ..rulings import CITE_RE, SHORT_UU_RE, same_ruling

LIST = "https://www.mkri.id/perkara/persidangan/putusan?jenis=PUU&perPage=100"
DELAY_S = 3                                 # between pages, as BPK's session waits
PAGE_MS = 180_000                           # a page, with the check solved again when it comes
FLIGHT_RE = re.compile(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)')
TOTAL_RE = re.compile(r'"totalPages":(\d+)')
OPENS = '{"jenisnya":'
# "Undang-Undang Nomor 49 Prp Tahun 1960": a Perppu made law, kept under its Perppu id
PRP_RE = re.compile(r"UNDANG-UNDANG\s+(?:NOMOR|NO\.?)\s*(\d+)\s+PRP\.?\s+TAHUN\s+(\d{4})")
# a code named, not cited: the KUHP, which BPK files under UU 1/1946 (decision 0028)
BY_NAME = {r"KITAB\s+UNDANG-UNDANG\s+HUKUM\s+PIDANA": "uu_1_1946"}


def read_list() -> Iterator[dict]:
    """Every PUU ruling on MK's list, page by page."""
    from scrapling.fetchers import StealthySession

    total, number = 1, 1
    with StealthySession(headless=False, real_chrome=True, solve_cloudflare=True,
                         timeout=PAGE_MS) as browser:
        while number <= total:
            data = flight(browser.fetch(f"{LIST}&page={number}").html_content)
            total = int(m[1]) if (m := TOTAL_RE.search(data)) else total
            yield from listed(data)
            number += 1
            time.sleep(DELAY_S)


def flight(page: str) -> str:
    """The data a Next.js page carries for the browser: its ``self.__next_f.push`` strings,
    decoded and joined."""
    return "".join(json.loads(m[1]) for m in FLIGHT_RE.finditer(page))


def listed(data: str) -> list[dict]:
    """The rulings in a page's data: each object that opens with ``{"jenisnya":``."""
    decoder, found, at = json.JSONDecoder(), [], data.find(OPENS)
    while at >= 0:
        ruling, end = decoder.raw_decode(data, at)
        found.append(ruling)
        at = data.find(OPENS, end)
    return found


def granted(ruling: dict) -> bool:
    """Whether the court granted the petition, in whole or in part: "Mengabulkan …" as the kind of
    amar, or, where the first years' rulings give no kind ("-"), "Dikabulkan …" as the amar.
    An interim ruling ("Sela / Provisi") is not."""
    kind, amar = ruling.get("status") or "", ruling.get("amar_putusan") or ""
    return kind.startswith("Mengabulkan") or (kind == "-" and amar.startswith("Dikabulkan"))


def add(data_dir: Path, rulings: list[dict]) -> Iterator[str]:
    """Add each granted ruling of ``rulings`` that no law in ``data_dir`` lists yet to the law it
    tests; a line per ruling added or left out."""
    paths = {p.stem: p for p in (data_dir / "peraturan").glob("*/*/*/*.yaml")
             if p.stem == p.parent.name}
    listed = [u["putusan"] for p in paths.values() for u in load_record(p).get("uji_materi") or []]
    for ruling in filter(granted, rulings):
        number, subject = ruling["no_perkara"], ruling.get("pokok_perkara") or ""
        if any(same_ruling(number, other) for other in listed):
            continue
        law = law_tested(subject, paths)
        if not law:
            yield f"skip {number} tests no law in data: {' '.join(subject.split())!r}"
            continue
        rec = load_record(paths[law])
        rec["uji_materi"] = [*(rec.get("uji_materi") or []), {
            "putusan": number, "url": ruling["supporting_file"], "amar": None,
            "sumber": "mk", "date": (ruling.get("date") or "")[:10] or None}]
        save_record(paths[law], rec)
        listed.append(number)
        yield f"add {law} {number}"


def law_tested(subject: str, laws: Iterable[str]) -> str | None:
    """The law a ruling tests: the first its "pokok perkara" names ("Pengujian UU No. 5 Tahun
    1986 … sebagaimana telah diubah dengan …") that is in ``laws``; the laws named after it amend
    it or enact it."""
    upper = SHORT_UU_RE.sub("UNDANG-UNDANG", subject.upper().replace("\u2013", "-"))
    named = sorted([*((m.start(), cite_id(m)) for m in CITE_RE.finditer(upper)),
                    *((m.start(), f"perppu_{m[1]}_{m[2]}") for m in PRP_RE.finditer(upper)),
                    *((m.start(), law) for name, law in BY_NAME.items()
                      for m in re.finditer(name, upper))])
    return next((law for _, law in named if law in laws), None)
