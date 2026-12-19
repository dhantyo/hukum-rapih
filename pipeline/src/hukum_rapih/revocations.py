"""Revocations a law's own text states: "Undang-Undang Nomor 5 Tahun 1962 … dicabut dan
dinyatakan tidak berlaku", "Mencabut Undang-undang No. 17 tahun 1964 …".

Read where Lampiran II of UU 12/2011 puts them (the closing provisions, items 143–159 and
221–229), and where older laws put them (the decision clause, "MEMUTUSKAN: Dengan mencabut:
…"), from the stored Bluebell text; the Penjelasan and quoted amended text are left out.

Each one becomes a ``Relation`` (records.py) of kind textualMod ``repeal`` (decision 0031): on
the whole law, or ``sebagian`` with the pasal or the matter ("ketentuan yang mengatur mengenai
…") it names. A relation is ``clean`` only when its target is a record held here, is not newer
than the law that revokes it, and every pasal it names exists in that record's text (decision
0025); otherwise it is ``reported`` with the reason in ``note``.

Citation numbers are read leniently and then checked (draft rule 4 in
docs/research-law-relations-2026-12.md): "Nomor 1 1 Tahun 2O2O" reads as 11/2020.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass, replace

from .akn.pembukaan import strip_mark
from .akn.quotes import drop_quotes
from .amendments import flatten
from .relations import _num, from_title

SEP = "\x1f"        # before a POINT or ITEM of a pasal: a list item, part of the sentence before
AYAT = "\x1e"       # before a PARA: a new ayat, which also ends the sentence before

_NUM = r"[0-9OIl][0-9OIl ]{0,4}?[A-Z]?"      # "1 1", "2O", "l3" as OCR reads them
_YEAR = r"[12][0-9OIl]{3}"
# A citation of a UU, UU Darurat or Perppu in running text, any letter case.
# "No," is printed for "No." (2026-12-15: UU 18/1965 revokes "Undang-undang No, 1 tahun 1957")
CITE = re.compile(
    r"(?P<kind>Peraturan\s+Pemerintah\s+Pengganti\s+Undang[\s-]*Undang|Perppu|Perpu"
    r"|Undang[\s-]*Und?a?ng(?:\s+Darurat)?)(?:\s+Republik\s+Indonesia)?\s+(?:Nomor|No[.,]?|Nr\.?)\s*"
    r"(?P<num>" + _NUM + r")(?P<drt>\s*Drt\.?)?(?P<pnps>\s*Pnps\.?)?(?P<prp>\s*Prp\.?)?"
    r"\s*,?\s*Tahun\s*(?P<year>" + _YEAR + r")", re.IGNORECASE)
# Other regulations a law may revoke; kept as words, since no record could hold them yet.
OTHER = re.compile(r"Peraturan\s+Pemerintah\s+(?:Nomor|No\.?)\s*\d+|Penetapan\s+Presiden\s+"
                   r"(?:Nomor|No\.?)\s*\d+|Staatsblad|\bStb\.?\s*\d|Ordonn?[an][nt]+ie|Ordonansi"
                   r"|Reglement|Wetboek", re.IGNORECASE)
# Passive: "<subject> dicabut", "… ditarik kembali dan dinyatakan tidak berlaku"; or the verb
# first ("dinyatakan tidak berlaku: a. …", "dihentikan berlakunya Undang-undang …"). Not a power
# ("dapat dicabut", "diubah atau dicabut"), a report ("telah dicabut", "yang dicabut") or a
# negation.
PASSIVE = re.compile(
    r"(?<!dapat\s)(?<!akan\s)(?<!harus\s)(?<!tidak\s)(?<!atau\s)(?<!telah\s)(?<!yang\s)"
    r"(?:(?P<wd>ditarik\s+kembali)\s+dan\s+dinyatakan\s+tidak\s+berlaku(?:\s+lagi)?"
    r"|dicabut(?:\s+dan\s+dinyatakan\s+tidak\s+berlaku(?:\s+lagi)?)?"
    r"|dinyatakan\s+tidak\s+berlaku(?:\s+lagi)?|tidak\s+berlaku\s+lagi|dihentikan\s+berlakunya)\b"
    r"(?!\s*,?\s*(?:bagi|terhadap|untuk)\b)",     # "tidak berlaku bagi …" is inapplication
    re.IGNORECASE)
# Active, at the start of a pasal: "Mencabut Undang-Undang …", "Undang-Undang ini mencabut …".
# In older laws also in the decision clause: "MEMUTUSKAN: Dengan mencabut: 1. …", "Pertama,
# mencabut: …", "I. Mencabut: …".
ACTIVE = re.compile(r"(?:^|(?<=[\x1e\x1f])|MEMUTUSKAN\s*:?\s*"
                    r"|(?:Dengan|Pertama\s*[,:]?|[IVX]+\.|[A-Z]\.)\s*"
                    r"|Undang[\s-]*Undang\s+ini\s+)mencabut\b(?:\s+dan\s+menyatakan\s+tidak\s+"
                    r"berlaku(?:\s+lagi)?)?\s*:?", re.IGNORECASE)
# A sentence ends at ". " before a capital within a segment, or where an ayat starts; not after
# an abbreviation ("No.", "Drt. Tahun", "R.I."), an inline list label ("; aa. Pasal 136") or
# where a list item ends with "." for ";".
SENTENCE = re.compile(r"(?<!\bNo)(?<!\bNr)(?<!\bStb)(?<!\bJo)(?<!\bDrt)(?<!\bPrp)(?<!\bPnps)"
                      r"(?<!\bLN)(?<!\bTLN)(?<!\b\w)(?<!\b\w\w)\.[ ]+(?=[A-Z])|" + AYAT,
                      re.IGNORECASE)
# Where an amended law's chain begins, the laws after it are its amenders, not targets.
# A Perppu's enacting law is likewise not a target ("… yang telah ditetapkan menjadi Undang-Undang
# dengan Undang-Undang Nomor 15 Tahun 2003").
CHAIN = re.compile(r"sebagaimana\s+(?:telah\s+)?(?:beberapa\s+kali\W*)?"
                   r"(?:diubah|dirubah|ditambah)"
                   r"|segala\s+perubahannya|terakhir\s+(?:diubah\s+)?dengan"
                   r"|yang\s+telah\s+ditetapkan\s+menjadi\b|\bjuncto\b|\bjo\.", re.IGNORECASE)
# The part of a law a revocation names before citing it ("Pasal 157 … dan Pasal 159", "ketentuan
# yang mengatur mengenai Kota Bogor dalam", "Lampiran mengenai jenis Psikotropika … dalam
# Lampiran"); not "semua ketentuan dalam", which is all of it, but "semua ketentuan mengenai X dalam"
# is X alone (2026-12-19: UU 22/2014 Pasal 70 on UU 15/2011).
PART = re.compile(r"(?:(?<!semua\s)(?<!segala\s)(?<!seluruh\s)\b(?:Pasal|ketentuan(?:-ketentuan)?"
                  r"|Lampiran|Bab|bagian)|\b(?:semua|segala|seluruh)\s+ketentuan(?:-ketentuan)?"
                  r"(?=\s+(?:yang\s+)?(?:mengatur\s+)?mengenai\b))\b.*$", re.IGNORECASE | re.DOTALL)
# What a part is about, without its framing words.
PART_FRAME = re.compile(r"^(?:(?:semua|segala|seluruh)\s+)?(?:ketentuan(?:-ketentuan)?\s+)?(?:yang\s+)?(?:mengatur\s+)?"
                        r"(?:mengenai\s+)?|\s*(?:(?:sebagaimana|yang)\s+(?:tercantum|diatur|"
                        r"termuat)\s+)?(?:dalam|pada|dari)?\s*(?:Lampiran)?\s*:?\s*$",
                        re.IGNORECASE)
# A matter named after the citation or the verb: "… sepanjang mengenai Mahkamah Agung",
# "dinyatakan tidak berlaku sepanjang berkaitan dengan …", "…; yang mengatur lembaga …".
MATTER = re.compile(r"^\W*(?:sepanjang\s+(?:yang\s+)?|yang\s+)(?:mengatur\s+)?(?:mengenai\s+"
                    r"|menyangkut\s+|berkaitan\s+dengan\s+)?(?P<matter>.+)$",
                    re.IGNORECASE | re.DOTALL)
# The title after a citation ends where its publication data starts.
TITLE = re.compile(r"\s*,?\s*tentang\b.*?(?=\(\s*Lembaran|Lembaran[\s-]+Negara|\(\s*L\.?\s*N\b"
                   r"|\bsepanjang\b|$)", re.IGNORECASE | re.DOTALL)
QUOTES = re.compile(r"berbunyi\s+sebagai\s+berikut"
                    r"|sehingga\s+(?:keseluruhan(?:nya)?\s+)?berbunyi", re.IGNORECASE)
# "Pada saat Undang-Undang ini mulai berlaku, …", "Dengan berlakunya Undang-undang ini, maka …"
LEAD_IN = re.compile(r"^\s*(?:Pada\s+saat\s+(?:mulai\s+)?berlaku(?:nya)?\s+\S+(?:\s+ini)?"
                     r"(?:\s+mulai\s+berlaku)?|Dengan\s+berlakunya\s+\S+\s+ini)"
                     r"\s*,?\s*(?:maka\s*,?\s*)?", re.IGNORECASE)
# Not the law itself: its implementing rules, or what stays in force.
NOT_TARGET = re.compile(r"peraturan\s+pelaksana(?:an|nya)|ketentuan\s+pelaksana(?:an|nya)"
                        r"|masih\s+tetap\s+berlaku", re.IGNORECASE)
PASAL = re.compile(r"Pasal\s+(\w+)(?:\s+(?:ayat|huruf|angka)\s+[^,;]*?)?"
                   r"(?:\s+sampai\s+dengan\s+Pasal\s+(\w+))?", re.IGNORECASE)


DECISION = "Memutuskan"    # the decision clause, as a revocation's ``at``


@dataclass(frozen=True)
class Sentence:
    """A revoking sentence: where it stands and what its verb adds."""
    at: str                          # "Pasal 409", or DECISION
    withdrawn: bool = False          # "ditarik kembali"
    exception: bool = False          # "… dicabut, kecuali …"
    matter: str | None = None        # "… dinyatakan tidak berlaku sepanjang berkaitan dengan X"


@dataclass(frozen=True)
class Found:
    """One revocation as the text states it, before it is checked against the records."""
    target: str | None        # regulation id, when the words cite a UU, UU Darurat or Perppu
    citation: str             # the words that name it
    pasal: tuple[str, ...]    # only these pasal ("314-412" for a range)
    scope: str | None
    said: Sentence
    follows: str | None       # the chain head this target was read after, if any
    partial: bool = False     # only part of the target, though no pasal or matter is named


def _digits(s: str) -> str:
    return re.sub(r"\s", "", s).replace("O", "0").replace("I", "1").replace("l", "1")


def target_id(m: re.Match) -> str:
    """Regulation id of a ``CITE`` match: uu_17_1964, perppu_2_1998, uu-drt_7_1955."""
    kind = re.sub(r"[\s-]+", " ", m["kind"]).lower()
    if kind.startswith(("peraturan", "perpu", "perppu")) or m["prp"]:
        jenis = "perppu"
    elif "darurat" in kind or m["drt"]:
        jenis = "uu-drt"
    elif m["pnps"]:
        jenis = "pnps"
    else:
        jenis = "uu"
    return f"{jenis}_{_digits(m['num']).lower()}_{_digits(m['year'])}"


def units(bluebell: str) -> list[tuple[str, str]]:
    """Each pasal of the BODY as (number, its segments), unescaped, and the decision clause of
    the PREAMBLE ("MEMUTUSKAN: …" up to "Menetapkan") as ("Memutuskan", …). A segment is the
    lead, or a PARA (after ``AYAT``), POINT or ITEM (after ``SEP``); a heading ends a pasal."""
    out: list[tuple[str, list[str]]] = []
    current: list[str] | None = None
    section = ""
    for raw in drop_quotes(bluebell).splitlines():
        if raw[:1].isalpha():                         # PREFACE, BODY, CONCLUSIONS …
            section, current = raw.split()[0], None
            continue
        line = re.sub(r"\\(.)", r"\1", strip_mark(raw).strip())
        if section not in ("BODY", "PREAMBLE") or not line or line == "BLOCKLIST":
            continue
        if section == "PREAMBLE":
            if re.match(r"MEMUTUSKAN\b", line, re.IGNORECASE):
                current = [line]
                out.append((DECISION, current))
                continue
            if re.match(r"Menetapkan\b", line, re.IGNORECASE):
                current = None
        if section == "BODY" and (m := re.match(r"ART\s+(\S+)\s+-\s*(.*)$", line)):
            current = [m[2]]
            out.append((m[1], current))
        elif current is None:
            continue
        elif re.match(r"(?:CHAPTER|PART|SUBPART)\b", line):
            current = None
        elif m := re.match(r"(PARA|POINT|ITEM)\s+\S+\s*(.*)$", line):
            current.append((AYAT if m[1] == "PARA" else SEP) + m[2])
        else:
            current[-1] += f" {line}" if current[-1].strip() else line   # keeps SEP, AYAT
    return [(number, "".join(segments)) for number, segments in out]


def in_text(bluebell: str) -> list[Found]:
    """Every revocation the BODY and the decision clause state, in order. Pasal that quote
    amended text are skipped."""
    out: list[Found] = []
    for number, unit in units(bluebell):
        if QUOTES.search(unit):
            continue
        at = number if number == DECISION else f"Pasal {number}"
        # in a pasal only its lead; the decision clause may put it in any of its lines
        where = unit if number == DECISION else re.split(f"[{SEP}{AYAT}]", unit)[0]
        for m in ACTIVE.finditer(where):
            out += _in_span(_to_sentence_end(unit, m.end()), Sentence(at))
        for vm in PASSIVE.finditer(unit):
            rest = unit[vm.end():]
            said = Sentence(at, withdrawn=bool(vm["wd"]),
                            exception=bool(re.match(r"\s*,?\s*kecuali\b", rest, re.IGNORECASE)),
                            matter=(_matter(_to_sentence_end(rest, 0))
                                    if re.match(r"\W*sepanjang", rest) else None))
            out += _in_span(_subject(unit, vm), said)
    return out


def _subject(unit: str, verb: re.Match) -> str:
    """What a passive verb acts on: the words before it in its sentence, or, when the verb
    comes first ("dinyatakan tidak berlaku: a. …", "… lagi Undang-undang …"), those after it."""
    rest = unit[verb.end():]
    if re.match(r"\s*:", rest) or CITE.match(rest.lstrip()):
        return _to_sentence_end(unit, verb.end())
    start = max([0, *(s.end() for s in _sentence_ends(unit, 0, verb.start())),
                 *(v.end() for v in PASSIVE.finditer(unit, 0, verb.start()))])
    return unit[start:verb.start()]


def _sentence_ends(unit: str, start: int, stop: int) -> list[re.Match]:
    """Where sentences end between ``start`` and ``stop``: not inside brackets (2026-12-16: UU
    18/2009 revokes a list that cites "(Veeartsnijkundige. Dienst. Politie. Reglementen, …)")."""
    return [m for m in SENTENCE.finditer(unit, start, stop)
            if m[0] == AYAT or unit.count("(", 0, m.start()) <= unit.count(")", 0, m.start())]


def _in_span(span: str, said: Sentence) -> list[Found]:
    """The targets of one revoking sentence. A matter that limits the whole list makes every
    item partial: named in its lead ("ketentuan yang mengatur mengenai X dalam: a. …; b. …"), in
    a last part without a citation ("…; yang mengatur lembaga …") or after the verb."""
    items = _items(span)
    lead = items[0] if items and not CITE.search(items[0]) else ""
    tail = items[-1] if len(items) > 1 and not CITE.search(items[-1]) else ""
    found = [f for item in items for f in _targets(item, said)]
    lead_part = PART.search(lead)
    limit = said.matter or (_about(lead_part[0]) if lead_part else None) or _matter(tail)
    if not limit:                    # "ketentuan dalam: a. …" names no matter: all of each law
        return found
    return [replace(f, partial=True, scope=f.scope or limit) for f in found]


def _to_sentence_end(unit: str, start: int) -> str:
    end = next(iter(_sentence_ends(unit, start, len(unit))), None)
    return unit[start:end.start() if end else len(unit)]


def _items(span: str) -> list[str]:
    """A list's items: its segments, and parts split by ";"."""
    return [p for seg in re.split(f"[{SEP}{AYAT}]", span)
            for p in re.split(r";\s*(?:dan|atau)?\s*", seg) if p.strip()]


