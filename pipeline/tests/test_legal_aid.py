"""BPHN's list of legal aid organisations (decision 0106): read from pages saved as text
(hukum_rapih.sources.bphn_obh) and published by province (hukum_rapih.corpus.legal_aid)."""

import json

import pytest
import yaml

from hukum_rapih.cli import main
from hukum_rapih.corpus.legal_aid import export_legal_aid
from hukum_rapih.sources.bphn_obh import CONTACTS, RECORD, ListError, read_list, split_contacts

HEAD = "Search:\n\n# \tNama OBH \tEmail OBH \tAlamat \tProvinsi \tAkreditasi \tKontak\n"

FIRST = """1 \tLBH CONTOH &amp; REKAN \t
kantor@contoh-
hukum.id <mailto:kantor@contoh-
hukum.id> \tJl. Medan-
Banda Aceh No.
20 \tACEH \tC \t*Telepon:*
-
*Handphone: *
0812 0000 0001 <tel:0812 0000 0001>
*Fax: *
"""

SECOND = """2 \tPOS CONTOH -
MERAUKE \tpos@contoh.id <mailto:pos@contoh.id> \tJl. Contoh RT 01/
RW 02 \tP A P
U A \tB \t*Telepon:*
(0971) 300001
*Handphone: *
*Fax: *
0971300002
"""


def _page(rows: str, first: int, last: int, total: int) -> str:
    return f"{HEAD}{rows}\nShowing {first} to {last} of {total} entries\n"


PAGES = [_page(FIRST, 1, 1, 2), _page(SECOND, 2, 2, 2)]


def test_wrapped_rows_are_read_as_the_page_prints_them():
    assert read_list(PAGES) == [
        {"name": "LBH CONTOH & REKAN", "email": "kantor@contoh-hukum.id",
         "address": "Jl. Medan-Banda Aceh No. 20", "province": "ACEH", "accreditation": "C",
         "phones": ["-"], "mobiles": ["0812 0000 0001"], "fax": []},
        {"name": "POS CONTOH - MERAUKE", "email": "pos@contoh.id",
         "address": "Jl. Contoh RT 01/RW 02", "province": "PAPUA", "accreditation": "B",
         "phones": ["(0971) 300001"], "mobiles": [], "fax": ["0971300002"]},
    ]


def test_an_address_line_that_starts_with_a_number_is_not_a_new_row():
    one_page = [_page(FIRST + SECOND, 1, 2, 2)]
    assert read_list(one_page) == read_list(PAGES)


@pytest.mark.parametrize("pages", [PAGES[:1], [*PAGES, PAGES[0]], ["Just a moment..."]],
                         ids=["a page missing", "a page twice", "no table"])
def test_an_incomplete_list_is_refused(pages):
    with pytest.raises(ListError):
        read_list(pages)


def _organisation(**fields):
    return {"name": "LBH CONTOH", "email": "a@contoh.id", "address": "Jl. Contoh", "province": "ACEH",
            "accreditation": "C", "phones": [], "mobiles": [], "fax": [], **fields}


@pytest.mark.parametrize(("printed", "public"), [
    ("Jl. Contoh RT 001 RW 002, Depok 16431", "Jl. Contoh RT 001 RW 002, Depok 16431"),
    ("Jl. Contoh, Depok.telp : 021-30000001 mobile : 0812-0000-0001", "Jl. Contoh, Depok"),
    ("Jl. Contoh, PurworejoTlp 08120000001", "Jl. Contoh, Purworejo"),
    ("Jl. Contoh, email :a@contoh.id No Hp:08120000001,", "Jl. Contoh"),
])
def test_the_public_address_stops_before_a_contact(printed, public):
    (organisation,), contacts = split_contacts([_organisation(address=printed)])
    assert organisation == {"name": "LBH CONTOH", "address": public, "province": "ACEH", "accreditation": "C"}
    assert contacts["LBH CONTOH"].get("address", public) == printed


@pytest.mark.parametrize("organisations", [
    [_organisation(address="Jl. Contoh 0812-0000-0001")],
    [_organisation(address="Jl. Contoh a@contoh.id")],
    [_organisation(name="LBH CONTOH 081200000001")],
    [_organisation(), _organisation(province="BALI")],
], ids=["a number", "an email", "a number in the name", "a name twice"])
def test_a_list_that_cannot_be_split_is_refused(organisations):
    with pytest.raises(ListError):
        split_contacts(organisations)


