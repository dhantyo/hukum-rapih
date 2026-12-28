"""Relationships between regulations: which law amends, revokes or enacts which.

Three sources, all already in data/ (no download needed):

1. Titles ("tentang"): "PERUBAHAN KEDUA ATAS UNDANG-UNDANG NOMOR 11 TAHUN 2008 ...",
   "MENGUBAH DAN MENAMBAH UNDANG-UNDANG NO. 12 TAHUN 1956", "PENCABUTAN UNDANG-UNDANG ...",
   "PENETAPAN PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 2 TAHUN 2022 ... MENJADI
   UNDANG-UNDANG".
2. The amending law's own text, which states what it changes: "Ketentuan ayat (3) Pasal 31
   diubah", "disisipkan 2 (dua) pasal, yakni Pasal 45A dan Pasal 45B", "Pasal 9 dihapus".
3. A UU's or Perppu's closing provisions and decision clause, which state what they revoke
   ("Undang-Undang Nomor 5 Tahun 1962 … dicabut dan dinyatakan tidak berlaku"); read by
   ``revocations.py`` into the record's ``relations`` (decision 0031), each marked ``clean`` or
   ``reported``. A clean revocation of a whole law is also a ``revokes`` below.
4. An omnibus law's lead-ins, which name each law it amends (``omnibus.py``), into ``relations``
   (decision 0083), and into ``amends`` for the laws its changes are merged into (decision 0084).

Written into each record's ``relationships``: the amending law gets ``amends`` (with the pasal it
changes), ``revokes`` and ``enacts``; the target gets ``amended_by`` / ``revoked_by`` /
``enacted_by``. Keppres 150/1959 ``reinstates`` the UUD 1945 and ``ends`` the UUDS 1950
(decision 0027); those keys are written only where they are not empty. Recomputed from scratch
on every run, so it is idempotent.
"""

from __future__ import annotations

import re
from pathlib import Path

from .records import load_record, save_record

ORDINAL = {"KEDUA": 2, "KETIGA": 3, "KEEMPAT": 4, "KELIMA": 5, "KEENAM": 6, "KETUJUH": 7,
           "KEDELAPAN": 8, "KESEMBILAN": 9, "KESEPULUH": 10}

# A citation of a law: "UNDANG-UNDANG NOMOR 11 TAHUN 2008", "UNDANG-UNDANG NO. 12 TAHUN 1956",
# "UNDANG-UNDANG NOMOR 7 DRT TAHUN 1956", "UNDANG-UNDANG DARURAT NO. 3 TAHUN 1953",
# "UNDANG-UNDANG 32 TAHUN 2004" (Perppu 3/2005's title, without "Nomor"),
# "PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG NOMOR 2 TAHUN 2022".
CITE = (r"(?P<kind>PERATURAN\s+PEMERINTAH\s+PENGGANTI\s+UNDANG[\s-]*UNDANG|UNDANG[\s-]*UNDANG"
        r"(?:\s+DARURAT)?)(?:\s+REPUBLIK\s+INDONESIA)?\s+(?:(?:NOMOR|NO\.?)\s*)?(?P<num>\d+[A-Z]?)"
        r"(?P<drt>\s*DRT\.?)?\s*,?\s*TAHUN\s*(?P<year>\d{4})")
AMEND_RE = re.compile(
    r"(?:PERUBAHAN(?:\s+(?P<ord>KEDUA|KETIGA|KEEMPAT|KELIMA|KEENAM|KETUJUH|KEDELAPAN|KESEMBILAN"
    r"|KESEPULUH))?(?:\s+ATAS|\s+DAN\s+(?:PENYEMPURNAAN|TAMBAHAN)(?:\s+ATAS)?)?|MENGUBAH"
    r"(?:\s+DAN\s+MENAMBAH)?|MERUBAH)\s+(?:BEBERAPA\s+(?:PASAL|KETENTUAN)\s+(?:DALAM|DARI)\s+)?"
    + CITE)
REVOKE_RE = re.compile(r"(?:PENCABUTAN|MENCABUT)\s+" + CITE)
# BPK's short form of a citation in a title: "PERUBAHAN KEDUA UU 32-2004", "PENETAPAN PERPU 3-2005
# ... MENJADI UU" (2026-12-15: UU 12/2008 and 89 other titles named no law they amend or enact)
SHORT_CITE_RE = re.compile(r"\b(UU|PERPP?U)\s+(\d+[A-Z]?)-(\d{4})\b")
SHORT_KIND = {"UU": "UNDANG-UNDANG", "PERPU": "PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG",
              "PERPPU": "PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG"}
