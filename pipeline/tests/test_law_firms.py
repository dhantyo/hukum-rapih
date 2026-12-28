"""The law firms as published for the website (hukum_rapih.corpus.law_firms, decision 0107)."""

import json

import pytest
import yaml

from hukum_rapih.corpus.law_firms import RECORD, export_law_firms


def _export(tmp_path, topics):
    office = {"city": "Malang", "province": "Jawa Timur", "address": None, "phones": ["(0341) 300001"],
              "whatsapp": "+62 812-0000-0001", "email": None}
    firm = {"name": "Kantor Contoh", "website": "https://contoh.id", "offices": [office],
            "practice_areas": ["FAMILY LAW"], "topics": topics, "sources": [], "checked": "2026-12-28"}
    source = tmp_path / "data" / RECORD
    source.parent.mkdir(parents=True)
    source.write_text(yaml.safe_dump({"firms": [firm]}))
    export_law_firms(tmp_path / "data", tmp_path / "stage")
    return json.loads((tmp_path / "stage" / "kantor-hukum" / "index.json").read_text())


def test_a_firm_is_published_with_links_to_reach_its_offices(tmp_path):
    assert _export(tmp_path, {"keluarga-dan-waris": "FAMILY LAW"}) == {
        "provinces": [{"slug": "jawa-timur", "name": "Jawa Timur"}],
        "firms": [{
            "name": "Kantor Contoh", "website": "https://contoh.id", "checkedLabel": "28 Desember 2026",
            "practiceAreas": ["FAMILY LAW"],
            "topics": [{"topic": "keluarga-dan-waris", "area": "FAMILY LAW"}],
            "offices": [{
                "city": "Malang", "province": "Jawa Timur", "provinceSlug": "jawa-timur", "address": None,
                "phones": [{"text": "(0341) 300001", "href": "tel:0341300001"}],
                "whatsapp": {"text": "+62 812-0000-0001", "href": "https://wa.me/6281200000001"},
                "email": None}]}]}


def test_a_topic_the_firm_does_not_list_is_refused(tmp_path):
    with pytest.raises(ValueError, match="TAX"):
        _export(tmp_path, {"pajak": "TAX"})
