"""A topic's timeline (hukum_rapih.corpus.lineage, decision 0065): who replaced whom, the
changes to each law's text, and which laws are drawn at all."""

from pathlib import Path

import pytest
import yaml
from recfactory import make_record, make_version

from hukum_rapih.corpus.laws import Laws
from hukum_rapih.corpus.lineage import Lines, topic_timeline
from hukum_rapih.corpus.regulations import Regulations
from hukum_rapih.corpus.write import UNDEFINED


def _repeal(target: str, **part) -> dict:
    return {"mod": "textualMod", "type": "repeal", "target": target, "citation": target,
            "at": "Pasal 1", "evidence": ["body"], "confidence": "clean", **part}


def _law(data: Path, law_id: str, date: str, tentang: str = "CONTOH", status: str = "berlaku",
         relations: tuple[dict, ...] = (), rulings: tuple[dict, ...] = (),
         **relationships) -> None:
    jenis, _, year = law_id.split("_")
    folder = data / "peraturan" / jenis / year / law_id
    folder.mkdir(parents=True)
    record = make_record(
        law_id, tentang=tentang, status=status, tanggal_penetapan=date,
        versions=[make_version(law_id, date)], relations=list(relations),
        uji_materi=list(rulings) or None,
        relationships={"amends": [], "amended_by": [], "revokes": [], "revoked_by": [],
                       "enacts": [], "enacted_by": [], **relationships})
    (folder / f"{law_id}.yaml").write_text(yaml.safe_dump(record, allow_unicode=True))


@pytest.fixture
def timeline(tmp_path):
    """UU 2/2000 replaces UU 1/1990 (still "berlaku" at BPK), and is amended, changed by a
    Perppu that a UU enacts, and repealed in part; a Pencabutan law ends the amended UU 7/1980;
    UU 9/1995 has no history."""
    data = tmp_path / "data"
    _law(data, "uu_1_1990", "1990-01-01", revoked_by=["uu_2_2000"])
    _law(data, "uu_2_2000", "2000-01-01", relations=(_repeal("uu_1_1990"),),
         revokes=["uu_1_1990"], amended_by=["uu_3_2010", "perppu_1_2015", "uu_4_2016"],
         revoked_by=["uu_5_2018"])
    _law(data, "uu_3_2010", "2010-01-01", amends=[{"id": "uu_2_2000"}])
    _law(data, "perppu_1_2015", "2015-01-01", amends=[{"id": "uu_2_2000"}],
         enacted_by=["uu_4_2016"])
    _law(data, "uu_4_2016", "2016-01-01", enacts=["perppu_1_2015"])
    _law(data, "uu_5_2018", "2018-01-01", relations=(_repeal("uu_2_2000", pasal=["5"]),),
         revokes=["uu_2_2000"])
    _law(data, "uu_7_1980", "1980-01-01", status="tidak_berlaku", amended_by=["uu_8_1985"],
         revoked_by=["uu_6_1999"])
    _law(data, "uu_8_1985", "1985-01-01", amends=[{"id": "uu_7_1980"}])
    _law(data, "uu_6_1999", "1999-01-01", tentang="PENCABUTAN UNDANG-UNDANG NOMOR 7 TAHUN 1980",
         relations=(_repeal("uu_7_1980"),), revokes=["uu_7_1980"])
    _law(data, "uu_9_1995", "1995-01-01")
    regulations = Regulations(data)
    entries = topic_timeline(regulations, Lines(regulations), regulations.all)
    return {entry["cite"]: entry for entry in entries}


def test_a_law_continues_the_lane_of_the_law_it_replaced_which_is_then_not_in_force(timeline):
    old, new = timeline["UU 1/1990"], timeline["UU 2/2000"]

    assert new["replaces"] == ["/uu/1/1990/"]
    assert old["lane"] == new["lane"] == 0
    assert (old["inForce"], new["inForce"]) == (False, True)
    assert old["end"] is None


def test_each_change_to_a_text_is_one_row_and_a_perppu_with_its_uu_is_one(timeline):
    assert [(r["kind"], r["cite"], r["enacted"] and r["enacted"]["cite"])
            for r in timeline["UU 2/2000"]["revisions"]] == [
        ("perubahan", "UU 3/2010", None),
        ("perppu", "Perppu 1/2015", "UU 4/2016"),
        ("sebagian", "UU 5/2018", None)]


def test_a_law_made_only_to_revoke_ends_a_line_without_continuing_it(timeline):
    ended = timeline["UU 7/1980"]

    assert "UU 6/1999" not in timeline
    assert ended["end"]["cite"] == "UU 6/1999"


def test_a_law_with_no_history_and_the_changes_themselves_are_not_drawn(timeline):
    assert sorted(timeline) == ["UU 1/1990", "UU 2/2000", "UU 7/1980"]