# "MENJADI UNDANG.UNDANG" as UU 7/2023's title prints it
ENACT_RE = re.compile(r"^PENETAPAN\s+\"?" + CITE + r".*?(?:MENJADI|SEBAGAI)\s+UNDANG[\s.-]*UNDANG",
                      re.DOTALL)

# Keppres 150/1959, the decree of 5 July 1959: "Menetapkan Undang-Undang Dasar 1945 berlaku lagi
# …, dan tidak berlakunya lagi Undang-Undang Dasar Sementara". UU 7/1950 enacts the UUDS 1950.
UUD = "uud_1945"
UUDS = "uu_7_1950"
REINSTATE_RE = re.compile(r"UNDANG[\s-]*UNDANG\s+DASAR\s+(?:19)?45\s+BERLAKU\s+(?:LAGI|KEMBALI)")
END_UUDS_RE = re.compile(r"TIDAK\s+BERLAKU(?:NYA|NJA)?\s+LAGI\s+UNDANG[\s-]*UNDANG\s+DASAR\s+SEMENTARA")
REVERSE = {"reinstates": "reinstated_by", "ends": "ended_by"}
FORCE_KEYS = (*REVERSE, *REVERSE.values())

# Amendment instructions in the amending law's text.
CHANGED_RE = re.compile(r"Ketentuan\s+(.{0,240}?)\s+diubah", re.DOTALL)
BETWEEN_RE = re.compile(r"Di\s+antara\s+(.{0,160}?)\s+disisipkan", re.DOTALL)
INSERTED_RE = re.compile(r"disisipkan\s+\S+\s+\(\w+\)\s+pasal,?\s+(?:yakni|yaitu)\s+(.{0,240}?)"
                         r"(?:\s+sehingga|\s+yang\s+berbunyi|\s+berbunyi|[.;:]|$)", re.DOTALL)
# "Pasal" and its number as found in OCR'd text layers ("Pasil 27A", "Pasal 4O", "Pasal l3").
# Only the extracted *numbers* are normalised; the stored text is never changed.
NUM = r"([0-9][0-9OIl]*[A-Z]{0,2})"
DELETED_RE = re.compile(r"Pas[ai]l\s+" + NUM + r"\s+dihapus")
PASAL_RE = re.compile(r"Pas[ai]l\s+" + NUM + r"\b")


def _num(raw: str) -> str:
    """Pasal number with OCR digit misreads fixed: 4O -> 40, l3 -> 13 (letter suffix kept)."""
    raw = re.sub(r"El$", "B", raw)            # "27El" is how one OCR layer reads "27B"
    m = re.match(r"([0-9OIlS]+)([A-Z]{0,2})$", raw)
    if not m or not re.search(r"\d", m[1]):
        return raw
    digits = m[1].replace("O", "0").replace("I", "1").replace("l", "1").replace("S", "5")
    return digits + m[2]


def _sequence(nums: list[str]) -> list[str]:
    """Inserted pasal follow each other (16A, 16B): read '168' after '16A' as '16B'."""
    out: list[str] = []
    for n in nums:
        prev = out[-1] if out else ""
        m = re.match(r"(\d+)([A-Z])$", prev)
        if m and n == m[1] + "8" and m[2] == "A":
            n = m[1] + "B"
        out.append(n)
    return out


def cite_id(m: re.Match) -> str:
    kind = re.sub(r"[\s-]+", " ", m["kind"])
    if kind.startswith("PERATURAN"):
        jenis = "perppu"
    elif "DARURAT" in kind or m["drt"]:
        jenis = "uu-drt"
    else:
        jenis = "uu"
    return f"{jenis}_{m['num'].lower()}_{m['year']}"


