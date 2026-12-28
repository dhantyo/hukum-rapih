"""BPHN's list of accredited legal aid organisations (OBH), from pages a person saved as text.

bphn.go.id answers automated visitors with a "verify you are human" check, which we do not get
around: a person opens ``LIST_URL``, shows 100 rows a page and saves each page as text. The table
cells are separated by tabs and the lines are wrapped at 72 columns, also after "-" and "/".

The list is kept as printed, in two files: ``RECORD`` is public, and ``CONTACTS`` holds the phone
numbers and emails, many of them a person's own, which git ignores (decision 0106). What a reader
needs from them is chosen in ``corpus/legal_aid.py``.
"""

from __future__ import annotations

import html
import re
from collections.abc import Iterable
from datetime import date
from pathlib import Path
from typing import Any

import yaml

SOURCE = "bphn.go.id"
LIST_URL = "https://bphn.go.id/layanan/bantuan-hukum/obh"
RECORD = Path("bantuan-hukum") / "obh.yaml"
CONTACTS = Path("bantuan-hukum") / "kontak.yaml"

_TABLE = re.compile(r"\tKontak\n(?P<rows>.*?)\nShowing (?P<first>\d+) to \d+ of (?P<total>\d+) entries", re.DOTALL)
_ROW = re.compile(r"^(?P<number>\d+) \t", re.MULTILINE)
_WRAPPED_WORD = re.compile(r"(?<=\S[-/])\n")
_LINK = re.compile(r"\s*<(?:mailto|tel):[^>]*>")
_CONTACT = re.compile(r"\*Telepon:\*(?P<phones>.*)\*Handphone: \*(?P<mobiles>.*)\*Fax: \*(?P<fax>.*)", re.DOTALL)
_LETTER_SPACED = re.compile(r"\w(?: \w)+")
_WHOLE_NUMBER = re.compile(r"\+?\d+")
_CELLS = 6
_CONTACT_FIELDS = ("email", "phones", "mobiles", "fax")
# A few organisations wrote their contacts into the address: "..., Kab. Sleman. Tlp / Fax ( 0274 ) 300001".
_ADDRESS_CONTACT = re.compile(r"[\s,.]*(?:telp|tlp|e-?mail|no hp).*", re.IGNORECASE)
_HOLDS_CONTACT = re.compile(r"@|\+62\s?\d|\b0\d{2,3}[ -]?\d{3,4}[ -]?\d{2,}")


class _Dumper(yaml.SafeDumper):
    """Quotes a phone number, which another YAML reader would take for a number without its 0."""


_Dumper.add_representer(str, lambda dumper, text: dumper.represent_scalar(
    "tag:yaml.org,2002:str", text, style="'" if _WHOLE_NUMBER.fullmatch(text) else None))


class ListError(ValueError):
    """The saved pages are not the whole list, or a row does not have the known shape."""


def import_list(pages: Iterable[Path], data_dir: Path, retrieved: date) -> str:
    """Write the organisations of the saved ``pages`` as the record and its private contacts;
    returns the report line."""
    organisations = read_list([page.read_text(encoding="utf-8") for page in pages])
    public, contacts = split_contacts(organisations)
    provenance = {"source": SOURCE, "source_url": LIST_URL, "retrieved": retrieved.isoformat()}
    _write(data_dir / RECORD, {**provenance, "organisations": public})
    _write(data_dir / CONTACTS, {**provenance, "contacts": contacts})
    return f"{len(organisations)} organisations in {data_dir / RECORD}, their contacts in {data_dir / CONTACTS}"


def split_contacts(organisations: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]]]:
    """The organisations without their contacts, and the contacts by the organisation's name. An
    address that holds a contact is public up to there and whole among the contacts."""
    public: list[dict[str, Any]] = []
    contacts: dict[str, dict[str, Any]] = {}
    for organisation in organisations:
        name, printed = organisation["name"], organisation["address"]
        address = _ADDRESS_CONTACT.sub("", printed)
        if name in contacts:
            raise ListError(f"Two organisations are named {name}")
        if _HOLDS_CONTACT.search(f"{name} {address}"):
            raise ListError(f"The name or address of {name} still holds a contact")
        contacts[name] = {field: organisation[field] for field in _CONTACT_FIELDS}
        if address != printed:
            contacts[name]["address"] = printed
        public.append({field: address if field == "address" else text
                       for field, text in organisation.items() if field not in _CONTACT_FIELDS})
    return public, contacts


def _write(target: Path, record: dict[str, Any]) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(yaml.dump(record, Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=1000),
                      encoding="utf-8")


def read_list(pages: Iterable[str]) -> list[dict[str, Any]]:
    """The organisations of every page in the list's own order. Refuses a list with a row missing
    or given twice, so a forgotten page is noticed."""
    rows: list[tuple[int, str]] = []
    totals: set[int] = set()
    for page in pages:
        table = _TABLE.search(page)
        if table is None:
            raise ListError("A page has no table of organisations")
        totals.add(int(table["total"]))
        rows += _numbered_rows(table["rows"], int(table["first"]))
    rows.sort(key=lambda row: row[0])
    if len(totals) != 1 or [number for number, _ in rows] != list(range(1, max(totals) + 1)):
        raise ListError(f"{len(rows)} rows for a list of {sorted(totals)}: a page is missing or given twice")
    return [_organisation(number, text) for number, text in rows]


def _numbered_rows(table: str, first: int) -> list[tuple[int, str]]:
    """The table cut at each next number of the list: a wrapped address can also start a line with
    a number and a tab."""
    starts: list[re.Match[str]] = []
    for match in _ROW.finditer(table):
        if int(match["number"]) == first + len(starts):
            starts.append(match)
    ends = [start.start() for start in starts[1:]] + [len(table)]
    return [(int(start["number"]), table[start.end():end]) for start, end in zip(starts, ends, strict=True)]


def _organisation(number: int, row: str) -> dict[str, Any]:
    cells = row.split("\t")
    contact = _CONTACT.search(cells[-1])
    if len(cells) != _CELLS or contact is None:
        raise ListError(f"Row {number} does not have the known columns")
    name, email, address, province, accreditation = (_unwrapped(cell) for cell in cells[:-1])
    return {
        "name": name,
        "email": email,
        "address": address,
        "province": province.replace(" ", "") if _LETTER_SPACED.fullmatch(province) else province,
        "accreditation": accreditation,
        **{kind: _lines(contact[kind]) for kind in ("phones", "mobiles", "fax")},
    }


def _unwrapped(cell: str) -> str:
    """A cell on one line, without the address its link repeats. BPHN's page shows "&amp;amp;" for
    an ampersand, so what is left of the escaping is read once more."""
    joined = _WRAPPED_WORD.sub("", cell).replace("\n", " ")
    return " ".join(html.unescape(_LINK.sub("", joined)).split())


def _lines(block: str) -> list[str]:
    lines = (_LINK.sub("", line).strip() for line in block.splitlines())
    return [line for line in lines if line]
