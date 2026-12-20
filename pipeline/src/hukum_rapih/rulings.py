"""MK rulings read into parts (decision 0028): the points of a ruling's amar, as BPK prints it,
that say the whole law is no longer binding, or that a law it had revoked applies again; the
latter also from the court's own words under "MENGADILI" and from the sentences of its reasoning
that say so (decision 0070), both read from its PDF (``ruling_pdfs.py``).

A part is written only when its point matches whole: the law's own citation, "bertentangan
dengan Undang-Undang Dasar … Tahun 1945", "tidak mempunyai (memiliki) kekuatan hukum mengikat"
and nothing after it. "secara bersyarat", "sepanjang …" or a pasal in between is a narrower
ruling and gives no part here (UU 12/1980, UU 18/2003, UU 4/2016). An amar that leaves out
"kekuatan hukum mengikat" gives none either (UU 16/2003): the ruling's PDF may say more.

Written into each ruling's ``parts`` (left out when none is read); recomputed from the amar on
every run, so it is idempotent. Run by ``hukum-rapih relations``.
"""

from __future__ import annotations

import re
from pathlib import Path

from .records import load_record, save_record
from .relations import CITE, cite_id

# "UU No. 20 Tahun 2002" as BPK types some amar
SHORT_UU_RE = re.compile(r"\bUU(?=\s+(?:NOMOR|NO\b))")
CITE_RE = re.compile(CITE)
UUD = r"(?:UNDANG-UNDANG\s+DASAR|UUD)\b[^;]*?\bTAHUN\s+1945"
NOT_BINDING = r"TIDAK\s+(?:MEMPUNYAI|MEMILIKI)\s+KEKUATAN\s+HUKUM\s+MENGIKAT"
POINT = r"(?:^|[;:.]\s*|(?<!\()\b\d+(?:\.\d+)*\s*[.)]\s*)(?:MENYATAKAN\s+)?"   # "2.", "1.2."
# what may stand between a citation and the next words: its title, which names no part of the
# law and no condition, and its Lembaran Negara
NARROWER = r"\b(?:PASAL|AYAT|HURUF|ANGKA|FRASA|KATA|PENJELASAN|LAMPIRAN|SEPANJANG|MENYANGKUT)\b"
TITLE = (rf"(?:\s+TENTANG\s+(?:(?!{NARROWER}|\bBERTENTANGAN\b)[^;])*?)?"
         r"(?:\s*\(LEMBARAN[^)]*\))?\s+")
# after the citation: "bertentangan dengan UUD 1945 dan tidak mempunyai kekuatan hukum mengikat",
# the two halves also as two points that cite the law again (UU 7/2004), and nothing after; a
# law named in the title (UU 4/2014 "tentang Penetapan Perppu Nomor 1 Tahun 2013 …") is no point
WHOLE_LAW_RE = re.compile(
    rf"{TITLE}BERTENTANGAN\s+DENGAN\s+{UUD}\s*(?:DAN\s+|;\s*{POINT}{CITE}{TITLE}){NOT_BINDING}"
    r"\s*(?:[.;]|\d+\s*[.)]|$)")
REVIVED_RE = re.compile(CITE + r"(?:\s+TENTANG\s+[^;.]*?)?\s+BERLAKU\s+"
                        r"(?:KEMBALI|UNTUK\s+SEMENTARA\s+WAKTU)\b")


NUMBER_RE = re.compile(r"(\d[\d\s,-]*(?:\s*dan\s*\d+)?)\s*/\s*PUU-[IVXL]+\s*/\s*(\d{4})")


def same_ruling(a: str, b: str) -> bool:
    """Whether two ruling numbers name the same ruling: a case number in common, the same year.
    BPK writes "PUTUSAN Nomor 87/PUU-XVI/2018" and "11-14-21-126 dan 136/PUU-VII/2009", MK
    "001-021-022/PUU-I/2003" where BPK may name one of its cases."""
    keys = [NUMBER_RE.search(n) for n in (a, b)]
    if not all(keys):
        return False
    (cases_a, year_a), (cases_b, year_b) = (
        ({int(n) for n in re.findall(r"\d+", k[1])}, k[2]) for k in keys)
    return year_a == year_b and bool(cases_a & cases_b)


def parts(law_id: str, amar: str | None, known: set[str], *own: str | None) -> list[dict]:
    """The parts of one ruling on ``law_id``: whole_law from BPK's ``amar``, or from the court's
    own amar where BPK gives none (a ruling from MK's list, decision 0071); a law that applies
    again, from either or from the court's other words (``mengadili``, and the sentences of its
    reasoning, ``berlaku_kembali``), and in ``known``."""
    text, *court = (SHORT_UU_RE.sub("UNDANG-UNDANG", " ".join((t or "").upper().split()))
                    for t in (amar, *own))
    if not _whole_law(law_id, text if amar else court[0] if court else ""):
        return []
    revived = (cite_id(m) for t in (text, *court) for m in REVIVED_RE.finditer(t))
    return [{"kind": "whole_law", "target": law_id},
            *({"kind": "revives", "target": t} for t in dict.fromkeys(revived)
              if t != law_id and t in known)]


def _whole_law(law_id: str, text: str) -> bool:
    for cite in CITE_RE.finditer(text):
        before = text[:cite.start()]
        if cite_id(cite) != law_id or not re.search(POINT + r"$", before) \
                or re.search(NARROWER, before):
            continue
        found = WHOLE_LAW_RE.match(text, cite.end())
        if found and all(cite_id(m) == law_id for m in CITE_RE.finditer(text, *found.span())
                         if re.search(POINT + r"$", text[found.start():m.start()])):
            return True
    return False


def build(data_dir: Path) -> dict[str, int]:
    """Recompute ``parts`` on every ruling of every record under data/peraturan/."""
    paths = {p.stem: p for p in (data_dir / "peraturan").glob("*/*/*/*.yaml")
             if p.stem == p.parent.name}
    stats = {"rulings": 0, "whole_law": 0, "revives": 0, "updated": 0}
    for law_id, path in sorted(paths.items()):
        rec = load_record(path)
        before = repr(rec.get("uji_materi"))
        for ruling in rec.get("uji_materi") or []:
            stats["rulings"] += 1
            found = parts(law_id, ruling.get("amar"), set(paths), ruling.get("mengadili"),
                          *ruling.get("berlaku_kembali") or ())
            ruling.pop("parts", None)
            if found:
                ruling["parts"] = found
            for part in found:
                stats[part["kind"]] += 1
        if repr(rec.get("uji_materi")) != before:
            save_record(path, rec)
            stats["updated"] += 1
    return stats