def from_title(tentang: str) -> dict:
    """Relations named in a title."""
    t = re.sub(r"\s+", " ", (tentang or "").upper())
    t = SHORT_CITE_RE.sub(lambda m: f"{SHORT_KIND[m[1]]} NOMOR {m[2]} TAHUN {m[3]}", t)
    t = re.sub(r"\bMENJADI UU\b", "MENJADI UNDANG-UNDANG", t)
    # "ATAS UU NOMOR 5 TAHUN 1986", "UNDANG.UNDANG NOMOR 5 TAHUN I99O", "TAHUN 2OO8" (2026-12-24:
    # UU 51/2009, UU 32/2024, UU 61/2024 and three more amended no law we knew of)
    t = re.sub(r"\bUU (?=NOMOR\b|NO\b)", "UNDANG-UNDANG ", t)
    t = re.sub(r"\bUNDANG\s?\.\s?UNDANG\b", "UNDANG-UNDANG", t)
    t = re.sub(r"\b(NOMOR|NO\.|TAHUN) ([0-9IO]*[0-9][0-9IO]*)\b",
               lambda m: f"{m[1]} {m[2].replace('I', '1').replace('O', '0')}", t)
    out: dict = {"amends": [], "revokes": [], "enacts": []}
    seen = set()
    if (m := ENACT_RE.search(t)):
        out["enacts"].append(cite_id(m))
        seen.add(cite_id(m))
    # "PENCABUTAN PERPPU 4-2009 TENTANG PERUBAHAN ATAS UU NOMOR 30 TAHUN 2002" (UU 3/2010): the
    # amendment is the revoked Perppu's, in its title
    for m in () if re.match(r"\W*(?:PENCABUTAN|MENCABUT)\b", t) else AMEND_RE.finditer(t):
        target = cite_id(m)
        if target in seen:
            continue
        seen.add(target)
        entry = {"id": target}
        if m["ord"]:
            entry["order"] = ORDINAL[m["ord"]]
        out["amends"].append(entry)
    for m in REVOKE_RE.finditer(t):
        if cite_id(m) not in seen:
            out["revokes"].append(cite_id(m))
    return out


def may_amend(kind: str, target: str) -> bool:
    """Whether a regulation of type ``kind`` can amend ``target``: a PP or a Perpres is below a UU, and
    one whose title names an amended UU carries it out ("Pelaksanaan Undang-Undang Nomor 15 Tahun 1997
    ... Sebagaimana Telah Diubah dengan ... tentang Perubahan atas ...": PP 3/2014, 2026-12-26)."""
    return not (kind in ("pp", "perpres") and target.split("_")[0] in ("uu", "perppu", "uu-drt"))


def of_constitution(rec: dict) -> list[dict]:
    """An amendment of the UUD 1945 amends it; its number is its order (decision 0027)."""
    return [{"id": UUD, "order": int(rec["number"])}] if rec["type"] == "uud-perubahan" else []


def force_in_text(text: str) -> dict[str, list[str]]:
    """What a decree's body brings back into force and ends (only the decree of 1959 so far)."""
    body = re.sub(r"\s+", " ", re.sub(r"\\(.)", r"\1", text.split("ATTACHMENT")[0])).upper()
    return {"reinstates": [UUD] if REINSTATE_RE.search(body) else [],
            "ends": [UUDS] if END_UUDS_RE.search(body) else []}


def _natural(p: str) -> tuple[int, str]:
    m = re.match(r"(\d+)(.*)", p)
    return (int(m[1]), m[2]) if m else (10**6, p)


def changes_in_text(text: str) -> dict[str, list[str]]:
    """Pasal changed / inserted / deleted, from an amending law's own text (body only)."""
    body = text.split("ATTACHMENT Penjelasan")[0]
    body = re.sub(r"\\(.)", r"\1", re.sub(r"\s+", " ", body))   # unescape Bluebell, one line
    changed, inserted, deleted = set(), set(), set()
    for m in CHANGED_RE.finditer(body):
        changed.update(_num(n) for n in PASAL_RE.findall(m[1]))
    for m in BETWEEN_RE.finditer(body):
        seg = m[1]
        if re.match(r"\s*Pas[ai]l\s+\S+\s+dan\s+Pas[ai]l", seg):
            continue          # "Di antara Pasal 45 dan Pasal 46 disisipkan ... pasal": insertion
        changed.update(_num(n) for n in PASAL_RE.findall(seg))
    for m in INSERTED_RE.finditer(body):
        inserted.update(_sequence([_num(n) for n in PASAL_RE.findall(m[1])]))
    deleted.update(_num(n) for n in DELETED_RE.findall(body))
    changed -= inserted | deleted
    out = {"diubah": sorted(changed, key=_natural), "disisipkan": sorted(inserted, key=_natural),
           "dihapus": sorted(deleted, key=_natural)}
    return {k: v for k, v in out.items() if v}


def _pasal_numbers(rec: dict, folder: Path) -> set[str]:
    """Pasal numbers of a law's own text (empty if it has none)."""
    from . import amendments

    for v in rec.get("versions") or []:
        if v.get("text") and (folder / v["text"]).exists():
            body = (folder / v["text"]).read_text().split("ATTACHMENT")[0]
            return {*re.findall(r"^\s*ART\s+(\S+)\s+-", body, re.MULTILINE), *amendments.part_pasal(body)}
    return set()


