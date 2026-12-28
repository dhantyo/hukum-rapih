"""Bring Cloudflare Vectorize in line with the exported RAG passages, touching only what changed.

The state file has a line per vector the index may hold: its id and the fingerprint of what was
stored. ``pending`` writes the state to save before a run, with UNSURE for each vector the run will
write or delete; ``update`` does the work from that file and writes the state after it. A run that
stops halfway leaves the pending state behind, so the next one redoes those vectors.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import time
from collections.abc import Iterator, Sequence
from itertools import batched
from pathlib import Path
from typing import Any, TypedDict

import httpx

ACCOUNT_ID = re.compile(r"[a-f0-9]{32}")
PASSAGE_ID = re.compile(r"[a-f0-9]{64}")
UNSURE = "-"
STATE_LINE = re.compile(r"([a-f0-9]{64}) ([a-f0-9]{16}|-)")
TEXT_FIELDS = ("text", "law", "href", "title", "label", "citation")
INDEX_NAME = "hukum-rapih-law-rag"
EMBEDDING_MODEL = "@cf/baai/bge-m3"
EMBEDDING_DIMENSIONS = 1024
EMBED_BATCH = 100
UPSERT_BATCH = 1000
DELETE_BATCH = 100  # the most Vectorize takes; more is a 400 (code 40007, 2026-12-28)
RETRIES = 6
RETRY_STATUSES = {429, 500, 502, 503, 504}
MUTATION_POLL_SECONDS = 5
MUTATION_TIMEOUT_SECONDS = 900
API_ROOT = "https://api.cloudflare.com/client/v4"


class IndexRun(TypedDict):
    chunks: Path
    state: Path
    output: Path
    index_name: str
    account_id: str
    token: str


def _is_passage(passage: Any) -> bool:
    return (
        isinstance(passage, dict)
        and isinstance(passage.get("id"), str)
        and PASSAGE_ID.fullmatch(passage["id"]) is not None
        and all(isinstance(passage.get(field), str) for field in TEXT_FIELDS)
        and isinstance(passage.get("incomplete"), bool)
        and isinstance(passage.get("effective_date", ""), str)
        and isinstance(passage.get("status", ""), str)
    )


def _passages(path: Path) -> Iterator[dict[str, Any]]:
    with path.open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, start=1):
            passage = json.loads(line)
            if not _is_passage(passage):
                raise ValueError(f"Invalid RAG passage at {path}:{line_number}")
            yield passage


def _api_result(response: httpx.Response, url: str) -> dict[str, Any]:
    response_json = response.json()
    if not isinstance(response_json, dict) or response_json.get("success") is not True:
        raise RuntimeError(f"Cloudflare API request failed: {url}")
    api_result = response_json.get("result")
    if not isinstance(api_result, dict):
        raise TypeError(f"Cloudflare API returned an invalid response: {url}")
    return api_result


def _retry_delay(response: httpx.Response | None, attempt: int) -> float:
    """The site's own Retry-After in seconds, else a delay that doubles with each attempt."""
    retry_after = response.headers.get("Retry-After", "") if response is not None else ""
    return float(retry_after) if retry_after.isdigit() else 2.0**attempt


def _request(client: httpx.Client, method: str, url: str, **body: Any) -> dict[str, Any]:
    """Call the API, waiting out rate limits and passing failures: every call here can be repeated."""
    for attempt in range(RETRIES):
        response = None
        try:
            response = client.request(method, url, **body)
        except httpx.TransportError:
            if attempt == RETRIES - 1:
                raise
        else:
            if response.status_code not in RETRY_STATUSES or attempt == RETRIES - 1:
                response.raise_for_status()
                return _api_result(response, url)
        time.sleep(_retry_delay(response, attempt))
    raise AssertionError("unreachable: the last attempt returns or raises")


def _mutation_id(mutation_response: dict[str, Any]) -> str:
    mutation_id = mutation_response.get("mutationId")
    if not isinstance(mutation_id, str) or not mutation_id:
        raise RuntimeError("Vectorize did not return a mutation id")
    return mutation_id


def _wait_for_mutation(
    client: httpx.Client, index_url: str, mutation_id: str
) -> None:
    info_url = f"{index_url}/info"
    deadline = time.monotonic() + MUTATION_TIMEOUT_SECONDS

    while True:
        index_info = _request(client, "GET", info_url)
        if index_info.get("processedUpToMutation") == mutation_id:
            return
        if time.monotonic() >= deadline:
            raise TimeoutError(
                f"Vectorize did not process mutation {mutation_id} "
                f"within {MUTATION_TIMEOUT_SECONDS} seconds"
            )
        time.sleep(MUTATION_POLL_SECONDS)


def _embedded_text(passage: dict[str, Any]) -> str:
    """The passage under its law and pasal: a piece of a long pasal names neither, nor its subject."""
    return f"{passage['citation']}, {passage['title']}, {passage['label']}\n{passage['text']}"


def _embed(client: httpx.Client, account_id: str, passages: Sequence[dict[str, Any]]) -> list[list[float]]:
    embedding_response = _request(
        client,
        "POST",
        f"{API_ROOT}/accounts/{account_id}/ai/run/{EMBEDDING_MODEL}",
        json={"text": [_embedded_text(passage) for passage in passages]},
    )
    vectors = embedding_response.get("data")
    if (
        not isinstance(vectors, list)
        or len(vectors) != len(passages)
        or not all(_is_embedding(vector) for vector in vectors)
    ):
        raise RuntimeError("Workers AI returned invalid BGE-M3 embeddings")
    return vectors


def _is_embedding(vector: Any) -> bool:
    return (
        isinstance(vector, list)
        and len(vector) == EMBEDDING_DIMENSIONS
        and all(
            type(coordinate) in (int, float) and math.isfinite(coordinate)
            for coordinate in vector
        )
    )