def _targets(item: str, said: Sentence) -> list[Found]:
    """What one item names: each cited law, but not the amenders in its chain ("sebagaimana
    telah diubah dengan …") nor laws cited in its title; or, failing those, other regulations.
    A law after a chain's publication data ("… Nomor 117), dan Undang-Undang …") is a new
    target, marked with the chain's head so a known amender can still be dropped."""
    if NOT_TARGET.search(item):
        return []
    out: list[Found] = []
    after, head, chained, follows = 0, None, False, None
    cites = list(CITE.finditer(item))
    for i, m in enumerate(cites):
        if m.start() < after:
            continue                                  # a law cited inside a title
        gap = item[after:m.start()]
        if CHAIN.search(gap):
            chained = True
        elif chained and re.search(r"\)\s*,?\s*(?:dan|serta)\s*$", gap):
            chained, follows = False, head
        else:
            follows = None
        title = TITLE.match(item, m.end())
        after = title.end() if title else m.end()
        if not chained:
            head = target_id(m)
            nxt = next((c.start() for c in cites[i + 1:] if c.start() >= after), len(item))
            out.append(_cited(m, gap, item[after:nxt], said, follows))
    if not out and OTHER.search(item):
        words = re.split(r"\s*\(\s*Lembaran|\s+tentang\s", LEAD_IN.sub("", item))[0]
        out.append(Found(None, re.sub(r"\s+", " ", words.strip(" ,:"))[:200], (), None, said,
                         None))
    return out


