"""peraturan.go.id's typed PDFs for laws whose BPK text was read with OCR, through free proxies
(decision 0030). The site and the proxies are fakes: nothing goes to the network."""
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from recfactory import make_record, make_version

from hukum_rapih import cli
from hukum_rapih.pdf.structure import PARSER_REDO_BELOW, PARSER_VERSION
from hukum_rapih.records import load_record, save_record
from hukum_rapih.sources import peraturan_bpk as bpk
from hukum_rapih.sources import peraturan_go_id as go_id
from hukum_rapih.sources import proxies
from hukum_rapih.sources.proxies import Blocked, NotReached, Rotating

FIX = Path(__file__).parent / "fixtures" / "bpk"


def through(monkeypatch, answer) -> list[tuple[str | None, str]]:
    """Every proxy's requests go to ``answer(proxy, request)`` instead of the network.
    Returns (proxy, path) of each request, in order."""
    sent = []

    def client_for(proxy):
        def handler(request):
            sent.append((proxy, request.url.path))
            return answer(proxy, request)

        return httpx.Client(transport=httpx.MockTransport(handler))

    monkeypatch.setattr(proxies, "client_for", client_for)
    return sent


def dead(proxy, request):
    raise httpx.ConnectError("refused", request=request)


# ---- proxies ----------------------------------------------------------------------------------

def test_requests_stay_on_the_proxy_that_answers_after_skipping_a_dead_one(monkeypatch):
    sent = through(monkeypatch, lambda proxy, request: dead(proxy, request) if proxy == "http://dead:1"
                   else httpx.Response(200, text="ok"))
    client = Rotating(["http://dead:1", "http://good:2"], delay=0)
    assert client.get("/a").text == "ok" and client.get("/b").text == "ok"
    assert sent == [("http://dead:1", "/a"), ("http://good:2", "/a"), ("http://good:2", "/b")]


def test_a_request_gives_up_after_tries_proxies(monkeypatch):
    sent = through(monkeypatch, dead)
    with pytest.raises(NotReached):
        Rotating([f"http://p{n}:1" for n in range(proxies.TRIES + 2)], delay=0).get("/a")
    assert len(sent) == proxies.TRIES


def test_five_refusals_in_a_row_stop_the_run(monkeypatch):
    sent = through(monkeypatch, lambda proxy, request: httpx.Response(429))
    client = Rotating([f"http://p{n}:1" for n in range(8)], delay=0)
    with pytest.raises(NotReached):
        client.get("/a")                                    # four refusals
    with pytest.raises(Blocked):
        client.get("/b")                                    # the fifth in a row
    assert len(sent) == proxies.BLOCKED_IN_A_ROW


def test_an_answer_between_refusals_starts_the_count_again(monkeypatch):
    codes = iter([403] * 4 + [200] + [403] * 4)
    through(monkeypatch, lambda proxy, request: httpx.Response(next(codes)))
    client = Rotating([f"http://p{n}:1" for n in range(8)], delay=0)
    with pytest.raises(NotReached):
        client.get("/a")
    assert client.get("/b").status_code == 200
    with pytest.raises(NotReached):                         # four more: not five in a row
        client.get("/c")


class MalformedReply(Exception):
    """What socksio raises on a SOCKS5 proxy's malformed reply: no httpx error (run 46150453977)."""


def test_a_proxy_that_fails_outside_httpx_is_skipped_like_a_dead_one(monkeypatch):
    def answer(proxy, request):
        if proxy == "socks5://broken:1":
            raise MalformedReply("Malformed reply")
        return httpx.Response(200, text="ok")

    sent = through(monkeypatch, answer)
    assert Rotating(["socks5://broken:1", "http://good:2"], delay=0).get("/a").text == "ok"
    assert sent == [("socks5://broken:1", "/a"), ("http://good:2", "/a")]


