"""peraturan.go.id's typed PDFs for laws whose BPK text was read with OCR, through free proxies
(decision 0030). The site and the proxies are fakes: nothing goes to the network."""
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from recfactory import make_record, make_version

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
TEXT = "uu_5_2026_2026-06-17.txt"
OCR_TEXT = "BODY\n  ART 1 -\n    " + "satu " * 8 + "\n  ART 2 -\n    " + "dua " * 8 + "\n"
LAW = ["Menimbang : a. bahwa x;", "Pasal 1", "satu " * 8, "Pasal 2", "dua " * 8,
       "Disahkan di Jakarta", "pada tanggal 17 Juni 2026"]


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


def site(monkeypatch, pages: dict[str, bytes]) -> Rotating:
    """peraturan.go.id serving ``pages`` (path -> body) and 404 for the rest, through one proxy."""
    through(monkeypatch, lambda proxy, request: httpx.Response(200, content=pages[request.url.path])
            if request.url.path in pages else httpx.Response(404))
    return Rotating(["http://proxy:1"], delay=0)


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
    page = f'<table><tr><td>Tentang</td><td>X</td></tr></table><a href="{PDF_PATH}">unduh</a>'.encode()
    client = site(monkeypatch, {"/id/uu-no-5-tahun-2026": page, PDF_PATH: pdf_of(LAW)})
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


@pytest.mark.parametrize("ocr, look, wanted", [
    (True, None, True),                                                        # never looked
    (False, None, False),                                                      # BPK's typed text
    (True, {"outcome": "kept", "parser_version": PARSER_REDO_BELOW}, False),   # looked, parser still good
    (True, {"outcome": "kept", "parser_version": PARSER_REDO_BELOW - 1}, True),  # parser moved on
    (True, {"outcome": "scan", "parser_version": PARSER_REDO_BELOW - 1}, False),  # a scan stays a scan
])
def test_which_laws_are_looked_at(ocr, look, wanted):
    rec = make_record("uu_5_2026", versions=[make_version("uu_5_2026", ocr=ocr or None)],
                      **({"typed_pdf": {**look, "note": "n"}} if look else {}))
    assert go_id.wants_typed_pdf(rec) is wanted
