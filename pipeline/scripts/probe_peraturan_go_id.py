"""Probe peraturan.go.id from GitHub Actions, read-only: whether it answers directly or which
free Indonesian proxies reach it, how complete its listing is against our records, and whether
its PDFs carry a text layer.

    uv run --with socksio python scripts/probe_peraturan_go_id.py [--sample N] [--out DIR]
    uv run --with socksio python scripts/probe_peraturan_go_id.py --laws perpres_32_2015,... [--out DIR]

``--laws`` skips the listing walk: it downloads every PDF each regulation's page links, keeps
them in DIR/pdfs for the run's artifact, and reports how sharp their pages are (the pixels of
the largest picture on a page), to find sharper copies of BPK's shrunken scans.

peraturan.go.id answers Indonesian IPs only (docs/sources.md). The proxies and their safeguards
are those of the typed-pdfs command (src/hukum_rapih/sources/proxies.py); each stage has a time
budget. report.md and probe.json in DIR (default: the current folder) are rewritten after every
stage. Nothing in data/ is changed.
"""

from __future__ import annotations

import hashlib
import json
import random
import re
import sys
import time
from pathlib import Path

import httpx
import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

from hukum_rapih.sources.proxies import Blocked, NotReached, Rotating, listed, reaches, working

DATA = HERE.parent.parent / "data"
STAGE_MINUTES = 25       # time budget of each listing walk and of the PDF sample


def get(client: Rotating, path: str) -> httpx.Response | None:
    """The 200 answer for ``path``, or None when no proxy got one."""
    try:
        return client.get(path)
    except NotReached:
        return None


def listing(client: Rotating, jenis: str) -> tuple[set[str], int, bool]:
    """Ids on the site's listing of ``jenis``, pages read, and whether the walk finished."""
    ids, page, until = set(), 1, time.monotonic() + STAGE_MINUTES * 60
    while time.monotonic() < until:
        r = get(client, f"/{jenis}?page={page}")
        if r is None:
            return ids, page - 1, False
        found = re.findall(rf'href="/id/{jenis}-no-([0-9a-z]+)-tahun-(\d{{4}})"', r.text)
        if not found:
            return ids, page - 1, True
        ids |= {f"{jenis}_{n}_{y}" for n, y in found}
        page += 1
    return ids, page - 1, False


def ours(jenis: str) -> dict[str, dict]:
    out = {}
    for p in (DATA / "peraturan" / jenis).glob("*/*/*.yaml"):
        out[p.stem] = yaml.safe_load(p.read_text())
    return out


def known_hashes() -> set[str]:
    path = DATA / "sources" / "manifests" / "peraturan.go.id.jsonl"
    return {json.loads(line)["sha256"] for line in path.read_text().splitlines() if line.strip()}


def text_layer(pdf: bytes) -> tuple[int, float]:
    """Pages, and characters of text per page in the PDF's own text layer (no OCR)."""
    import pymupdf

    doc = pymupdf.open(stream=pdf, filetype="pdf")
    chars = sum(len(page.get_text().strip()) for page in doc)
    return doc.page_count, chars / max(doc.page_count, 1)