def test_the_wait_doubles_after_each_failure_and_drops_back_after_an_answer(monkeypatch):
    waits = []
    monkeypatch.setattr(proxies, "time", SimpleNamespace(monotonic=lambda: 1000.0, sleep=waits.append))
    results = iter(["dead", "dead", "dead", 200, 200])
    through(monkeypatch, lambda proxy, request: dead(proxy, request) if next(results) == "dead"
            else httpx.Response(200))
    client = Rotating([f"http://p{n}:1" for n in range(4)], delay=2.0)
    client.get("/a")
    client.get("/b")
    assert waits == [4.0, 8.0, 16.0, 2.0]


# ---- typed PDFs -------------------------------------------------------------------------------

PDF_PATH = "/files/uu-no-5-tahun-2026.pdf"
PDF_URL = "https://peraturan.go.id" + PDF_PATH
LAW_PAGE = "/id/uu-no-5-tahun-2026"
TEXT = "uu_5_2026_2026-06-17.txt"
OCR_TEXT = "BODY\n  ART 1 -\n    " + "satu " * 8 + "\n  ART 2 -\n    " + "dua " * 8 + "\n"
LAW = ["Menimbang : a. bahwa x;", "Pasal 1", "satu " * 8, "Pasal 2", "dua " * 8,
       "Disahkan di Jakarta", "pada tanggal 17 Juni 2026"]
PENJELASAN = ["PENJELASAN", "ATAS", "UNDANG-UNDANG REPUBLIK INDONESIA", "NOMOR 5 TAHUN 2026", "I. UMUM",
              "Teks.", "II. PASAL DEMI PASAL", "Pasal 1", "Cukup jelas.", "Pasal 2", "Cukup jelas.",
              "TAMBAHAN LEMBARAN NEGARA REPUBLIK INDONESIA NOMOR 7001"]
LAMPIRAN = ["LAMPIRAN", "Daftar satu dua tiga empat lima.", "enam tujuh delapan sembilan sepuluh.",
            "sebelas dua belas tiga belas empat belas."]          # over TYPED_CHARS_PER_PAGE: typed


def pdf_of(lines: list[str]) -> bytes:
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page()
    for k, line in enumerate(lines):
        page.insert_text((72, 72 + 20 * k), line)
    return doc.tobytes()


def ocrd_law(tmp_path, pdf_url: str | None = PDF_URL, recorded_sha: str | None = None) -> Path:
    """UU 5/2026 with a text read with OCR from BPK's scan; ``pdf_url``: its PDF on
    peraturan.go.id as the record names it; ``recorded_sha``: that PDF's line in the manifest."""
    folder = tmp_path / "peraturan" / "uu" / "2026" / "uu_5_2026"
    folder.mkdir(parents=True)
    (folder / TEXT).write_text(OCR_TEXT)
    rec = make_record(
        "uu_5_2026", tanggal_penetapan="2026-06-17",
        source_url="https://peraturan.bpk.go.id/Details/350096/uu-no-5-tahun-2026",
        other_sources=[{"source_url": "https://peraturan.go.id/id/uu-no-5-tahun-2026", "source_pdf_url": pdf_url}],
        bpk={"id": 350096, "files": [{"url": "https://peraturan.bpk.go.id/Download/9/UU%205%202026.pdf",
                                      "bpk_file_id": 9, "filename": "UU 5 2026.pdf", "sha256": "b" * 64}]},
        versions=[make_version("uu_5_2026", "2026-06-17", pasal_count=2, parser_version=PARSER_VERSION,
                               pdf_source="peraturan.bpk.go.id", ocr=True, ocr_engine="indra")])
    save_record(folder / "uu_5_2026.yaml", rec)
    if recorded_sha:
        manifest = tmp_path / "sources" / "manifests" / "peraturan.go.id.jsonl"
        manifest.parent.mkdir(parents=True)
        manifest.write_text(json.dumps({"source_url": pdf_url, "fetched_at": "2026-11-20T22:04:41+00:00",
                                        "sha256": recorded_sha, "bytes": 1, "doc_id": "uu_5_2026"}) + "\n")
    return folder / "uu_5_2026.yaml"


