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
from collections import Counter
from pathlib import Path

from hukum_rapih.records import load_record
from hukum_rapih.relations import cite_id
from hukum_rapih.rulings import CITE_RE

BASE = "https://www.mkri.id"
LIST = BASE + "/perkara/persidangan/putusan?jenis=PUU"
DELAY_MS = 3000                             # between pages, as BPK's session waits
PAGE_MS = 120_000
ALL_MS = 1_200_000                          # the browser's whole visit: 120 s read 3 of 27 pages
RULING_RE = re.compile(r'\{"jenisnya":.*?"link_hit":"[^"]*"\}')
TOTAL_RE = re.compile(r'"totalPages":(\d+)')
NUMBER_RE = re.compile(r"^([\d\s,-]+)/PUU-[IVXL]+/(\d{4})")
KEPT = ("no_perkara", "pokok_perkara", "amar_putusan", "status", "date", "supporting_file")


def every_ruling(out: Path) -> tuple[list[dict], dict]:
    """Every PUU ruling MK lists, page by page, read in the stealth browser that passed the check
    (its clearance in curl_cffi was challenged again on 2026-12-20, unlike BPK's), without the
    applicants' names; and what each page answered."""
    from scrapling.fetchers import StealthyFetcher

    rulings: dict[int, dict] = {}
    pages: list[dict] = []

    def read_all(page):
        total, number = 1, 1
        while number <= total:
            answer = page.goto(f"{LIST}&perPage=100&page={number}", timeout=PAGE_MS)
            text = page.content().replace('\\"', '"')
            total = int(m[1]) if (m := TOTAL_RE.search(text)) else total
            found = [json.loads(f[0]) for f in RULING_RE.finditer(text)]
            rulings.update({r["putusancode"]: {k: r.get(k) for k in KEPT} for r in found})
            pages.append({"page": number, "of": total, "status": answer and answer.status,
                          "rulings": len(found)})
            if number == 1:
                (out / "page-1.html").write_text(page.content())
            number += 1
            page.wait_for_timeout(DELAY_MS)
        return page

    StealthyFetcher.fetch(LIST, headless=False, real_chrome=True, solve_cloudflare=True,
                          timeout=ALL_MS, page_action=read_all)
    return sorted(rulings.values(), key=lambda r: r["date"] or ""), {"pages": pages}


def _key(number: str) -> tuple[frozenset[int], str] | None:
    """A ruling's case numbers and year: "001-021-022/PUU-I/2003" as ({1, 21, 22}, "2003")."""
    m = NUMBER_RE.match(number.strip())
    return (frozenset(int(n) for n in re.findall(r"\d+", m[1])), m[2]) if m else None


def bpk_rulings(data_dir: Path) -> list[tuple[frozenset[int], str]]:
    return [k for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml"))
            if path.stem == path.parent.name
            for r in load_record(path).get("uji_materi") or [] if (k := _key(r["putusan"]))]


def compare(rulings: list[dict], data_dir: Path) -> tuple[dict, list[dict]]:
    """The granted rulings by year, and those BPK's list lacks, with the law each tests."""
    known = bpk_rulings(data_dir)
    laws = {p.stem for p in (data_dir / "peraturan").glob("*/*/*/*.yaml") if p.stem == p.parent.name}
    granted = [r for r in rulings if (r["status"] or "").startswith("Mengabulkan")]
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