def _cited(m: re.Match, before: str, after: str, said: Sentence, follows: str | None) -> Found:
    """A cited law with the part of it named ``before`` the citation ("Pasal 157 …", "ketentuan
    … mengenai X dalam") or the matter named ``after`` its title ("sepanjang mengenai X")."""
    part = PART.search(re.split(r"sebagaimana\s+dimaksud[^,;]*[,;]", before)[-1])
    pasal = _pasal(part[0]) if part else ()
    scope = (_about(part[0]) if part and not pasal else None) or _matter(after)
    words = (part[0] if part else "") + m[0]
    return Found(target_id(m), re.sub(r"\s+", " ", words.strip(" ,:")), pasal, scope, said,
                 follows, partial=bool(part))


def _pasal(part: str) -> tuple[str, ...]:
    """The pasal a part names: "Pasal 157, Pasal 158 ayat (2) …, dan Pasal 159" -> 157, 158, 159;
    "Pasal 314 sampai dengan Pasal 412" -> 314-412."""
    if not re.match(r"(?:ketentuan(?:-ketentuan)?\s+)?Pasal\b", part, re.IGNORECASE):
        return ()
    out = []
    for p in PASAL.finditer(part):
        lo, hi = _num(p[1]), _num(p[2]) if p[2] else None
        out.append(f"{lo}-{hi}" if hi else lo)
    return tuple(dict.fromkeys(out))


