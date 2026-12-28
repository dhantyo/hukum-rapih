"""``kantor-hukum/index.json``: the law firms of ``data/kantor-hukum/firma.yaml`` in its order
(decision 0107): ``server/records/law-firms.ts`` in ``web/``."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from ..yamlio import load_yaml
from .jstext import locale_key, slugify
from .phones import phone_links
from .titles import tanggal
from .write import write_json

RECORD = Path("kantor-hukum") / "firma.yaml"


def export_law_firms(data_dir: Path, stage: Path) -> str:
    source = data_dir / RECORD
    if not source.is_file():
        return "Exported 0 law firms"
    firms = [_published(firm) for firm in load_yaml(source.read_text(encoding="utf-8"))["firms"]]
    names = {office["province"] for firm in firms for office in firm["offices"]}
    provinces = [{"slug": slugify(name), "name": name} for name in sorted(names, key=locale_key)]
    write_json(stage / "kantor-hukum" / "index.json", {"provinces": provinces, "firms": firms})
    return f"Exported {len(firms)} law firms"


def _published(firm: dict[str, Any]) -> dict[str, Any]:
    unsupported = [area for area in firm["topics"].values() if area not in firm["practice_areas"]]
    if unsupported:
        raise ValueError(f"{firm['name']}: a topic rests on an area the firm does not list: {unsupported}")
    return {
        "name": firm["name"],
        "website": firm["website"],
        "checkedLabel": tanggal(firm["checked"]),
        "practiceAreas": firm["practice_areas"],
        "topics": [{"topic": topic, "area": area} for topic, area in firm["topics"].items()],
        "offices": [_office(office) for office in firm["offices"]],
    }


def _office(office: dict[str, Any]) -> dict[str, Any]:
    whatsapp = office["whatsapp"]
    return {
        "city": office["city"],
        "province": office["province"],
        "provinceSlug": slugify(office["province"]),
        "address": office["address"],
        "phones": phone_links(office["phones"]),
        "whatsapp": whatsapp and {"text": whatsapp, "href": f"https://wa.me/{re.sub(r'\D', '', whatsapp)}"},
        "email": office["email"],
    }
