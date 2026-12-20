"""The granted rulings on MK's own list that BPK's pages lack, added to the laws they test
(hukum_rapih.sources.mk_list, decision 0071). The page below follows the form of mkri.id's
Next.js data; its rulings are made up."""

import json
from pathlib import Path

import pytest
import yaml
from recfactory import make_record

from hukum_rapih.sources.mk_list import add, flight, granted, law_tested, listed


def _ruling(number: str, subject: str, kind: str = "Mengabulkan Sebagian (Ditolak)",
            amar: str = "Dikabulkan Sebagian") -> dict:
    return {"jenisnya": "PUU", "no_perkara": number, "pokok_perkara": subject,
            "amar_putusan": amar, "status": kind, "date": "2015-03-04T10:00:00+07:00",
            "supporting_file": f"https://s.mkri.id/{number.split('/')[0]}.pdf"}


def test_the_rulings_are_read_from_the_pages_nextjs_data():
    """The data is a JS string: quotes inside a ruling's text are escaped twice."""
    rulings = [_ruling("1/PUU-XIII/2015", 'Pengujian "UU" Nomor 1 Tahun 2002'),
               _ruling("2/PUU-XIII/2015", "Pengujian Undang-Undang Nomor 2 Tahun 2002")]
    data = f'[{{"meta":{{"totalPages":3}},"items":{json.dumps(rulings)}}}]'
    page = "".join(f"<script>self.__next_f.push([1,{json.dumps(part)}])</script>"
                   for part in (data[:40], data[40:]))
    assert listed(flight(page)) == rulings


@pytest.mark.parametrize(("kind", "amar", "is_granted"), [
    ("Mengabulkan Seluruhnya", "Dikabulkan", True),
    ("Mengabulkan Sebagian (Ditolak)", "Dikabulkan Sebagian", True),
    ("Menolak Seluruhnya", "Ditolak", False),
    ("-", "Dikabulkan Sebagian", True),          # the first years' rulings give no kind
    ("-", "Tidak Dapat Diterima", False),
    ("Sela / Provisi", "Dikabulkan", False),     # an interim ruling
])
def test_a_ruling_is_granted_by_its_kind_or_else_its_amar(kind, amar, is_granted):
    assert granted({"status": kind, "amar_putusan": amar}) is is_granted


LAWS = {"uu_5_1986", "uu_9_2004", "uu_36_2014", "perppu_49_1960", "uu_1_1946", "uu_39_1999"}


@pytest.mark.parametrize(("subject", "law"), [
    ("Pengujian UU No. 5 Tahun 1986 sebagaimana telah diubah dengan UU No. 9 Tahun 2004",
     "uu_5_1986"),                                         # the law amended, not the amending one
    ("Pengujian UU No.36 Tahun 2014 tentang Tenaga Kesehatan [Pasal 1]", "uu_36_2014"),
    ("Pengujian Undang-Undang Nomor 49 Prp Tahun 1960 tentang Panitia", "perppu_49_1960"),
    ("Pengujian Materiil Kitab Undang-Undang Hukum Pidana terhadap UUD 1945", "uu_1_1946"),
    ("Pengujian Materiil Undang\u2013Undang Nomor 39 Tahun 1999 tentang HAM", "uu_39_1999"),
    ("Pengujian Materiil Kitab Undang-Undang Hukum Dagang", None),
])
def test_the_law_tested_is_the_first_the_subject_names_that_is_in_data(subject, law):
    assert law_tested(subject, LAWS) == law


def test_a_granted_ruling_no_law_lists_is_added_to_the_law_it_tests(tmp_path: Path):
    folder = tmp_path / "peraturan" / "uu" / "1986" / "uu_5_1986"
    folder.mkdir(parents=True)
    listed_by_bpk = {"putusan": "PUTUSAN Nomor 3/PUU-XIII/2015", "url": "https://bpk/3.pdf",
                     "amar": "Mengabulkan."}
    (folder / "uu_5_1986.yaml").write_text(yaml.safe_dump(make_record(
        "uu_5_1986", uji_materi=[listed_by_bpk])))
    rulings = [_ruling("1/PUU-XIII/2015", "Pengujian UU No. 5 Tahun 1986"),
               _ruling("2/PUU-XIII/2015", "Pengujian UU No. 5 Tahun 1986", "Menolak Seluruhnya"),
               _ruling("3/PUU-XIII/2015", "Pengujian UU No. 5 Tahun 1986"),
               _ruling("4/PUU-XIII/2015", "Pengujian Kitab Undang-Undang Hukum Dagang")]

    lines = list(add(tmp_path, rulings))
    stored = yaml.safe_load((folder / "uu_5_1986.yaml").read_text())["uji_materi"]
    assert stored == [listed_by_bpk, {
        "putusan": "1/PUU-XIII/2015", "url": "https://s.mkri.id/1.pdf", "amar": None,
        "sumber": "mk", "date": "2015-03-04"}]
    assert [line.split()[0] for line in lines] == ["add", "skip"]
