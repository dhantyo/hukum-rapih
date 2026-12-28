"""How well the Penjelasan of each law is read (decision 0021): four numbers over Bluebell texts
(docs/research-mk-relations-2026-11.md, "Penjelasan"), and with ``--reparse`` the same numbers
for a fresh parse with the parser of a git ref and with the working tree's.

    uv run python scripts/penjelasan_report.py [--json out.json] [--against before.json] [--detail]
    uv run python scripts/penjelasan_report.py --reparse DIR [--base REF] [--sample N] [--jobs N] [id ...]

Without ``--reparse`` it reads the stored texts in data/; ``--against`` adds a column with the
numbers of an earlier ``--json`` and lists the texts whose numbers changed. With ``--reparse`` it
reads each law's PDF and its separate Penjelasan files from the Hugging Face mirror of BPK, as
``scripts/compare_reparse.py`` does, through the PDF's own text layer (no OCR: both parsers read
the same lines), parses them with the parser of REF and with the working tree's, writes
DIR/base/<id>.txt and DIR/new/<id>.txt, and prints the numbers of the stored texts, of REF's and of
the working tree's parse of the laws read, the laws whose numbers changed, and the self-checks
(checks.py, decision 0026) a new text fails that REF's passes: the replacements the import's gate
would refuse. Read-only for data/. Prints Markdown (the workflow appends it to the job summary).
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

DATA = HERE.parent.parent / "data"

NUMBERS = {                                 # key -> label, in the order printed
    "texts": "Texts",
    "penjelasan": "With a Penjelasan",
    "no_parts": "Neither Umum nor Pasal demi Pasal",
    "no_pasal": "No pasal in the Penjelasan, the law has pasal",
    "long": "A paragraph over 3,000 characters",
    "inline_list": "An \"a. … b. …\" list inside one paragraph",
}
LONG = 3000
# "a." and later "b.", each before a word in small letters, in one paragraph (2026-11-27: 491 texts)
INLINE_LIST = re.compile(r"(?:^|\s)a\.\s+[a-z].*?\sb\.\s+[a-z]")
STRUCTURE = re.compile(r"^(?:PART|ART|PARA|BLOCKLIST|ITEM|POINT)\b")


def sections(text: str) -> tuple[list[str], list[str] | None]:
    """The body's lines and the Penjelasan's (None when there is none)."""
    body, penjelasan, part = [], None, None
    for line in text.splitlines():
        if line.startswith("ATTACHMENT "):
            part = "penjelasan" if line == "ATTACHMENT Penjelasan" else None
            penjelasan = [] if part else penjelasan
        elif line in ("BODY", "CONCLUSIONS"):
            part = "body" if line == "BODY" else None
        elif part == "body":
            body.append(line.strip())
        elif part == "penjelasan":
            penjelasan.append(line.strip())
    return body, penjelasan


def measure(text: str) -> dict[str, int]:
    body, pj = sections(text)
    if pj is None:
        return {"texts": 1} | dict.fromkeys(list(NUMBERS)[1:], 0)
    paragraphs = [line for line in pj if line and not STRUCTURE.match(line)]
    return {
        "texts": 1,
        "penjelasan": 1,
        "no_parts": int("PART I - UMUM" not in pj and "PART II - PASAL DEMI PASAL" not in pj),
        "no_pasal": int(not any(ln.startswith("ART ") for ln in pj) and any(ln.startswith("ART ") for ln in body)),
        "long": int(any(len(p) > LONG for p in paragraphs)),
        "inline_list": int(any(INLINE_LIST.search(p) for p in paragraphs)),
    }


def total(texts: dict[str, dict]) -> dict[str, int]:
    return {k: sum(m[k] for m in texts.values()) for k in NUMBERS}


def stored_texts(data: Path) -> dict[str, Path]:
    """Every stored text, by its version id (the file name)."""
    return {p.stem: p for p in sorted((data / "peraturan").glob("*/*/*/*.txt"))}


def table(columns: dict[str, dict[str, int]]) -> list[str]:
    return [f"| | {' | '.join(columns)} |", "|---|" + "---|" * len(columns),
            *(f"| {label} | " + " | ".join(str(c.get(k, "-")) for c in columns.values()) + " |"
              for k, label in NUMBERS.items())]


def changed(old: dict[str, dict], new: dict[str, dict], limit: int) -> list[str]:
    moved = [k for k in sorted(set(old) | set(new)) if old.get(k) != new.get(k)]
    keys = list(NUMBERS)[2:]
    lines = [f"### Texts whose numbers changed: {len(moved)}", "",
             "| Text | " + " | ".join(NUMBERS[k] for k in keys) + " |", "|---|" + "---|" * len(keys)]
    lines += [f"| {t} | " + " | ".join(f"{old.get(t, {}).get(k, '-')} → {new.get(t, {}).get(k, '-')}"
                                       for k in keys) + " |" for t in moved[:limit]]
    return lines + (["", f"… {len(moved) - limit} more"] if len(moved) > limit else [])


# --------------------------------------------------------------------------- --reparse

BASE = None             # the parser module of --base, in each worker


def load_base(ref: str) -> None:
    from parser_identity import base_parser

    global BASE
    BASE = base_parser(ref)


def reparse(law: str, out: Path) -> dict:
    """Both parses of one law, written out; their numbers and the self-checks they fail."""
    # imported here: the stored texts' numbers need neither PyMuPDF nor the mirror
    from collections import Counter

    from compare_reparse import pdfs_for, record_path

    from hukum_rapih.akn.bluebell import to_bluebell
    from hukum_rapih.checks import read_words, run_checks
    from hukum_rapih.pdf.extract import clean_lines, page_lines
    from hukum_rapih.pdf.structure import parse_files
    from hukum_rapih.records import load_record

    try:
        rec = load_record(record_path(law))
        pdf, extra, _ = pdfs_for(law, rec)
        files = [clean_lines(page_lines(path, ocr=False)) for path in (pdf, *extra)]
    except (SystemExit, Exception) as e:  # noqa: BLE001 - not in the mirror, or a PDF that does not open
        return {"law": law, "skipped": f"{type(e).__name__}: {str(e)[:100]}"}
    pdf_words = sum((read_words(lines, []) for lines in files), Counter())
    result = {"law": law}
    for name, parse in (("base", BASE.parse_files), ("new", parse_files)):
        try:
            text = to_bluebell(parse(files))
        except Exception as e:  # noqa: BLE001 - a crash is a result to compare too
            text = f"error: {type(e).__name__}: {e}\n"
        (out / name / f"{law}.txt").write_text(text, encoding="utf-8")
        checks = run_checks(rec, text, pdf_words)
        result[name] = {"numbers": measure(text), "failed": sorted(checks.failed), "passed": sorted(checks.passed)}
    result["worse"] = [c for c in result["new"]["failed"] if c in result["base"]["passed"]]
    result["better"] = [c for c in result["base"]["failed"] if c in result["new"]["passed"]]
    return result


def laws_to_read(data: Path, ids: list[str], sample: int, seed: int) -> list[str]:
    """``ids``, or every law with a stored text (``sample`` of them at random)."""
    if ids:
        return ids
    laws = sorted({p.parent.name for p in stored_texts(data).values()})
    return sorted(random.Random(seed).sample(laws, sample)) if 0 < sample < len(laws) else laws


def reparse_report(args) -> list[str]:
    out = args.reparse
    for name in ("base", "new"):
        (out / name).mkdir(parents=True, exist_ok=True)
    laws = laws_to_read(args.data_dir, args.ids, args.sample, args.seed)
    with ProcessPoolExecutor(args.jobs, initializer=load_base, initargs=(args.base,)) as pool:
        results = list(pool.map(reparse, laws, [out] * len(laws), chunksize=4))
    read = [r for r in results if "skipped" not in r]
    skipped = [r for r in results if "skipped" in r]
    paths = stored_texts(args.data_dir)
    stored_all = {t: measure(p.read_text(encoding="utf-8")) for t, p in paths.items()}
    latest = {p.parent.name: t for t, p in paths.items()}         # in date order: the last one stays
    stored_read = {r["law"]: stored_all[latest[r["law"]]] for r in read if r["law"] in latest}
    base = {r["law"]: r["base"]["numbers"] for r in read}
    new = {r["law"]: r["new"]["numbers"] for r in read}
    worse = [r for r in read if r["worse"]]
    better = [r for r in read if r["better"]]
    (out / "results.json").write_text(json.dumps(results, indent=1), encoding="utf-8")
    lines = ["## Penjelasan read (decision 0021)", "",
             (f"Laws read from their PDFs: {len(read)} of {len(laws)} ({len(skipped)} skipped: not in the "
              f"mirror or not readable). Text layer only, no OCR."), "",
             *table({"stored, all": total(stored_all), "stored, laws read": total(stored_read),
                     args.base: total(base), "this tree": total(new)}), "",
             (f"Self-checks: the new text fails a check {args.base}'s passes in {len(worse)} laws, "
              f"passes one it fails in {len(better)}."), ""]
    lines += [f"- worse: {r['law']}: {', '.join(r['worse'])}" for r in worse]
    lines += [f"- better: {r['law']}: {', '.join(r['better'])}" for r in better[:args.limit]]
    return lines + ["", *changed(base, new, args.limit)]


# --------------------------------------------------------------------------- main

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--data-dir", type=Path, default=DATA)
    ap.add_argument("--json", type=Path, help="write the stored texts' numbers here")
    ap.add_argument("--against", type=Path, help="the --json of an earlier run, to compare")
    ap.add_argument("--detail", action="store_true", help="list the texts behind each number")
    ap.add_argument("--reparse", type=Path, metavar="DIR", help="parse the PDFs; write both texts here")
    ap.add_argument("--base", default="origin/main", help="git ref of the parser to compare with")
    ap.add_argument("--sample", type=int, default=0, help="this many laws at random (0: all)")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--limit", type=int, default=200, help="rows of the changed-texts table")
    ap.add_argument("ids", nargs="*", help="law ids to reparse (default: every law with a stored text)")
    args = ap.parse_args()

    if args.reparse:
        print("\n".join(reparse_report(args)))
        return 0
    texts = {t: measure(p.read_text(encoding="utf-8")) for t, p in stored_texts(args.data_dir).items()}
    before = json.loads(args.against.read_text()) if args.against else None
    columns = {"now": total(texts)} | ({"before": before["totals"]} if before else {})
    lines = ["## Penjelasan read (decision 0021)", "", *table(columns)]
    if before:
        lines += ["", *changed(before["texts"], texts, args.limit)]
    if args.detail:
        lines += ["", *(f"- {NUMBERS[k]}: {' '.join(t for t, m in texts.items() if m[k])}"
                        for k in list(NUMBERS)[2:])]
    print("\n".join(lines))
    if args.json:
        args.json.write_text(json.dumps({"totals": total(texts), "texts": texts}, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