def _about(part: str) -> str | None:
    """A part's matter: "ketentuan yang mengatur mengenai Kota Bogor dalam" -> "Kota Bogor"."""
    return re.sub(r"\s+", " ", PART_FRAME.sub("", part)).strip(" ,:") or None


def _matter(text: str) -> str | None:
    """A matter named after a citation or the verb: "sepanjang mengenai X" -> "X"."""
    m = MATTER.match(text)
    if not m or not re.match(r"\W*(?:sepanjang|yang)\b", text, re.IGNORECASE):
        return None
    return re.sub(r"\s+", " ", m["matter"]).strip(" ,.:;") or None


def relations(source: dict, bluebell: str, records: dict[str, dict],
              pasal_of: Callable[[str], set[str]]) -> list[dict]:
    """The revocations in ``source``'s text as ``Relation`` dicts, each checked: its target must
    be a record held here, not newer than ``source`` nor ``source`` itself, and hold every pasal
    named (``pasal_of(id)`` gives a record's pasal numbers)."""
    title_ids = set(from_title(source.get("tentang") or "")["revokes"])
    menimbang_text = re.split(r"\bMengingat\b", flatten(bluebell, ("PREAMBLE",)))[0]
    menimbang = {target_id(m) for m in CITE.finditer(menimbang_text)}
    out, seen = [], set()
    for f in in_text(bluebell):
        key = (f.target or f.citation, f.pasal, f.scope)
        if key in seen or (f.follows and f.follows in _amended(records.get(f.target))):
            continue                     # said twice, or an amender in the chain after all
        seen.add(key)
        evidence = ["body", *(["title"] if f.target in title_ids else []),
                    *(["menimbang"] if f.target in menimbang else [])]
        out.append(_relation(f, evidence, _problem(f, source, records, pasal_of)))
    return out