def sharpness(pdf: bytes) -> tuple[int, int]:
    """Pages, and the median over pages of the long side in pixels of the page's largest picture
    (0 for a page without one)."""
    import pymupdf

    doc = pymupdf.open(stream=pdf, filetype="pdf")
    sides = sorted(max((max(i[2], i[3]) for i in page.get_images(full=True)), default=0) for page in doc)
    return doc.page_count, sides[len(sides) // 2] if sides else 0


def law_pdfs(client: Rotating, laws: list[str], out: Path) -> list[dict]:
    """Every PDF the page of each regulation in ``laws`` links, saved in ``out``, with its pages,
    text layer and sharpness."""
    rows, until = [], time.monotonic() + 3 * STAGE_MINUTES * 60
    for law in laws:
        if time.monotonic() > until:
            break
        jenis, nomor, tahun = law.split("_")
        r = get(client, f"/id/{jenis}-no-{nomor}-tahun-{tahun}")
        if r is None:
            rows.append({"id": law, "pdf": "not reached"})
            continue
        links = sorted(set(re.findall(r'href="(/files/[^"]+\.pdf)"', r.text, re.IGNORECASE)))
        if not links:
            rows.append({"id": law, "pdf": "no PDF link"})
        for link in links:
            got = get(client, link)
            if got is None or not got.content.startswith(b"%PDF"):
                rows.append({"id": law, "pdf": link, "pages": "download failed"})
                continue
            (out / link.rsplit("/", 1)[1]).write_bytes(got.content)
            pages, side = sharpness(got.content)
            rows.append({"id": law, "pdf": link, "pages": pages, "chars_per_page": round(text_layer(got.content)[1]),
                         "picture_px": side, "sha256": hashlib.sha256(got.content).hexdigest()})
    return rows


def sample_pdfs(client: Rotating, records: dict[str, dict], ids: list[str]) -> list[dict]:
    hashes, rows, until = known_hashes(), [], time.monotonic() + STAGE_MINUTES * 60
    for law in ids:
        if time.monotonic() > until:
            break
        jenis, nomor, tahun = law.split("_")
        r = get(client, f"/id/{jenis}-no-{nomor}-tahun-{tahun}")
        pdf = re.search(r'href="(/files/[^"]+\.pdf)"', r.text, re.IGNORECASE) if r else None
        got = get(client, pdf[1]) if pdf else None
        row = {"id": law, "bpk_ocr": bool(_text_version(records[law]).get("ocr"))}
        if got is None or not got.content.startswith(b"%PDF"):
            row["pdf"] = "not reached" if r is None else ("no PDF link" if not pdf else "download failed")
        else:
            pages, per_page = text_layer(got.content)
            sha = hashlib.sha256(got.content).hexdigest()
            row |= {"pdf": pdf[1], "pages": pages, "chars_per_page": round(per_page),
                    "sha256_known": sha in hashes}
        rows.append(row)
    return rows


def _text_version(rec: dict) -> dict:
    return next((v for v in rec.get("versions") or [] if v.get("text")), {})


def main(argv: list[str]) -> int:
    sample = int(argv[argv.index("--sample") + 1]) if "--sample" in argv else 20
    out = Path(argv[argv.index("--out") + 1]) if "--out" in argv else Path(".")
    out.mkdir(parents=True, exist_ok=True)
    report: dict = {}
    lines = ["# peraturan.go.id from GitHub Actions", ""]

    def write() -> None:            # after every stage, so a cancelled run still reports
        (out / "report.md").write_text("\n".join(lines) + "\n")
        (out / "probe.json").write_text(json.dumps(report, indent=1))
        print("\n".join(lines), flush=True)

    direct = reaches(None)
    report["direct_seconds"] = direct
    lines.append(f"Direct, no proxy: {f'reached in {direct:.1f} s' if direct else 'not reached'}")
    if direct:
        route: list[str | None] = [None]
    else:
        candidates = listed()
        route = working(candidates)
        report |= {"proxies_listed": len(candidates), "proxies_working": route,
                   "working_by_protocol": {k: sum(p.startswith(k) for p in route) for k in ("http", "socks4", "socks5")}}
        lines.append(f"Proxies listed: {len(candidates)}; reaching the site: {len(route)} "
                     f"{report['working_by_protocol']}")
    lines.append("")
    write()
    if not route:
        return 1

    client = Rotating(route)
    if "--laws" in argv:
        pdfs = out / "pdfs"
        pdfs.mkdir(exist_ok=True)
        try:
            rows = law_pdfs(client, argv[argv.index("--laws") + 1].split(","), pdfs)
        except Blocked as e:
            rows = []
            lines.append(f"Stopped: the site refused us ({e}).")
        report["laws"] = rows
        lines += ["| Regulation | PDF | Pages | Text chars per page | Picture long side (px, median) |",
                  "|---|---|---:|---:|---:|"]
        lines += [f"| {r['id']} | {r['pdf']} | {r.get('pages', '')} | {r.get('chars_per_page', '')} | "
                  f"{r.get('picture_px', '')} |" for r in rows]
        write()
        return 0
    try:
        lines += ["| Type | On the site | Ours | Both | Only the site | Only ours | Pages read | Walk complete |",
                  "|---|---:|---:|---:|---:|---:|---:|---|"]
        records: dict[str, dict] = {}
        for jenis in ("uu", "perppu"):
            site, pages, complete = listing(client, jenis)
            mine = ours(jenis)
            records |= mine
            report[jenis] = {"site": len(site), "ours": len(mine), "both": len(site & set(mine)),
                             "only_site": sorted(site - set(mine)), "only_ours": sorted(set(mine) - site),
                             "pages": pages, "complete": complete}
            lines.append(f"| {jenis} | {len(site)} | {len(mine)} | {len(site & set(mine))} | "
                         f"{len(site - set(mine))} | {len(set(mine) - site)} | {pages} | {complete} |")
            write()

        ocr = [k for k, r in records.items() if _text_version(r).get("ocr")]
        typed = [k for k, r in records.items() if _text_version(r) and not _text_version(r).get("ocr")]
        random.seed(20261128)
        picked = (random.sample(ocr, min(sample * 3 // 4, len(ocr)))
                  + random.sample(typed, min(sample // 4, len(typed))))
        rows = sample_pdfs(client, records, picked)
        report["sample"] = rows
        lines += ["", "## Sample PDFs (mostly laws whose BPK text needed OCR)", "",
                  "| Law | BPK text OCR'd | PDF | Pages | Text chars per page | sha256 already in our manifest |",
                  "|---|---|---|---:|---:|---|"]
        lines += [f"| {r['id']} | {r['bpk_ocr']} | {r['pdf']} | {r.get('pages', '')} | "
                  f"{r.get('chars_per_page', '')} | {r.get('sha256_known', '')} |" for r in rows]
    except Blocked as e:
        lines += ["", f"Stopped: the site refused us ({e})."]
        report["blocked"] = str(e)
    write()
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