def test_a_law_that_replaced_several_takes_the_middle_lane_of_theirs(tmp_path):
    data = tmp_path / "data"
    for law_id, date in (("uu_1_1990", "1990-01-01"), ("uu_2_1991", "1991-01-01"),
                         ("uu_3_1992", "1992-01-01")):
        _law(data, law_id, date, status="tidak_berlaku")
    _law(data, "uu_4_2000", "2000-01-01",
         relations=tuple(_repeal(i) for i in ("uu_1_1990", "uu_2_1991", "uu_3_1992")))
    regulations = Regulations(data)

    lanes = {e["cite"]: e["lane"]
             for e in topic_timeline(regulations, Lines(regulations), regulations.all)}

    assert lanes["UU 4/2000"] == lanes["UU 2/1991"]
    assert len(set(lanes.values())) == 3


@pytest.fixture
def family(tmp_path):
    """UU 2/2000 (in the topic) replaced UU 1/1990 (outside it), which had replaced UU 9/1980
    (outside it); UU 3/2005 (outside) and UU 4/2009 (in the topic) both replaced UU 2/2000, as
    UU 20/2002 and UU 30/2009 both replaced UU 15/1985."""
    data = tmp_path / "data"
    _law(data, "uu_9_1980", "1980-01-01", status="tidak_berlaku")
    _law(data, "uu_1_1990", "1990-01-01", status="tidak_berlaku",
         relations=(_repeal("uu_9_1980"),))
    _law(data, "uu_2_2000", "2000-01-01", status="tidak_berlaku",
         relations=(_repeal("uu_1_1990"),))
    _law(data, "uu_3_2005", "2005-01-01", relations=(_repeal("uu_2_2000"),))
    _law(data, "uu_4_2009", "2009-01-01", relations=(_repeal("uu_2_2000"),))
    regulations = Regulations(data)
    members = [regulations.get("uu_2_2000"), regulations.get("uu_4_2009")]
    entries = topic_timeline(regulations, Lines(regulations), members)
    return {entry["cite"]: entry for entry in entries}


def test_laws_one_replacement_away_from_the_topic_are_drawn_as_outside_it(family):
    assert {cite: entry["inTopic"] for cite, entry in family.items()} == {
        "UU 1/1990": False, "UU 2/2000": True, "UU 3/2005": False, "UU 4/2009": True}


def test_the_topic_keeps_its_own_lane_on_top_when_an_outside_law_replaced_the_same_law(family):
    assert family["UU 2/2000"]["lane"] == family["UU 4/2009"]["lane"] == 0
    assert family["UU 3/2005"]["lane"] != 0


def test_each_law_sits_in_its_level_and_the_lanes_go_band_by_band_from_the_highest(tmp_path):
    """PP 2/2005 replaced PP 1/1995 and UU 2/2000 replaced UU 1/1990: the UU lane comes first
    (Pasal 7 ayat (1) huruf c before d), though the PP line is newer and in the topic too."""
    data = tmp_path / "data"
    _law(data, "pp_1_1995", "1995-01-01", status="tidak_berlaku")
    _law(data, "pp_2_2005", "2005-01-01", relations=(_repeal("pp_1_1995"),))
    _law(data, "uu_1_1990", "1990-01-01", status="tidak_berlaku")
    _law(data, "uu_2_2000", "2000-01-01", relations=(_repeal("uu_1_1990"),))
    regulations = Regulations(data, types=None)
    entries = topic_timeline(regulations, Lines(regulations), regulations.all)
    assert {(e["cite"], e["level"], e["lane"]) for e in entries} == {
        ("UU 1/1990", "c", 0), ("UU 2/2000", "c", 0), ("PP 1/1995", "d", 1), ("PP 2/2005", "d", 1)}


def test_a_law_that_replaced_one_of_another_level_starts_a_lane_in_its_own_band(tmp_path):
    data = tmp_path / "data"
    _law(data, "pp_1_1995", "1995-01-01", status="tidak_berlaku")
    _law(data, "uu_2_2000", "2000-01-01", relations=(_repeal("pp_1_1995"),))
    regulations = Regulations(data, types=None)
    entries = topic_timeline(regulations, Lines(regulations), regulations.all)
    assert [(e["cite"], e["lane"]) for e in entries] == [("PP 1/1995", 1), ("UU 2/2000", 0)]


def _struck_down(law_id: str, date: str | None, *revives: str) -> dict:
    return {"putusan": "1/PUU-I/2003", "url": "https://example.org/putusan.pdf", "amar": None,
            "date": date, "parts": [{"kind": "whole_law", "target": law_id},
                                    *({"kind": "revives", "target": t} for t in revives)]}


