"""Read-only probe of the Constitutional Court's site (www.mkri.id), which sits behind a
Cloudflare managed challenge as BPK does (docs/sources.md): every page of its list of PUU
rulings, read in Scrapling's stealth browser (its Next.js data: number, law tested, amar, the kind
of amar, date, PDF), and the granted rulings ("Mengabulkan …") that BPK's list (``uji_materi``)
lacks. The owner asked for MK's site on 2026-12-20, to find them.
Everything is written to ``--out`` (the applicants' names left out); nothing is committed.

    xvfb-run -a uv run python scripts/probe_mk.py --out /tmp/probe-mk
"""

from __future__ import annotations

import argparse
import json
import re
import time
from collections import Counter
from pathlib import Path

from hukum_rapih.records import load_record
from hukum_rapih.relations import cite_id
from hukum_rapih.rulings import CITE_RE

BASE = "https://www.mkri.id"
LIST = BASE + "/perkara/persidangan/putusan?jenis=PUU"
DELAY_S = 3                                 # between pages, as BPK's session waits
PAGE_MS = 180_000                           # a page, with the check solved again when it comes
FLIGHT_RE = re.compile(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)')
TOTAL_RE = re.compile(r'"totalPages":(\d+)')
NUMBER_RE = re.compile(r"(\d[\d\s,-]*(?:\s*dan\s*\d+)?)\s*/\s*PUU-[IVXL]+\s*/\s*(\d{4})")
KEPT = ("no_perkara", "pokok_perkara", "amar_putusan", "status", "date", "supporting_file")


def every_ruling(out: Path) -> tuple[list[dict], dict]:
    """Every PUU ruling MK lists, page by page, without the applicants' names; and what each page
    answered. Each page is fetched in one stealth browser session that solves the check again
    when it comes back: on 2026-12-20 the clearance was challenged in curl_cffi, unlike BPK's,
    and on a later page of the same browser."""
    from scrapling.fetchers import StealthySession

    rulings: dict[int, dict] = {}
    pages: list[dict] = []
    total, number = 1, 1
    with StealthySession(headless=False, real_chrome=True, solve_cloudflare=True,
                         timeout=PAGE_MS) as browser:
        while number <= total:
            answer = browser.fetch(f"{LIST}&perPage=100&page={number}")
            text = flight(answer.html_content)
            total = int(m[1]) if (m := TOTAL_RE.search(text)) else total
            found = listed(text)
            rulings.update({r["putusancode"]: {k: r.get(k) for k in KEPT} for r in found})
            pages.append({"page": number, "of": total, "status": getattr(answer, "status", None),
                          "rulings": len(found)})
            if number == 1:
                (out / "page-1.html").write_text(answer.html_content)
            number += 1
            time.sleep(DELAY_S)
    return sorted(rulings.values(), key=lambda r: r["date"] or ""), {"pages": pages}


def flight(page: str) -> str:
    """The data a Next.js page carries for the browser: its ``self.__next_f.push`` strings,
    decoded and joined."""
    return "".join(json.loads(m[1]) for m in FLIGHT_RE.finditer(page))


def listed(data: str) -> list[dict]:
    """The rulings in a page's data: each object that opens with ``{"jenisnya":``."""
    decoder, found, at = json.JSONDecoder(), [], data.find('{"jenisnya":')
    while at >= 0:
        ruling, end = decoder.raw_decode(data, at)
        found.append(ruling)
        at = data.find('{"jenisnya":', end)
    return found


def _key(number: str) -> tuple[frozenset[int], str] | None:
    """A ruling's case numbers and year: "001-021-022/PUU-I/2003" as ({1, 21, 22}, "2003"), also
    after "PUTUSAN Nomor" and with "dan" ("11-14-21-126 dan 136/PUU-VII/2009")."""
    m = NUMBER_RE.search(number)
    return (frozenset(int(n) for n in re.findall(r"\d+", m[1])), m[2]) if m else None


def bpk_rulings(data_dir: Path) -> list[tuple[frozenset[int], str]]:
    return [k for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml"))
            if path.stem == path.parent.name
            for r in load_record(path).get("uji_materi") or [] if (k := _key(r["putusan"]))]


def _granted(ruling: dict) -> bool:
    """Whether the court granted the petition, in whole or in part: "Mengabulkan …" as the kind of
    amar, or, where the first years' rulings give no kind ("-"), "Dikabulkan …" as the amar."""
    kind, amar = ruling["status"] or "", ruling["amar_putusan"] or ""
    return kind.startswith("Mengabulkan") or (kind == "-" and amar.startswith("Dikabulkan"))


def compare(rulings: list[dict], data_dir: Path) -> tuple[dict, list[dict]]:
    """The granted rulings by year, and those BPK's list lacks, with the law each tests."""
    known = bpk_rulings(data_dir)
    laws = {p.stem for p in (data_dir / "peraturan").glob("*/*/*/*.yaml") if p.stem == p.parent.name}
    granted = [r for r in rulings if _granted(r)]
    missing = []
    for r in granted:
        key = _key(r["no_perkara"] or "")
        if key and any(key[1] == year and key[0] & numbers for numbers, year in known):
            continue
        tested = sorted({cite_id(m) for m in CITE_RE.finditer((r["pokok_perkara"] or "").upper())})
        missing.append({**r, "laws": tested, "in_data": [t for t in tested if t in laws]})
    return {"listed": len(rulings), "kinds": Counter(r["status"] for r in rulings).most_common(),
            "granted": len(granted),
            "granted_by_year": sorted(Counter((r["date"] or "?")[:4] for r in granted).items()),
            "missing": len(missing),
            "missing_on_laws_in_data": sum(bool(r["in_data"]) for r in missing),
            "missing_by_year": sorted(Counter((r["date"] or "?")[:4] for r in missing).items())}, missing


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    rulings, report = every_ruling(out)
    (out / "mk-puu.json").write_text(json.dumps(rulings, indent=1, ensure_ascii=False))
    report["compare"], missing = compare(rulings, Path("..") / "data")
    (out / "missing.json").write_text(json.dumps(missing, indent=1, ensure_ascii=False))
    text = json.dumps(report, indent=1, ensure_ascii=False)
    (out / "report.md").write_text(f"# Probe of www.mkri.id\n\n```json\n{text}\n```\n")
    print(text)


if __name__ == "__main__":
    main()