def _relation(f: Found, evidence: list[str], problem: str | None) -> dict:
    rel: dict = {"mod": "textualMod", "type": "repeal"}
    if f.said.withdrawn:
        rel["subtype"] = "ditarik_kembali"
    elif f.partial or f.pasal or f.scope:
        rel["subtype"] = "sebagian"
    rel |= {"target": f.target, "citation": f.citation}
    if f.pasal:
        rel["pasal"] = list(f.pasal)
    if f.scope:
        rel["scope"] = f.scope
    rel |= {"at": f.said.at, "evidence": evidence,
            "confidence": "reported" if problem else "clean"}
    if problem:
        rel["note"] = problem
    return rel


def _amended(record: dict | None) -> set[str]:
    return {a["id"] for a in from_title((record or {}).get("tentang") or "")["amends"]}


def _problem(f: Found, source: dict, records: dict[str, dict],
             pasal_of: Callable[[str], set[str]]) -> str | None:
    """Why a revocation cannot be taken as stated, or None."""
    if f.target is None:
        return "names no UU, UU Darurat or Perppu"
    if f.target == source["id"]:
        return "cites the law itself"
    target = records.get(f.target)
    if target is None:
        return "no record of the target"
    if int(target["year"]) > int(source["year"]):
        return "the target is newer than the law that revokes it"
    if f.said.exception:
        return "revoked with an exception (kecuali …)"
    known = pasal_of(f.target)
    if f.pasal and not known:
        return "no text of the target to check the pasal against"
    missing = [p for p in f.pasal for n in p.split("-") if n not in known]
    if missing:
        return f"no Pasal {', '.join(dict.fromkeys(missing))} in the target's text"
    return None
