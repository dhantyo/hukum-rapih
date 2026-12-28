"""``bantuan-hukum/index.json`` (the provinces) and ``bantuan-hukum/<slug>.json`` (one province's
accredited legal aid organisations, in the order of BPHN's list), from ``data/bantuan-hukum/``
(decision 0106): ``server/records/legal-aid.ts`` in ``web/``. The contacts are in a private file that
a public checkout lacks: without it the organisations are exported with none."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from ..sources.bphn_obh import CONTACTS, RECORD
from ..yamlio import load_yaml
from .jstext import locale_key, slugify
from .phones import phone_links
from .titles import tanggal
from .write import write_json

FOLDER = "bantuan-hukum"
_ABBREVIATIONS = {"DI", "DKI"}
_NO_CONTACT: dict[str, Any] = {"email": "", "phones": [], "mobiles": []}


def export_legal_aid(data_dir: Path, stage: Path) -> str:
    source = data_dir / RECORD
    if not source.is_file():
        return "Exported 0 legal aid organisations"
    record = load_yaml(source.read_text(encoding="utf-8"))
    contacts = _contacts(data_dir)
    by_province: dict[str, list[dict[str, Any]]] = {}
    for organisation in record["organisations"]:
        by_province.setdefault(organisation["province"], []).append(
            _published({**organisation, **contacts.get(organisation["name"], _NO_CONTACT)}))
    provenance = {"sourceUrl": record["source_url"], "retrieved": record["retrieved"],
                  "retrievedLabel": tanggal(record["retrieved"])}
    names = sorted(by_province, key=locale_key)
    provinces = [{"slug": slugify(name), "name": _readable(name), "count": len(by_province[name])}
                 for name in names]
    write_json(stage / FOLDER / "index.json", {**provenance, "provinces": provinces})
    for name, province in zip(names, provinces, strict=True):
        write_json(stage / FOLDER / f"{province['slug']}.json",
                   {**provenance, "name": province["name"], "organisations": by_province[name]})
    reachable = sum(organisation["name"] in contacts for organisation in record["organisations"])
    return (f"Exported {len(record['organisations'])} legal aid organisations in {len(provinces)} provinces, "
            f"{reachable} with contacts")


def _contacts(data_dir: Path) -> dict[str, dict[str, Any]]:
    source = data_dir / CONTACTS
    return load_yaml(source.read_text(encoding="utf-8"))["contacts"] if source.is_file() else {}


def _readable(name: str) -> str:
    """A province in the usual case; BPHN's list prints it in capitals ("DKI JAKARTA")."""
    return " ".join(word if word in _ABBREVIATIONS else word.capitalize() for word in name.split())


def _published(organisation: dict[str, Any]) -> dict[str, Any]:
    return {"name": organisation["name"], "address": organisation["address"],
            "accreditation": organisation["accreditation"], "email": organisation["email"],
            "phones": phone_links([*organisation["mobiles"], *organisation["phones"]])}