# A law that only enacts a Perppu says so in Pasal 1 and when it takes effect in Pasal 2.
ENACTING_PASAL = 2


def only_enacts(law: list[dict], perppu: list[dict]) -> bool:
    """Whether a law with the ``versions`` ``law`` only enacts the Perppu with the ``versions``
    ``perppu``, whose pasal are then its own ("ditetapkan menjadi Undang-Undang dan melampirkannya":
    UU 1/2015 and Perppu 1/2014; decision 0088)."""
    own, enacted = (next((v.get("pasal_count") or 0 for v in versions if v.get("text")), 0)
                    for versions in (law, perppu))
    return 0 < own <= ENACTING_PASAL < enacted


def text_law(rec: dict, recs: dict[str, dict]) -> dict:
    """The record whose text an amendment of ``rec`` changes: the Perppu it only enacts, else itself."""
    enacted = recs.get(next(iter(from_title(rec.get("tentang") or "")["enacts"]), ""))
    return enacted if enacted and only_enacts(rec.get("versions") or [], enacted.get("versions") or []) else rec


# OCR misreads of a pasal number's last character: 43I -> 431, 16B -> 168, 62D -> 620.
_LAST = {"1": "I", "8": "B", "0": "D", "6": "G", "5": "S"}


def _checked(changes: dict, known: set[str]) -> dict:
    """Changed / deleted pasal must exist in the base law (or have been inserted by then).
    A number that does not is read again with the usual OCR misreads; if it still does not
    exist it is left out rather than shown wrongly."""
    out = dict(changes)
    for kind in ("diubah", "dihapus"):
        fixed = []
        for n in changes.get(kind, []):
            if n not in known and n[-1:] in _LAST and n[:-1] + _LAST[n[-1]] in known:
                n = n[:-1] + _LAST[n[-1]]
            if n in known:
                fixed.append(n)
        if fixed:
            out[kind] = sorted(set(fixed), key=_natural)
        else:
            out.pop(kind, None)
    return out


