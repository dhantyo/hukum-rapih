"""How well the UU parser reads the stored texts of another regulation type (plan step 7 in
docs/plan-one-akn-structure-2026-12.md): each regulation's stored files are parsed in name order,
as one law, and run through the self-checks (src/hukum_rapih/checks.py). Nothing is written to
data/.

    uv run python scripts/type_report.py pp|perpres [--out report.tsv] [--sample N]

Prints how many regulations give pasal, how many fail each check, and a few examples of each
failure; --out writes one row per regulation. Files are read in name order (pp_1_2021,
pp_1_2021_2, …), not in a record's file_order (decision 0023): PP and Perpres have no records yet.
"""

from __future__ import annotations

import argparse
import random
import re
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

from hukum_rapih.akn.bluebell import to_bluebell
from hukum_rapih.checks import CHECKS, run_checks, words
from hukum_rapih.pdf.extract import clean_lines
from hukum_rapih.pdf.structure import parse_files
from hukum_rapih.pdf.tables import printed
from hukum_rapih.textstore import lines_of

STORE = HERE.parent.parent / "data" / "sources" / "text"
REGULATION = re.compile(r"^([a-z]+_[0-9a-z]+_\d{4})(?:_(.+))?$")   # pp_22_2021, then a file's suffix
EXAMPLES = 5


def regulations(jenis: str) -> dict[str, list[Path]]:
    """Each regulation's stored ``.yaml`` files, the main file first, then by suffix in number order."""
    found: dict[str, list[Path]] = {}
    for meta in STORE.joinpath(jenis).glob("*/*.yaml"):
        if m := REGULATION.match(meta.stem):
            found.setdefault(m[1], []).append(meta)
    suffix = lambda meta: [int(p) if p.isdigit() else p for p in re.split(r"_", REGULATION.match(meta.stem)[2] or "0")]
    return {reg: sorted(files, key=suffix) for reg, files in sorted(found.items())}


def measure(item: tuple[str, list[Path]]) -> dict:
    """One regulation's parse: its pasal and the checks it fails, or the error the parse raised."""
    reg, files = item
    jenis, number, year = reg.split("_")
    row = {"id": reg, "files": len(files), "pasal": 0, "failed": {}, "coverage": None, "error": ""}
    try:
        stats: dict = {}
        cleaned = [clean_lines(lines_of(meta, stats), stats) for meta in files]
        doc = parse_files(cleaned)
        text = to_bluebell(doc)
        lines = [line for file in cleaned for line in file]
        checks = run_checks({"id": reg, "akn": f"/akn/id/act/{jenis}/{year}/{number}"}, text,
                            words("\n".join(map(printed, lines))))
    except Exception as e:  # noqa: BLE001 - one that breaks the parser is a row of the report
        return row | {"error": f"{type(e).__name__}: {e}"[:200]}
    return row | {"pasal": doc.pasal_count, "failed": checks.failed, "coverage": checks.word_coverage}


def report(rows: list[dict]) -> None:
    total = len(rows)
    errors = [r for r in rows if r["error"]]
    no_pasal = [r for r in rows if not r["error"] and not r["pasal"]]
    clean = [r for r in rows if not r["error"] and r["pasal"] and not r["failed"]]
    print(f"{total} regulations: {len(clean)} pass every check, {len(no_pasal)} give no pasal, "
          f"{len(errors)} break the parser")
    failing = Counter(name for r in rows for name in r["failed"])
    for spec in CHECKS:
        if n := failing[spec.name]:
            hits = [r for r in rows if spec.name in r["failed"]]
            print(f"\n{spec.name}: {n} ({n / total:.1%})")
            for r in hits[:EXAMPLES]:
                print(f"  {r['id']}: {r['failed'][spec.name][:150]}")
    for title, group, field in (("no pasal", no_pasal, "files"), ("parser errors", errors, "error")):
        if group:
            print(f"\n{title}: {len(group)}")
            for r in group[:EXAMPLES]:
                print(f"  {r['id']}: {r[field]}")


def write_tsv(rows: list[dict], out: Path) -> None:
    with out.open("w") as f:
        f.write("id\tfiles\tpasal\tcoverage\tfailed\terror\n")
        for r in rows:
            f.write(f"{r['id']}\t{r['files']}\t{r['pasal']}\t{r['coverage'] or ''}\t"
                    f"{','.join(r['failed'])}\t{r['error']}\n")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("jenis", choices=["pp", "perpres"])
    ap.add_argument("--out", type=Path, help="write one row per regulation (TSV)")
    ap.add_argument("--sample", type=int, help="measure N regulations picked at random (seed 0)")
    args = ap.parse_args()
    items = list(regulations(args.jenis).items())
    if args.sample:
        items = random.Random(0).sample(items, min(args.sample, len(items)))
    with Pool() as pool:
        rows = pool.map(measure, items, chunksize=8)
    report(rows)
    if args.out:
        write_tsv(rows, args.out)


if __name__ == "__main__":
    main()
