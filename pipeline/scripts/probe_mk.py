"""Read-only probe of the Constitutional Court's site (www.mkri.id), which sits behind a
Cloudflare managed challenge as BPK does (docs/sources.md): whether Scrapling's stealth browser
passes it from GitHub's runners, what its list of PUU rulings is made of (the page, the requests
it makes, the links to ruling PDFs), and whether the clearance then works in curl_cffi as BPK's
does (``sources/bpk_session.py``). The owner asked for MK's site on 2026-12-20, to find the
granted rulings BPK's list lacks. Everything is written to ``--out``; nothing is committed.

    xvfb-run -a uv run python scripts/probe_mk.py --out /tmp/probe-mk
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from hukum_rapih.sources.bpk_session import Session

BASE = "https://www.mkri.id"
LIST = BASE + "/perkara/persidangan/putusan?jenis=PUU"
PAGES = (LIST, LIST + "&page=2", LIST + "&perPage=100")
PDF_RE = re.compile(r"""["'](https?://[^"']+?\.pdf|/[^"']+?\.pdf)["']""", re.IGNORECASE)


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
    text = json.dumps(report, indent=1, ensure_ascii=False)
    (out / "report.md").write_text(f"# Probe of www.mkri.id\n\n```json\n{text}\n```\n")
    print(text)


if __name__ == "__main__":
    main()
