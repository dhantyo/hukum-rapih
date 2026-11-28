"""How well amending laws are read (decision 0010, rule R7), from the ``history`` of every
amended law in data/: complete latest versions, pasal and changes whose new wording could not be
read, and instructions not applied.

    uv run python scripts/amendment_report.py [--json out.json] [--against before.json] [--detail]

It reads the stored histories only. To measure new code, run ``hukum-rapih relations`` first
(``.github/workflows/amendments.yml`` measures before and after, and commits nothing).
--against prints a column with the numbers of an earlier --json and the laws whose numbers
changed; --detail adds every law not complete, every instruction not applied that affects
wording and every change whose wording could not be read.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))

from hukum_rapih.amendments import instructions
from hukum_rapih.records import load_record

DATA = HERE.parent.parent / "data"

TOTALS = {                                        # key -> label, in the order printed
    "laws": "Laws with a history",
    "complete": "Latest merged version complete",
    "points": "Merged points",
    "unreadable": "Pasal not read (summed over merged points)",
    "missing": "Merged points missing an earlier amendment",
    "changes": "Changes",
    "unreadable_changes": "Changes whose wording could not be read",
    "wording": "Instructions not applied that affect wording",
    "other": "Instructions not applied: headings, Penjelasan",
}


def why_incomplete(points: list[dict]) -> str:
    """The first reason the latest merged version is not complete, as ``history.py`` decides."""
    latest = points[-1]
    if latest.get("complete"):
        return ""
    if not points[0].get("text"):
        return "no base text"
    if any(p.get("missing_before") for p in points[1:]):
        return "missing amendment"
    if latest.get("unreadable"):
        return "pasal not read"
    return "instruction not applied"


def measure(history: dict) -> dict:
    merged = [p for p in history["points"] if p["kind"] == "gabungan"]
    not_applied = [n for p in merged for n in p.get("not_applied") or []]
    return {
        "laws": 1,
        "complete": int(bool(history["points"][-1].get("complete"))),
        "points": len(merged),
        "unreadable": sum(len(p.get("unreadable") or []) for p in merged),
        "missing": sum(1 for p in merged if p.get("missing_before")),
        "changes": len(history["changes"]),
        "unreadable_changes": sum(1 for c in history["changes"] if c["wording"] == "unreadable"),
        "wording": sum(1 for n in not_applied if n["affects_wording"]),
        "other": sum(1 for n in not_applied if not n["affects_wording"]),
        "why": why_incomplete(history["points"]),
    }


def histories(data_dir: Path) -> tuple[dict[str, dict], dict[str, Path]]:
    """Every stored history, and where each law's latest text is."""
    out, texts = {}, {}
    for path in sorted((data_dir / "peraturan").glob("*/*/*/*.yaml")):
        rec = load_record(path)
        if rec.get("history"):
            out[rec["id"]] = rec["history"]
        versions = [v for v in rec.get("versions") or [] if v.get("text")]
        if versions:
            texts[rec["id"]] = path.parent / versions[-1]["text"]
    return out, texts


def total(laws: dict[str, dict]) -> dict[str, int]:
    return {k: sum(m[k] for m in laws.values()) for k in TOTALS}


def report(laws: dict[str, dict], before: dict | None) -> list[str]:
    totals = total(laws)
    then = (before or {}).get("totals", {})
    head = "| | now | before |\n|---|---|---|" if before else "| | now |\n|---|---|"
    rows = [f"| {label} | {totals[k]} |" + (f" {then.get(k, '-')} |" if before else "")
            for k, label in TOTALS.items()]
    why: dict[str, int] = {}
    for m in laws.values():
        if m["why"]:
            why[m["why"]] = why.get(m["why"], 0) + 1
    lines = ["## Amending laws read (decision 0010, rule R7)", "", head, *rows, "",
             "Latest version not complete, by first reason: "
             + (", ".join(f"{k} {v}" for k, v in sorted(why.items(), key=lambda kv: -kv[1])) or "none")]
    if before:
        old = before.get("laws", {})
        moved = [k for k in sorted(set(laws) | set(old))
                 if {x: v for x, v in laws.get(k, {}).items() if x != "why"}
                 != {x: v for x, v in old.get(k, {}).items() if x != "why"}]
        lines += ["", f"### Laws whose numbers changed: {len(moved)}", "",
                  "| Law | complete | pasal not read | changes not read | not applied (wording) |",
                  "|---|---|---|---|---|"]
        for k in moved:
            a, b = old.get(k, {}), laws.get(k, {})
            lines.append(f"| {k} | " + " | ".join(
                f"{a.get(x, '-')} → {b.get(x, '-')}"
                for x in ("complete", "unreadable", "unreadable_changes", "wording")) + " |")
    return lines


def detail(data: dict[str, dict], laws: dict[str, dict], texts: dict[str, Path]) -> list[str]:
    lines = ["", "### Not complete", "", "| Law | why | pasal not read | not applied (wording) |",
             "|---|---|---|---|"]
    lines += [f"| {k} | {m['why']} | {m['unreadable']} | {m['wording']} |"
              for k, m in laws.items() if m["why"]]
    lines += ["", "### Instructions not applied that affect wording", "",
              "| Law | by | n | header |", "|---|---|---|---|"]
    for k, h in data.items():
        for p in h["points"][1:]:
            for n in p.get("not_applied") or []:
                if n["affects_wording"]:
                    header = n["header"].replace("|", "\\|")
                    lines.append(f"| {k} | {n['by']} | {n['instruction']} | {header} |")
    lines += ["", "### Changes whose wording could not be read", "",
              "| Law | by | n | pasal | instruction |", "|---|---|---|---|---|"]
    read: dict[str, list] = {}                   # the amending laws' instructions, read once
    for k, h in data.items():
        unread: dict[tuple[str, int | None], list[str]] = {}
        for c in h["changes"]:
            if c["wording"] == "unreadable":
                unread.setdefault((c["by"], c["instruction"]), []).append(c["pasal"])
        for (by, n), nums in unread.items():
            if by not in read:
                read[by] = instructions(texts[by].read_text()) if by in texts else []
            header = read[by][n - 1].header[:150].replace("|", "\\|") if n and n <= len(read[by]) else "-"
            lines.append(f"| {k} | {by} | {n} | {', '.join(nums)} | {header} |")
    return lines


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--data-dir", type=Path, default=DATA)
    ap.add_argument("--json", type=Path, help="write the numbers here")
    ap.add_argument("--against", type=Path, help="the --json of an earlier run, to compare")
    ap.add_argument("--detail", action="store_true")
    args = ap.parse_args()

    data, texts = histories(args.data_dir)
    laws = {k: measure(h) for k, h in data.items()}
    before = json.loads(args.against.read_text()) if args.against else None
    lines = report(laws, before) + (detail(data, laws, texts) if args.detail else [])
    print("\n".join(lines))
    if args.json:
        args.json.write_text(json.dumps({"totals": total(laws), "laws": laws}, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
