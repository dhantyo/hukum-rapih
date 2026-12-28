import importlib.util
import json
from pathlib import Path

import httpx
import pytest

SCRIPT = Path(__file__).parents[1] / "scripts" / "index_rag.py"
SPEC = importlib.util.spec_from_file_location("index_rag", SCRIPT)
assert SPEC is not None and SPEC.loader is not None
index_rag = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(index_rag)

A, B, C = ("a" * 64, "b" * 64, "c" * 64)


def _passage(passage_id: str, text: str = "Pasal 1. Ketentuan.", status: str = "berlaku") -> dict:
    return {
        "id": passage_id,
        "text": text,
        "law": "/uu/11/2008/",
        "href": "/uu/11/2008/#pasal-1",
        "title": "Undang-Undang Nomor 11 Tahun 2008 (UU ITE)",
        "label": "Pasal 1",
        "citation": "UU 11/2008",
        "incomplete": False,
        "status": status,
    }


class Vectorize:
    """The two Cloudflare services at their HTTP boundary: what the index holds and what it cost."""

    def __init__(self):
        self.vectors = {}
        self.embedded = []
        self.mutations = 0
        self.info_requests = 0
        self.fail_deletes = False
        self.answers_before = []

    def handle(self, request):
        if self.answers_before:
            return self.answers_before.pop()
        path = request.url.path
        if "/ai/run/" in path:
            texts = json.loads(request.content)["text"]
            self.embedded += texts
            return self._ok({"data": [[0.1] * index_rag.EMBEDDING_DIMENSIONS for _ in texts]})
        if path.endswith("/info"):
            self.info_requests += 1
            late = self.info_requests == 1
            return self._ok({"processedUpToMutation": None if late else str(self.mutations)})
        self.mutations += 1
        if path.endswith("/upsert"):
            assert request.headers["Content-Type"] == "application/x-ndjson"
            for line in request.content.splitlines():
                vector = json.loads(line)
                self.vectors[vector["id"]] = vector["metadata"]
        elif self.fail_deletes:
            return httpx.Response(400)
        else:
            for passage_id in json.loads(request.content)["ids"]:
                self.vectors.pop(passage_id, None)
        return self._ok({"mutationId": str(self.mutations)})

    @staticmethod
    def _ok(api_result):
        return httpx.Response(200, json={"success": True, "result": api_result})


@pytest.fixture
def vectorize(monkeypatch):
    service = Vectorize()
    client = httpx.Client
    monkeypatch.setattr(index_rag, "MUTATION_POLL_SECONDS", 0)
    monkeypatch.setattr(
        index_rag.httpx,
        "Client",
        lambda **kwargs: client(**kwargs, transport=httpx.MockTransport(service.handle)),
    )
    return service


@pytest.fixture
def index(vectorize, tmp_path):
    """Index a release the way the workflow does: the state is saved before and after the update."""
    saved = tmp_path / "saved.txt"
    chunks = tmp_path / "chunks.jsonl"

    def run(*passages):
        chunks.write_text("".join(f"{json.dumps(p)}\n" for p in passages), encoding="utf-8")
        index_rag.write_pending(chunks, saved if saved.exists() else None, saved)
        vectorize.embedded.clear()
        index_rag.update_index(
            {
                "chunks": chunks,
                "state": saved,
                "output": saved,
                "index_name": index_rag.INDEX_NAME,
                "account_id": "e" * 32,
                "token": "test-token",
            }
        )

    return run


def _stored(*passages):
    return {p["id"]: {k: v for k, v in p.items() if k != "id"} for p in passages}


def test_first_run_embeds_every_passage_under_its_law_and_pasal(index, vectorize):
    index(_passage(A), _passage(B))

    heading = "UU 11/2008, Undang-Undang Nomor 11 Tahun 2008 (UU ITE), Pasal 1"
    assert vectorize.embedded == [f"{heading}\nPasal 1. Ketentuan."] * 2
    assert vectorize.vectors == _stored(_passage(A), _passage(B))


def test_next_release_embeds_only_new_passages_and_deletes_removed_ones(index, vectorize):
    index(_passage(A), _passage(B))
    index(_passage(A), _passage(C, "Pasal 2. Baru."))

    assert [text.splitlines()[-1] for text in vectorize.embedded] == ["Pasal 2. Baru."]
    assert vectorize.vectors == _stored(_passage(A), _passage(C, "Pasal 2. Baru."))


def test_release_without_changed_passages_sends_nothing(index, vectorize):
    index(_passage(A))
    before = vectorize.mutations
    index(_passage(A))

    assert (vectorize.embedded, vectorize.mutations) == ([], before)


def test_law_that_is_revoked_is_stored_again_though_its_text_is_the_same(index, vectorize):
    index(_passage(A), _passage(B))
    index(_passage(A, status="tidak_berlaku"), _passage(B))

    assert len(vectorize.embedded) == 1
    assert vectorize.vectors[A]["status"] == "tidak_berlaku"


def test_run_after_an_interrupted_one_leaves_no_passage_of_either_release_behind(index, vectorize):
    index(_passage(A), _passage(B))
    vectorize.fail_deletes = True
    with pytest.raises(httpx.HTTPStatusError):
        index(_passage(A), _passage(C))
    assert C in vectorize.vectors
    vectorize.fail_deletes = False

    index(_passage(A))

    assert vectorize.vectors == _stored(_passage(A))


def test_rate_limited_request_is_sent_again(index, vectorize):
    vectorize.answers_before = [httpx.Response(429, headers={"Retry-After": "0"})]

    index(_passage(A))

    assert vectorize.vectors == _stored(_passage(A))