def build(data_dir: Path) -> dict[str, int]:
    """Recompute relationships for every regulation record under data/peraturan/."""
    paths = {p.stem: p for p in (data_dir / "peraturan").glob("*/*/*/*.yaml")}
    recs = {k: load_record(p) for k, p in paths.items()}
    rel = {k: {"amends": [], "amended_by": [], "revokes": [], "revoked_by": [],
               "enacts": [], "enacted_by": [], **{key: [] for key in FORCE_KEYS}} for k in recs}
    from . import omnibus, revocations

    pasal: dict[str, set[str]] = {}

    def pasal_of(i: str) -> set[str]:
        if i not in pasal:
            pasal[i] = _pasal_numbers(recs[i], paths[i].parent) if i in recs else set()
        return pasal[i]

    def text_of(i: str) -> str:
        named = [v["text"] for v in (recs.get(i) or {}).get("versions") or [] if v.get("text")]
        path = paths[i].parent / named[-1] if named else None
        return path.read_text() if path and path.exists() else ""

    stated: dict[str, list[dict]] = {}          # what each UU and Perppu's own text says
    for k, rec in recs.items():
        found = from_title(rec.get("tentang") or "")
        found["amends"] = [a for a in found["amends"] if may_amend(rec["type"], a["id"])] + of_constitution(rec)
        text = ""
        if found["amends"] or rec["type"] in ("keppres", "uu", "perppu"):
            for v in rec.get("versions") or []:
                if v.get("text") and (paths[k].parent / v["text"]).exists():
                    text = (paths[k].parent / v["text"]).read_text()
        if rec["type"] in ("uu", "perppu") and text:
            stated[k] = revocations.relations(rec, text, recs, pasal_of)
            if not (found["amends"] or found["enacts"]):
                stated[k] += (changed := omnibus.relations(rec, text, recs))
                for entry in omnibus.amends(changed, text, text_of):
                    rel[k]["amends"].append(entry)
                    rel[entry["id"]]["amended_by"].append(k)
            for r in stated[k]:                 # a clean revocation of the whole law
                if r["type"] != "repeal":
                    continue
                if r["confidence"] == "clean" and r.get("subtype") in (None, "ditarik_kembali"):
                    found["revokes"].append(r["target"])
        if rec["type"] == "keppres" and text:
            for key, ids in force_in_text(text).items():
                for target in ids:
                    rel[k][key].append(target)
                    if target in rel:
                        rel[target][REVERSE[key]].append(k)
        if found["amends"]:
            from . import amendments

            amended = found["amends"][0]["id"]
            alone = len(found["amends"]) == 1
            if text and alone:
                inside = omnibus.relations_through(rec, text, text_of(amended), recs)
                stated[k] = [*stated.get(k, []), *inside]
                for entry in omnibus.amends(inside, text, text_of, amended):
                    rel[k]["amends"].append(entry)
                    rel[entry["id"]]["amended_by"].append(k)
            changes = (amendments.changes_of(omnibus.instructions_for(text, {"id": amended} if alone else {"id": ""}, text_of))
                       or changes_in_text(text)) if text else {}
            for entry in found["amends"]:
                # with one target, all instructions belong to it; with several we cannot tell
                if changes and len(found["amends"]) == 1:
                    entry["changes"] = changes
                rel[k]["amends"].append(entry)
                if entry["id"] in rel:
                    rel[entry["id"]]["amended_by"].append(k)
        for target in dict.fromkeys(found["revokes"]):
            rel[k]["revokes"].append(target)
            if target in rel:
                rel[target]["revoked_by"].append(k)
        # peraturan.go.id's status: "Tidak Berlaku Dicabut Oleh : Undang-Undang Nomor 40 Tahun 2007"
        for m in re.finditer(r"Dicabut\s+Oleh\s*:?\s*" + CITE, (rec.get("status") or "").upper()
                             .replace("DICABUT OLEH", "Dicabut Oleh")):
            by = cite_id(m)
            if by != k and by in rel and k not in rel[by]["revokes"]:
                rel[by]["revokes"].append(k)
                rel[k]["revoked_by"].append(by)
        for target in found["enacts"]:
            rel[k]["enacts"].append(target)
            if target in rel:
                rel[target]["enacted_by"].append(k)

    for k, rec in recs.items():                 # the law that enacts an omnibus Perppu shares its place
        for perppu in rel[k]["enacts"]:         # among the amendments, as that of any amending Perppu
            for entry in rel[perppu]["amends"] if perppu in rel else ():
                if entry.get("at"):
                    rel[k]["amends"].append({"id": entry["id"]})
                    rel[entry["id"]]["amended_by"].append(k)

    def date_key(i: str) -> tuple[str, str]:      # id breaks ties: same output every run
        r = recs.get(i, {})
        return str(r.get("tanggal_penetapan") or r.get("year") or ""), i

    for k, rec in recs.items():
        for key in ("amended_by", "revoked_by", "enacted_by", "revokes", "enacts"):
            rel[k][key] = sorted(set(rel[k][key]), key=date_key)   # same order on every machine
    for k in rel:                               # inserted pasal always carry a letter (27A):
        for entry in rel[k]["amends"]:          # a trailing digit is an OCR misread (16B->168)
            ins = (entry.get("changes") or {}).get("disisipkan")
            if ins:
                fixed = [n if not n[-1].isdigit() else n[:-1] + "B" if n[-1] == "8" else ""
                         for n in ins]
                entry["changes"]["disisipkan"] = sorted({n for n in fixed if n}, key=_natural)
    for k, rec in recs.items():                 # check numbers against the base law's pasal
        source = text_law(rec, recs)
        known = _pasal_numbers(source, paths[source["id"]].parent)
        if not known:
            continue
        for by in rel[k]["amended_by"]:
            for entry in rel[by]["amends"]:
                if entry["id"] == k and entry.get("changes"):
                    known |= set(entry["changes"].get("disisipkan", []))
                    entry["changes"] = _checked(entry["changes"], known)

    stats = {"amends": 0, "revokes": 0, "enacts": 0, "reinstates": 0, "ends": 0,
             "with_changes": 0, "stated_clean": 0, "stated_reported": 0, "updated": 0}
    for k, rec in recs.items():
        r = rel[k]
        for key in FORCE_KEYS:                  # rare: kept out of the other records
            if not r[key]:
                del r[key]
        for key in ("amends", "revokes", "enacts", "reinstates", "ends"):
            stats[key] += len(r.get(key, []))
        stats["with_changes"] += sum(1 for a in r["amends"] if a.get("changes"))
        for stated_rel in stated.get(k, []):
            stats[f"stated_{stated_rel['confidence']}"] += 1
        changed = rec.get("relationships") != r or rec.get("relations") != (stated.get(k) or None)
        if changed:
            rec["relationships"] = r
            if stated.get(k):
                rec["relations"] = stated[k]
            else:
                rec.pop("relations", None)
            save_record(paths[k], rec)
            stats["updated"] += 1
    return stats