def _metadata(passage: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in passage.items() if key != "id"}


def _fingerprint(passage: dict[str, Any]) -> str:
    """Changes with anything stored for the passage: its vector or its metadata, such as the law's status."""
    stored = [EMBEDDING_MODEL, _embedded_text(passage), _metadata(passage)]
    encoded = json.dumps(stored, ensure_ascii=False, sort_keys=True).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()[:16]


def _current_state(chunks: Path) -> dict[str, str]:
    state: dict[str, str] = {}
    for passage in _passages(chunks):
        if passage["id"] in state:
            raise ValueError("RAG passage ids must be unique")
        state[passage["id"]] = _fingerprint(passage)
    if not state:
        raise ValueError(f"No RAG passages found in {chunks}")
    return state


def _read_state(path: Path) -> dict[str, str]:
    state = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        entry = STATE_LINE.fullmatch(line)
        if entry is None:
            raise ValueError(f"Invalid index state in {path}: {line[:100]}")
        state[entry[1]] = entry[2]
    return state


def _write_state(path: Path, state: dict[str, str]) -> None:
    lines = (f"{passage_id} {state[passage_id]}\n" for passage_id in sorted(state))
    path.write_text("".join(lines), encoding="utf-8")


def write_pending(chunks: Path, previous: Path | None, output: Path) -> None:
    before = _read_state(previous) if previous is not None else {}
    current = _current_state(chunks)
    pending = {
        passage_id: current[passage_id]
        if passage_id in current and before.get(passage_id) == current[passage_id]
        else UNSURE
        for passage_id in before.keys() | current.keys()
    }
    _write_state(output, pending)
    unsure = sum(fingerprint == UNSURE for fingerprint in pending.values())
    print(f"{unsure} of {len(pending)} vectors to write or delete")


def _upsert_batch(
    client: httpx.Client,
    index_url: str,
    account_id: str,
    batch: Sequence[dict[str, Any]],
) -> str:
    vectors = [
        vector
        for passages in batched(batch, EMBED_BATCH, strict=False)
        for vector in _embed(client, account_id, passages)
    ]
    lines = [
        json.dumps(
            {"id": passage["id"], "values": vector, "metadata": _metadata(passage)},
            ensure_ascii=False,
        )
        for passage, vector in zip(batch, vectors, strict=True)
    ]
    # WARNING: Vectorize reads one JSON object per line here, not a JSON document.
    mutation_response = _request(
        client,
        "POST",
        f"{index_url}/upsert",
        content="\n".join(lines).encode("utf-8"),
        headers={"Content-Type": "application/x-ndjson"},
    )
    return _mutation_id(mutation_response)


def _delete_removed(
    client: httpx.Client, index_url: str, removed_ids: list[str]
) -> str | None:
    mutation_id = None
    for offset in range(0, len(removed_ids), DELETE_BATCH):
        delete_response = _request(
            client,
            "POST",
            f"{index_url}/delete_by_ids",
            json={"ids": removed_ids[offset : offset + DELETE_BATCH]},
        )
        mutation_id = _mutation_id(delete_response)
    print(f"Removed {len(removed_ids)} passages")
    return mutation_id


def _upsert_changed(
    run: IndexRun, client: httpx.Client, index_url: str, changed_ids: set[str]
) -> str | None:
    changed = (p for p in _passages(run["chunks"]) if p["id"] in changed_ids)
    mutation_id = None
    written = 0
    for batch in batched(changed, UPSERT_BATCH, strict=False):
        mutation_id = _upsert_batch(client, index_url, run["account_id"], batch)
        written += len(batch)
        print(f"Indexed {written} of {len(changed_ids)} changed passages")
    return mutation_id


def update_index(run: IndexRun) -> None:
    if not ACCOUNT_ID.fullmatch(run["account_id"]):
        raise ValueError("CLOUDFLARE_ACCOUNT_ID must be a 32-character hex id")
    pending = _read_state(run["state"])
    current = _current_state(run["chunks"])
    changed_ids = {
        passage_id
        for passage_id, fingerprint in current.items()
        if pending.get(passage_id) != fingerprint
    }
    removed_ids = sorted(pending.keys() - current.keys())
    index_url = f"{API_ROOT}/accounts/{run['account_id']}/vectorize/v2/indexes/{run['index_name']}"
    headers = {"Authorization": f"Bearer {run['token']}"}
    with httpx.Client(headers=headers, timeout=120) as client:
        upserted = _upsert_changed(run, client, index_url, changed_ids)
        last_mutation_id = _delete_removed(client, index_url, removed_ids) or upserted
        if last_mutation_id is not None:
            _wait_for_mutation(client, index_url, last_mutation_id)
    _write_state(run["output"], current)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    pending = commands.add_parser("pending", help="write the state to save before the update")
    pending.add_argument("--previous", type=Path, help="the last saved state; none for a new index")
    update = commands.add_parser("update", help="write and delete what the pending state marks")
    update.add_argument("--state", type=Path, required=True, help="the pending state")
    update.add_argument("--index", default=INDEX_NAME, help="the Vectorize index")
    for command in (pending, update):
        command.add_argument("--chunks", type=Path, required=True)
        command.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    if args.command == "pending":
        write_pending(args.chunks, args.previous, args.output)
        return

    token = os.environ.get("CLOUDFLARE_API_TOKEN")
    account_id = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    if not token or not account_id:
        raise ValueError("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are required")
    update_index(
        {
            "chunks": args.chunks,
            "state": args.state,
            "output": args.output,
            "index_name": args.index,
            "account_id": account_id,
            "token": token,
        }
    )


if __name__ == "__main__":
    main()