@pytest.fixture
def struck(tmp_path):
    """UU 2/2010 replaced UU 1/1990 and was struck down in 2013, which revived UU 1/1990 (as
    with UU 17/2012 and UU 25/1992); UU 4/2008 replaced UU 3/1995 and was struck down on a day
    no PDF gave."""
    data = tmp_path / "data"
    _law(data, "uu_1_1990", "1990-01-01")
    _law(data, "uu_2_2010", "2010-01-01", relations=(_repeal("uu_1_1990"),),
         rulings=(_struck_down("uu_2_2010", "2013-05-28", "uu_1_1990"),))
    _law(data, "uu_3_1995", "1995-01-01", status="tidak_berlaku")
    _law(data, "uu_4_2008", "2008-01-01", relations=(_repeal("uu_3_1995"),),
         rulings=(_struck_down("uu_4_2008", None),))
    regulations = Regulations(data)
    entries = topic_timeline(regulations, Lines(regulations), regulations.all)
    return {entry["cite"]: entry for entry in entries}


def test_a_law_struck_down_ends_on_the_day_the_ruling_was_read_out(struck):
    entry = struck["UU 2/2010"]
    assert (entry["inForce"], entry["end"], entry["struck"]["date"]) == (False, None, "2013-05-28")


def test_a_law_the_ruling_revived_shares_its_lane_with_the_law_that_stood_in_for_it(struck):
    old, new = struck["UU 1/1990"], struck["UU 2/2010"]
    assert old["inForce"] is True
    assert old["revived"]["by"]["cite"] == "UU 2/2010"
    assert old["lane"] == new["lane"]


def test_a_struck_law_outside_the_topic_stands_in_its_lane_and_the_revived_law_goes_on(tmp_path):
    """As UU 20/2002 (BPK: another subject) stood in for UU 15/1985 until 2004, which UU 30/2009
    then replaced; the dates here are made up."""
    data = tmp_path / "data"
    _law(data, "uu_1_1985", "1985-01-01", status="tidak_berlaku")
    _law(data, "uu_2_2002", "2002-01-01", relations=(_repeal("uu_1_1985"),),
         rulings=(_struck_down("uu_2_2002", "2004-12-15", "uu_1_1985"),))
    _law(data, "uu_3_2009", "2009-01-01", relations=(_repeal("uu_1_1985"),))
    regulations = Regulations(data)
    members = [regulations.get("uu_1_1985"), regulations.get("uu_3_2009")]
    entries = topic_timeline(regulations, Lines(regulations), members)
    assert {(e["cite"], e["lane"]) for e in entries} == {
        ("UU 1/1985", 0), ("UU 2/2002", 0), ("UU 3/2009", 0)}


def test_a_ruling_with_no_date_ends_nothing(struck):
    entry = struck["UU 4/2008"]
    assert (entry["inForce"], entry["struck"]) == (True, None)


def test_a_law_page_names_the_ruling_and_drops_the_revocation_it_undid(tmp_path):
    """Decision 0079: as UU 20/2002 (BPK: "berlaku") struck down in 2004, which revived UU 15/1985
    until UU 30/2009 revoked it; the dates here are made up."""
    data = tmp_path / "data"
    _law(data, "uu_1_1985", "1985-01-01", status="tidak_berlaku", revoked_by=["uu_2_2002", "uu_3_2009"])
    _law(data, "uu_2_2002", "2002-01-01", revokes=["uu_1_1985"],
         rulings=(_struck_down("uu_2_2002", "2004-12-15", "uu_1_1985"),))
    _law(data, "uu_3_2009", "2009-01-01", revokes=["uu_1_1985"])
    _law(data, "uu_4_2008", "2008-01-01", rulings=(_struck_down("uu_4_2008", None),))
    laws = Laws(data)

    def page(law_id: str) -> dict:
        return laws.reader_law(laws.regulations.get(law_id), None, [])

    struck = page("uu_2_2002")
    assert (struck["status"], struck["statusLabel"]) == ("tidak_berlaku", "Tidak berlaku")
    assert (struck["struck"]["putusan"], struck["struck"]["date"]) == ("1/PUU-I/2003", "2004-12-15")
    revived = page("uu_1_1985")
    assert [r["label"] for r in revived["revokedBy"]] == ["UU 3/2009 tentang Contoh"]
    assert revived["revived"] is UNDEFINED          # revoked again since: it says only that
    _law(data, "uu_5_1992", "1992-01-01", revoked_by=["uu_6_2012"])
    _law(data, "uu_6_2012", "2012-01-01", revokes=["uu_5_1992"],
         rulings=(_struck_down("uu_6_2012", "2014-05-28", "uu_5_1992"),))
    laws = Laws(data)
    again = page("uu_5_1992")                        # as UU 25/1992, revived by the ruling on UU 17/2012
    assert (again["revokedBy"], again["revived"]["date"]) == ([], "2014-05-28")
    undated = page("uu_4_2008")                      # binds from no known day: BPK's status stands
    assert (undated["status"], undated["struck"]) == ("berlaku", UNDEFINED)