def _export(tmp_path, *organisations, with_contacts=True):
    data, stage = tmp_path / "data", tmp_path / "stage"
    (data / RECORD).parent.mkdir(parents=True)
    public, contacts = split_contacts([_organisation(**fields) for fields in organisations])
    (data / RECORD).write_text(yaml.safe_dump({
        "source_url": "https://bphn.go.id/obh", "retrieved": "2026-12-28", "organisations": public}))
    if with_contacts:
        (data / CONTACTS).write_text(yaml.safe_dump({"contacts": contacts}))
    export_legal_aid(data, stage)
    return {path.name: json.loads(path.read_text()) for path in (stage / "bantuan-hukum").iterdir()}


def test_each_province_gets_a_file_with_its_organisations_in_the_lists_order(tmp_path):
    files = _export(tmp_path, {"name": "Z"}, {"name": "K", "province": "KEP. BANGKA BELITUNG"},
                    {"name": "D", "province": "DKI JAKARTA"}, {"name": "A"})
    assert files["index.json"] == {
        "sourceUrl": "https://bphn.go.id/obh", "retrieved": "2026-12-28",
        "retrievedLabel": "28 Desember 2026",
        "provinces": [{"slug": "aceh", "name": "Aceh", "count": 2},
                      {"slug": "dki-jakarta", "name": "DKI Jakarta", "count": 1},
                      {"slug": "kep-bangka-belitung", "name": "Kep. Bangka Belitung", "count": 1}]}
    assert [o["name"] for o in files["aceh.json"]["organisations"]] == ["Z", "A"]


@pytest.mark.parametrize(("printed", "href"), [
    ("0812-0000-0001", "tel:081200000001"),
    ("+62 081 200 000 001", "tel:+6281200000001"),
    ("(0971) 300001", "tel:0971300001"),
    ("62 31 300 0001", "tel:+62313000001"),
    ("300001", None),               # no area code
    ("(0341) 300018-19", None),     # two numbers in one
    ("0341 300018 2902", None),     # an extension
])
def test_only_a_whole_number_can_be_dialled(tmp_path, printed, href):
    published = _export(tmp_path, {"phones": [printed]})["aceh.json"]["organisations"][0]
    assert published["phones"] == [{"text": printed, "href": href}]


def test_placeholders_and_repeated_numbers_are_not_published(tmp_path):
    published = _export(tmp_path, {"mobiles": ["0812 0000 0001"],
                                   "phones": ["-", "000", "(0736)", "081200000001"]})
    assert [p["text"] for p in published["aceh.json"]["organisations"][0]["phones"]] == ["0812 0000 0001"]


def test_the_site_shows_the_address_as_printed(tmp_path):
    printed = "Jl. Contoh. Telp 08120000001"
    published = _export(tmp_path, {"address": printed})["aceh.json"]["organisations"][0]
    assert (published["address"], published["email"]) == (printed, "a@contoh.id")


def test_a_checkout_without_the_private_contacts_exports_the_organisations(tmp_path):
    files = _export(tmp_path, {"mobiles": ["081200000001"]}, with_contacts=False)
    assert files["aceh.json"]["organisations"] == [
        {"name": "LBH CONTOH", "address": "Jl. Contoh", "accreditation": "C", "email": "", "phones": []}]


def test_a_corpus_without_the_list_exports_nothing(tmp_path):
    export_legal_aid(tmp_path / "data", tmp_path / "stage")
    assert not (tmp_path / "stage").exists()


def test_the_command_records_the_day_and_keeps_the_zero_of_a_number(tmp_path):
    pages = [tmp_path / "1.html", tmp_path / "2.html"]
    for path, text in zip(pages, PAGES, strict=True):
        path.write_text(text)
    assert main(["--data-dir", str(tmp_path / "data"), "import-obh", *map(str, pages),
                 "--retrieved", "2026-12-28"]) == 0
    written = (tmp_path / "data" / RECORD).read_text()
    assert "retrieved: '2026-12-28'" in written
    assert "contoh-hukum.id" not in written
    assert "- '0971300002'" in (tmp_path / "data" / CONTACTS).read_text()