def site(monkeypatch, files: dict[str, bytes]) -> Rotating:
    """peraturan.go.id serving ``files`` (path -> body), UU 5/2026's page linking each of them as
    the site's "Dokumen Peraturan" row does, and 404 for the rest, through one proxy."""
    row = "&nbsp;".join(f'<a href="{p}"><img src="/img/icon/pdf2.png"></a>' for p in files)
    pages = {LAW_PAGE: f"<tr><th>Dokumen Peraturan</th><td>{row}</td></tr>".encode(), **files}
    through(monkeypatch, lambda proxy, request: httpx.Response(200, content=pages[request.url.path])
            if request.url.path in pages else httpx.Response(404))
    return Rotating(["http://proxy:1"], delay=0)


def sha(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


class ScanOnBpk:
    """BPK: UU 5/2026's saved detail page, and a scan for its PDF."""

    def __init__(self):
        self.calls = []

    def get(self, url):
        self.calls.append(url)
        body = pdf_of([]) if "/Download/" in url else (FIX / "details_uu_5_2026.html").read_bytes()
        return SimpleNamespace(content=body, text=body.decode("latin-1"), headers={})


def test_a_typed_pdf_replaces_the_ocr_text_and_a_later_bpk_import_keeps_it(tmp_path, monkeypatch):
    pdf = pdf_of(LAW)
    path = ocrd_law(tmp_path, recorded_sha=hashlib.sha256(pdf).hexdigest())
    client = site(monkeypatch, {PDF_PATH: pdf})
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == [f"ok   uu_5_2026: replaced; {PDF_URL}: 2 pasal"]
    rec = load_record(path)
    assert rec["versions"][0]["pdf_source"] == "peraturan.go.id" and "ocr" not in rec["versions"][0]
    assert (path.parent / TEXT).read_text() != OCR_TEXT
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == []          # done: not looked at again

    typed = (path.parent / TEXT).read_text()
    s = ScanOnBpk()
    line = bpk.import_one(s, bpk.Listing("/Details/350096/uu-no-5-tahun-2026", 350096), "uu",
                          tmp_path, {350096: path})
    assert line.startswith("skip uu_5_2026") and s.calls == []         # BPK's scan is not read
    assert (path.parent / TEXT).read_text() == typed


def test_a_pdf_other_than_the_one_recorded_is_not_used(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path, recorded_sha="0" * 64)
    client = site(monkeypatch, {PDF_PATH: pdf_of(LAW)})
    [line] = go_id.typed_pdfs(client, "uu", tmp_path)
    assert line.startswith("ok   uu_5_2026: differs;")
    assert (path.parent / TEXT).read_text() == OCR_TEXT and load_record(path)["versions"][0]["ocr"]
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == []          # the same file: final


def test_a_pdf_without_a_text_layer_is_not_converted_but_recorded(tmp_path, monkeypatch):
    scan = pdf_of([])
    path = ocrd_law(tmp_path)                       # the manifest has no line for it yet
    client = site(monkeypatch, {PDF_PATH: scan})
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == [f"ok   uu_5_2026: scan; {PDF_URL}: no text layer"]
    assert (path.parent / TEXT).read_text() == OCR_TEXT
    [entry] = [json.loads(x) for x in (tmp_path / "sources/manifests/peraturan.go.id.jsonl").read_text().splitlines()]
    assert entry["sha256"] == hashlib.sha256(scan).hexdigest() and entry["doc_id"] == "uu_5_2026"
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == []


def test_without_a_known_pdf_its_detail_page_names_it(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path, pdf_url=None)
    client = site(monkeypatch, {PDF_PATH: pdf_of(LAW)})
    [line] = go_id.typed_pdfs(client, "uu", tmp_path)
    assert line.startswith(f"ok   uu_5_2026: replaced; {PDF_URL}")
    assert load_record(path)["versions"][0]["pdf_source"] == "peraturan.go.id"


def test_a_law_the_site_did_not_answer_for_is_tried_again(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path)
    client = site(monkeypatch, {})
    [line] = go_id.typed_pdfs(client, "uu", tmp_path)
    assert line.startswith("FAIL uu_5_2026")
    assert "typed_pdf" not in load_record(path)
    assert len(list(go_id.typed_pdfs(client, "uu", tmp_path))) == 1


FILES = {"files": ["https://peraturan.go.id/files/uu5-2026bt.pdf"]}


@pytest.mark.parametrize("ocr, look, wanted", [
    (True, None, True),                                                                  # never looked
    (False, None, False),                                                                # BPK's typed text
    (True, {"outcome": "kept", "parser_version": PARSER_REDO_BELOW, **FILES}, False),    # parser still good
    (True, {"outcome": "kept", "parser_version": PARSER_REDO_BELOW - 1, **FILES}, True),  # parser moved on
    (True, {"outcome": "scan", "parser_version": PARSER_REDO_BELOW - 1, **FILES}, False),  # a scan stays one
    (True, {"outcome": "unclear", "parser_version": PARSER_REDO_BELOW - 1, **FILES}, False),  # so do names
    # a look before the files were joined read the first PDF only: one that kept the old text is
    # redone (uu_10_2014's body without its Penjelasan), one that replaced it is not
    (True, {"outcome": "kept", "parser_version": PARSER_REDO_BELOW}, True),
    (True, {"outcome": "replaced", "parser_version": PARSER_REDO_BELOW}, False),
])
def test_which_laws_are_looked_at(ocr, look, wanted):
    rec = make_record("uu_5_2026", versions=[make_version("uu_5_2026", ocr=ocr or None)],
                      **({"typed_pdf": {**look, "note": "n"}} if look else {}))
    assert go_id.wants_typed_pdf(rec) is wanted


# ---- a law in several files -------------------------------------------------------------------

def files_named(*names: str) -> list[str]:
    return [f"https://peraturan.go.id/files/{n}" for n in names]


@pytest.mark.parametrize("names, order", [                 # names as the site gives them
    (["uu12-2011lmp2.pdf", "uu12-2011pjl.pdf", "uu12-2011lmp1.pdf", "uu12-2011bt.pdf"],
     ["uu12-2011bt.pdf", "uu12-2011pjl.pdf", "uu12-2011lmp1.pdf", "uu12-2011lmp2.pdf"]),
    (["uu1-2012lamp.pdf", "uu1-2012pjl.pdf", "uu1-2012bt.pdf"],
     ["uu1-2012bt.pdf", "uu1-2012pjl.pdf", "uu1-2012lamp.pdf"]),
    (["UU12-2019PJL.pdf", "UU12-2019BT.pdf"], ["UU12-2019BT.pdf", "UU12-2019PJL.pdf"]),
    (["uu10-2009pjl.pdf", "uu10-2009.pdf"], ["uu10-2009.pdf", "uu10-2009pjl.pdf"]),
    (["UU+13+2016+Indonesia.pdf"], ["UU+13+2016+Indonesia.pdf"]),
    (["uu13-2016bt.pdf", "UU+13+2016+Indonesia.pdf"], None),
    (["uu10-2009.pdf", "uu10-2009bt.pdf"], None),
    (["uu1-2012lamp.pdf", "uu1-2012lmp.pdf", "uu1-2012bt.pdf"], None),
], ids=["bt pjl lmp1 lmp2", "bt pjl lamp", "upper case", "a body named by its year", "one file",
        "a name of no known ending", "two bodies", "two lampiran of one number"])
def test_the_names_of_a_laws_files_give_their_reading_order(names, order):
    assert go_id.reading_order(files_named(*names)) == (order and files_named(*order))


def test_a_laws_files_are_read_as_one_text_in_reading_order(tmp_path, monkeypatch):
    bt, pjl, lamp = pdf_of(LAW), pdf_of(PENJELASAN), pdf_of(LAMPIRAN)
    bt_url, pjl_url, lamp_url = files_named("uu5-2026bt.pdf", "uu5-2026pjl.pdf", "uu5-2026lamp.pdf")
    # as for uu_40_2014: the record and the manifest know the Penjelasan only
    path = ocrd_law(tmp_path, pdf_url=pjl_url, recorded_sha=sha(pjl))
    client = site(monkeypatch, {"/files/uu5-2026lamp.pdf": lamp, "/files/uu5-2026pjl.pdf": pjl,
                                "/files/uu5-2026bt.pdf": bt})
    [line] = go_id.typed_pdfs(client, "uu", tmp_path)
    assert line.startswith(f"ok   uu_5_2026: replaced; {bt_url} + {pjl_url} + {lamp_url}: ")
    rec = load_record(path)
    assert rec["typed_pdf"]["files"] == [bt_url, pjl_url, lamp_url]
    version = rec["versions"][0]
    assert version["pdf_sha256"] == sha(bt) and version["extra_pdf_sha256"] == [sha(pjl), sha(lamp)]
    text = (path.parent / TEXT).read_text()
    assert "ATTACHMENT Penjelasan" in text and "ATTACHMENT Lampiran" in text
    manifest = (tmp_path / "sources/manifests/peraturan.go.id.jsonl").read_text().splitlines()
    assert sorted(json.loads(x)["source_url"] for x in manifest) == sorted([bt_url, pjl_url, lamp_url])


def test_names_that_give_no_reading_order_leave_the_text_alone(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path, pdf_url=None)
    client = site(monkeypatch, {"/files/uu5-2026bt.pdf": pdf_of(LAW),
                                "/files/UU+5+2026+Indonesia.pdf": pdf_of(LAW)})
    [line] = go_id.typed_pdfs(client, "uu", tmp_path)
    assert line.startswith("ok   uu_5_2026: unclear;")
    assert (path.parent / TEXT).read_text() == OCR_TEXT
    assert not (tmp_path / "sources/manifests/peraturan.go.id.jsonl").exists()   # nothing downloaded
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == []                   # the same names: final


def test_a_scan_among_a_laws_files_leaves_the_text_alone(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path, pdf_url=None)
    client = site(monkeypatch, {"/files/uu5-2026bt.pdf": pdf_of(LAW), "/files/uu5-2026pjl.pdf": pdf_of([])})
    [pjl_url] = files_named("uu5-2026pjl.pdf")
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == [f"ok   uu_5_2026: scan; {pjl_url}: no text layer"]
    assert (path.parent / TEXT).read_text() == OCR_TEXT
    assert list(go_id.typed_pdfs(client, "uu", tmp_path)) == []


# ---- the command ------------------------------------------------------------------------------

def test_years_takes_only_the_laws_of_those_years(tmp_path, monkeypatch):
    path = ocrd_law(tmp_path)
    site(monkeypatch, {PDF_PATH: pdf_of(LAW)})
    monkeypatch.setattr(proxies, "route", lambda: ["http://proxy:1"])
    monkeypatch.setattr(proxies, "time", SimpleNamespace(monotonic=lambda: 0.0, sleep=lambda s: None))
    typed = ["--data-dir", str(tmp_path), "typed-pdfs", "uu", "--years"]
    assert cli.main([*typed, "2010-2019"]) == 0
    assert "typed_pdf" not in load_record(path)
    assert cli.main([*typed, "2026"]) == 0
    assert load_record(path)["typed_pdf"]["outcome"] == "replaced"


@pytest.mark.parametrize("years", ["2019-2010", "2010s", ""])
def test_years_that_name_no_year_are_refused(years):
    with pytest.raises(SystemExit):
        cli.main(["typed-pdfs", "uu", "--years", years])
