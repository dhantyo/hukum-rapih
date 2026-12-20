"""Read-only probe of the Constitutional Court's site (www.mkri.id), which sits behind a
Cloudflare managed challenge as BPK does (docs/sources.md): whether Scrapling's stealth browser
passes it from GitHub's runners, what its list of PUU rulings is made of (the page, the requests
it makes, the links to ruling PDFs), and whether the clearance then works in curl_cffi as BPK's
does (``sources/bpk_session.py``). Then every page of the list (its Next.js data: number, law
tested, amar, the kind of amar, date, PDF), and the granted rulings ("Mengabulkan …") that BPK's
list (``uji_materi``) lacks. The owner asked for MK's site on 2026-12-20, to find them.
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
from hukum_rapih.sources.bpk_session import Session

BASE = "https://www.mkri.id"
LIST = BASE + "/perkara/persidangan/putusan?jenis=PUU"
PAGES = (LIST, LIST + "&page=2", LIST + "&perPage=100")
PDF_RE = re.compile(r"""["'](https?://[^"']+?\.pdf|/[^"']+?\.pdf)["']""", re.IGNORECASE)
RULING_RE = re.compile(r'\{"jenisnya":.*?"link_hit":"[^"]*"\}')
TOTAL_RE = re.compile(r'"totalPages":(\d+)')
NUMBER_RE = re.compile(r"^([\d\s,-]+)/PUU-[IVXL]+/(\d{4})")
KEPT = ("no_perkara", "pokok_perkara", "amar_putusan", "status", "date", "supporting_file")


def in_browser(out: Path) -> dict:
    """The list page as the stealth browser renders it, and every request it makes."""
    from scrapling.fetchers import StealthyFetcher

    seen: list[dict] = []
    found: dict = {}

    def watch(page):
        page.on("response", lambda r: seen.append(
            {"url": r.url, "status": r.status, "type": r.headers.get("content-type", "")}))
        page.reload(wait_until="networkidle")
        found["html"] = page.content()
        found["cookies"] = {c["name"]: c["value"] for c in page.context.cookies()}
        found["ua"] = page.evaluate("navigator.userAgent")
        return page

    StealthyFetcher.fetch(LIST, headless=False, real_chrome=True, solve_cloudflare=True,
                          timeout=120_000, page_action=watch)
    (out / "browser.html").write_text(found.get("html", ""))
    (out / "requests.json").write_text(json.dumps(seen, indent=1))
    state = out / "session.json"
    if "cf_clearance" in found.get("cookies", {}):
        state.write_text(json.dumps({"cookies": found["cookies"], "ua": found["ua"]}))
    return {"browser_bytes": len(found.get("html", "")), "requests": len(seen),
            "json_requests": [s["url"] for s in seen if "json" in s["type"]][:40],
            "cleared": state.exists()}


def with_curl(out: Path) -> list[dict]:
    """Each list page fetched again with the browser's clearance, outside the browser."""
    session = Session(delay=3, max_clearances=1, state=out / "session.json", base=BASE)
    report = []
    for i, url in enumerate(PAGES):
        try:
            r = session.get(url, retries=2, timeout=120)
        except Exception as e:  # noqa: BLE001 - a probe reports every failure and goes on
            report.append({"url": url, "error": repr(e)[:300]})
            continue
        (out / f"page-{i}.html").write_text(r.text)
        pdfs = sorted(set(PDF_RE.findall(r.text)))
        report.append({"url": url, "status": r.status_code, "bytes": len(r.text),
                       "pdfs": len(pdfs), "first_pdfs": pdfs[:10]})
    return report


def every_ruling(out: Path) -> list[dict]:
    """Every PUU ruling MK lists, page by page, without the applicants' names."""
    session = Session(delay=3, max_clearances=2, state=out / "session.json", base=BASE)
    rulings: dict[int, dict] = {}
    page, pages = 1, 1
    while page <= pages:
        text = session.get(f"{LIST}&perPage=100&page={page}", timeout=120).text.replace('\\"', '"')
        pages = int(m[1]) if (m := TOTAL_RE.search(text)) else pages
        for found in RULING_RE.finditer(text):
            ruling = json.loads(found[0])
            rulings[ruling["putusancode"]] = {k: ruling.get(k) for k in KEPT}
        page += 1
    return sorted(rulings.values(), key=lambda r: r["date"] or "")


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
    report: dict = {}
    try:
        report["browser"] = in_browser(out)
    except Exception as e:  # noqa: BLE001 - the curl stage still runs and both are reported
        report["browser"] = {"error": repr(e)[:500]}
    report["curl"] = with_curl(out)
    try:
        rulings = every_ruling(out)
        (out / "mk-puu.json").write_text(json.dumps(rulings, indent=1, ensure_ascii=False))
        report["compare"], missing = compare(rulings, Path("..") / "data")
        (out / "missing.json").write_text(json.dumps(missing, indent=1, ensure_ascii=False))
    except Exception as e:  # noqa: BLE001 - the stages before are still reported
        report["compare"] = {"error": repr(e)[:500]}
    text = json.dumps(report, indent=1, ensure_ascii=False)
    (out / "report.md").write_text(f"# Probe of www.mkri.id\n\n```json\n{text}\n```\n")
    print(text)


if __name__ == "__main__":
    main()
