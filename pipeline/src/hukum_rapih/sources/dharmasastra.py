"""archive.org copies of BPK's PDFs, listed by github.com/frenicohansen/idn-dharmasastra-archive
(CC0): one mapping file per PDF, ``data/mapping/<jenis>/<tahun>/<id>.yaml``, with BPK's URL of
the file, the archive.org URL of the copy and the sha256 of the copy. The importer reads a copy
from there before it asks BPK, and only keeps bytes whose sha256 is the mapping's (decision
0029); the text store reads every copy of the types it keeps (``textstore.py``, decision 0033).
"""

from __future__ import annotations

import functools
import hashlib
import io
import re
import sys
import tarfile
from typing import NamedTuple
from urllib.parse import unquote

import httpx
import yaml

from .. import USER_AGENT
from ..yamlio import load_yaml

REPO = "frenicohansen/idn-dharmasastra-archive"
TARBALL = f"https://codeload.github.com/{REPO}/tar.gz/refs/heads/main"


class Copy(NamedTuple):
    archive_url: str
    sha256: str      # of the copy: BPK's file, or the repaired file when ``repaired``


class Mapping(NamedTuple):
    """One mapping file: an archive.org copy of one BPK file."""

    id: str          # uu_4_2009, uu_4_2009_2 for a regulation's second file
    jenis: str
    tahun: str       # the folder the mapping sits in
    archive_url: str
    sha256: str
    bpk_url: str
    bpk_sha256: str | None    # BPK's own file, when the copy is a repaired one
    bytes: int
    bpk_filename: str = ""


def read_all(tarball: bytes) -> list[Mapping]:
    """Every complete mapping in a tarball of the repository, in path order. Mappings missing a
    field (an upload still running) are left out."""
    out = []
    with tarfile.open(fileobj=io.BytesIO(tarball), mode="r:gz") as tar:
        for member in tar:
            parts = member.name.split("/")       # <repo>-main/data/mapping/<jenis>/<tahun>/<id>.yaml
            if not (member.isfile() and parts[1:3] == ["data", "mapping"] and len(parts) == 6
                    and parts[-1].endswith(".yaml")):
                continue
            m = load_yaml(tar.extractfile(member).read().decode())
            if not (isinstance(m, dict) and m.get("id") and m.get("bpk_url") and m.get("archive_url")
                    and m.get("sha256")):
                continue
            bpk_sha = m.get("bpk_sha256")
            out.append(Mapping(str(m["id"]), parts[3], parts[4], m["archive_url"], m["sha256"],
                               m["bpk_url"], bpk_sha if bpk_sha and bpk_sha != m["sha256"] else None,
                               int(m.get("bytes") or 0), str(m.get("bpk_filename") or "")))
    return sorted(out, key=lambda m: (m.jenis, m.tahun, m.id))


def read_mappings(tarball: bytes) -> dict[str, Copy]:
    """BPK URL, percent-decoded -> its archive.org copy."""
    return {unquote(m.bpk_url): Copy(m.archive_url, m.sha256) for m in read_all(tarball)}


def tarball() -> bytes:
    """The repository's main branch as a tarball; raises ``httpx.HTTPError`` when GitHub cannot
    be read."""
    r = httpx.get(TARBALL, headers={"User-Agent": USER_AGENT}, follow_redirects=True, timeout=60)
    r.raise_for_status()
    return r.content


@functools.cache
def copies() -> dict[str, Copy]:
    """The mappings, read once per run; empty when GitHub cannot be read, so the importer
    goes to BPK as before."""
    try:
        return read_mappings(tarball())
    except (httpx.HTTPError, tarfile.TarError, yaml.YAMLError, UnicodeDecodeError) as e:
        print(f"{REPO} not read ({type(e).__name__}: {str(e)[:120]}); BPK only", file=sys.stderr)
        return {}


def fetch(f: dict) -> tuple[bytes, str] | None:
    """The archive.org copy of the BPK file ``f`` (a ``BpkFile`` of the record) and a note
    naming it, or None: no mapping for its URL, a mapping for other bytes than the ones
    recorded, archive.org not answering, or a copy whose sha256 is not the mapping's."""
    copy = copies().get(unquote(f["url"]))
    if copy is None or f.get("sha256") not in (None, copy.sha256):
        return None
    try:
        r = httpx.get(copy.archive_url, headers={"User-Agent": USER_AGENT}, follow_redirects=True,
                      timeout=httpx.Timeout(30, read=300))
        r.raise_for_status()
    except httpx.HTTPError:
        return None
    if hashlib.sha256(r.content).hexdigest() != copy.sha256:
        return None
    return r.content, f"bytes from {copy.archive_url} ({REPO}), sha256 checked"


def copied_from(f: dict) -> str | None:
    """The archive.org URL in the note ``fetch`` left on a record's file (``fetched_from``)."""
    note = re.fullmatch(rf"bytes from (\S+) \({re.escape(REPO)}\), sha256 checked", f.get("fetched_from") or "")
    return note[1] if note else None
