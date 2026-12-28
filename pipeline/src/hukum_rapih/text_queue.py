"""The text-page queue of the agent routine (decisions 0022, 0034): pages of the text store
(decision 0033) that look poorly read, compared by a model with their picture.

    queue branch   queue/text-pages/<id>.yaml               the pages: number, picture, rows as stored
                   queue/text-pages/<id>/<page>.jpg          each page's picture
    main           data/queue-answers/text-pages/<id>.yaml   the routine's ``Answer``

``collect`` writes the queue on Actions (text-queue.yml); ``apply`` stores each answer in the
text store once the answer PR is merged (apply-answers.yml). The formats are described in
docs/decisions/0034-a-model-reads-the-pages-ocr-could-not.md.
"""

from __future__ import annotations

import datetime
import functools
import hashlib
import shutil
import tempfile
from collections.abc import Callable, Iterator
from pathlib import Path

import httpx
import yaml
from pydantic import BaseModel, Field, ValidationError, model_validator

from . import USER_AGENT
from .pdf.extract import Page
from .textstore import (
    JUDGE_VERSION,
    PAGE_END,
    READABLE,
    Checked,
    StoredText,
    all_files,
    download,
    original,
    store_judged,
    stored_pages,
    stored_texts,
)
from .yamlio import load_yaml

ANSWERS = Path("queue-answers") / "text-pages"   # under data/
QUEUE = Path("queue") / "text-pages"             # under a checkout of the queue branch
QUEUE_PAGES = 100     # pages waiting at a time, worst files first: what one routine run can compare
DPI = 150             # small print stays legible
JPEG_QUALITY = 70


class PageAnswer(BaseModel):
    same: bool = False                  # the stored rows are what the page prints
    unreadable: bool = False            # the picture cannot be read either
    rows: list[str] | None = None       # else every printed line, top to bottom, as printed
    edge_rows: list[int] = Field(default_factory=list)   # rows (from 0) that are running header,
                                                         # footer or page number

    @model_validator(mode="after")
    def _one_reading(self) -> PageAnswer:
        if self.same + self.unreadable + (self.rows is not None) != 1:
            raise ValueError("give one of same: true, unreadable: true or the page's rows")
        rows = self.rows or []
        if any("\n" in r or PAGE_END in r for r in rows):
            raise ValueError("a row holds a line break or form feed")
        if outside := [i for i in self.edge_rows if not 0 <= i < len(rows)]:
            raise ValueError(f"edge_rows {outside} are not rows of the page")
        return self

    @property
    def kind(self) -> str:
        """Its list in ``Checked``."""
        return "same" if self.same else "unreadable" if self.unreadable else "read"


class Answer(BaseModel):
    sha256: str                         # the queue file's: which bytes the pictures came from
    by: str = Field(min_length=1)       # who compared the pages
    pages: dict[int, PageAnswer] = Field(min_length=1)
    reason: str = ""


# ---- answers -------------------------------------------------------------------------------

def text_root(data_dir: Path) -> Path:
    return data_dir / "sources" / "text"


def meta_of(data_dir: Path, id_: str) -> Path | None:
    """The ``.yaml`` of stored text ``id_``, or None."""
    return next(text_root(data_dir).glob(f"*/*/{id_}.yaml"), None)


def stored_text(data_dir: Path, id_: str) -> StoredText | None:
    meta = meta_of(data_dir, id_)
    return StoredText.model_validate(load_yaml(meta.read_text())) if meta else None


def answer_problems(stored: StoredText | None, raw: object) -> list[str]:
    """Why ``raw`` (the YAML of an answer file) cannot be applied to ``stored`` (None: no such
    text in the store); empty when it can."""
    if stored is None or stored.verdict == "failed":
        return ["no text of this id in data/sources/text"]
    try:
        answer = Answer.model_validate(raw)
    except ValidationError as e:
        return [f"{'.'.join(map(str, err['loc'])) or 'answer'}: {err['msg']}" for err in e.errors()]
    problems = []
    if answer.sha256 != stored.sha256:
        problems.append("sha256 is not the stored text's: the file was read again from other bytes")
    problems += [f"page {n} is not a page of the text (1-{stored.pages})"
                 for n in answer.pages if not 1 <= n <= stored.pages]
    return problems


def checked_with(was: Checked | None, answer: Answer) -> Checked:
    """``was`` with ``answer``'s pages added, each in the list of its newest answer; a page the
    model had read before stays read when it is now found right."""
    lists = {k: set(getattr(was, k)) if was else set() for k in ("same", "read", "unreadable")}
    edges = dict(was.edge_rows) if was else {}
    for n, page in answer.pages.items():
        if page.same and n in lists["read"]:
            continue
        for ns in lists.values():
            ns.discard(n)
        lists[page.kind].add(n)
        if page.kind == "read":
            edges[n] = page.edge_rows
        else:
            edges.pop(n, None)
    return Checked(by=answer.by, on=datetime.date.today().isoformat(),
                   **{k: sorted(ns) for k, ns in lists.items()},
                   edge_rows={n: r for n, r in sorted(edges.items()) if r})


def answered_pages(pages: list[Page], answer: Answer) -> list[Page]:
    return [Page(tuple(answer.pages[n].rows), frozenset(answer.pages[n].edge_rows))
            if n in answer.pages and answer.pages[n].rows is not None else p
            for n, p in enumerate(pages, 1)]


def apply(data_dir: Path) -> Iterator[str]:
    """Store each answer that passes ``answer_problems`` in the text store, judged anew, then
    delete the answer file. Running it again changes nothing."""
    for path in sorted((data_dir / ANSWERS).glob("*.yaml")):
        raw = load_yaml(path.read_text())
        if problems := answer_problems(stored_text(data_dir, path.stem), raw):
            yield f"FAIL {path.stem}: {'; '.join(problems)}"
            continue
        answer = Answer.model_validate(raw)
        meta = meta_of(data_dir, path.stem)
        stored, pages = stored_pages(meta)
        new = store_judged(meta, stored.model_copy(update={"checked": checked_with(stored.checked, answer)}),
                            answered_pages(pages, answer))
        path.unlink()
        kinds = [p.kind for p in answer.pages.values()]
        yield (f"text {path.stem}: {kinds.count('same')} page(s) read right, {kinds.count('read')} read"
               f" again, {kinds.count('unreadable')} unreadable; now {new.verdict}")


# ---- transcripts ---------------------------------------------------------------------------

EDGE = "~"                          # opens a line that is only a running header, footer or page number
NOTHING_PRINTED = "⟦kosong⟧"        # the whole transcript of a page with no printed text
ILLEGIBLE = "⟦tidak terbaca⟧"       # ... and of a page that cannot be read at all


def page_of_transcript(text: str) -> PageAnswer:
    """The answer in a page's transcript: a text file with one printed line a line (decision 0085)."""
    lines = [line.rstrip() for line in text.splitlines() if line.strip()]
    if not lines:
        raise ValueError("an empty transcript")
    if lines == [ILLEGIBLE]:
        return PageAnswer(unreadable=True)
    if lines == [NOTHING_PRINTED]:
        return PageAnswer(rows=[])
    return PageAnswer(rows=[line.removeprefix(EDGE).strip() if line.startswith(EDGE) else line for line in lines],
                      edge_rows=[i for i, line in enumerate(lines) if line.startswith(EDGE)])


def answers_from_transcripts(data_dir: Path, queue_dir: Path, by: str) -> Iterator[str]:
    """Write an ``Answer`` for each queued text with transcripts, ``<id>/<page>.txt`` beside the
    page's picture; ``apply`` then stores them. A page with no transcript stays queued."""
    (data_dir / ANSWERS).mkdir(parents=True, exist_ok=True)
    for entry in sorted(queue_dir.glob("*.yaml")):
        queued = load_yaml(entry.read_text())
        pages = {}
        for n in (p["page"] for p in queued["pages"]):
            transcript = queue_dir / entry.stem / f"{n}.txt"
            if not transcript.exists():
                continue
            try:
                pages[n] = page_of_transcript(transcript.read_text())
            except ValueError as e:
                yield f"FAIL {entry.stem} page {n}: {e}"
        if pages:
            answer = Answer(sha256=queued["sha256"], by=by, pages=pages)
            (data_dir / ANSWERS / entry.name).write_text(
                yaml.safe_dump(answer.model_dump(exclude_defaults=True), allow_unicode=True, sort_keys=False))
            yield f"answer {entry.stem}: {len(pages)} of {len(queued['pages'])} page(s)"


# ---- the queue -----------------------------------------------------------------------------

def _not_compared(s: StoredText, pages: list[int]) -> list[int]:
    done = {*s.checked.pages(), *s.checked.unreadable} if s.checked else set()
    return sorted(set(pages) - done)


def pages_to_check(s: StoredText) -> list[int]:
    """The pages of a poor or bad text that look poorly read and no model compared yet. A text
    judged by an older ``JUDGE_VERSION`` waits for the text store to judge it again."""
    if s.verdict not in ("poor", "bad") or s.quality is None or s.judge_version < JUDGE_VERSION:
        return []
    return _not_compared(s, s.quality.low_pages + s.quality.blank_pages)


def doubtful_pages(s: StoredText) -> list[int]:
    """``pages_to_check`` and, whatever the verdict, the OCR'd pages under ``OCR_KNOWN`` that no
    model compared yet (Perda, decision 0085)."""
    if s.quality is None or s.judge_version < JUDGE_VERSION:
        return []
    return _not_compared(s, pages_to_check(s) + s.quality.doubtful_pages)


def waiting(data_dir: Path, limit: int | None = None,
            pick: Callable[[StoredText], list[int]] = pages_to_check) -> dict[str, tuple[StoredText, list[int]]]:
    """Id -> stored text and its pages to compare (``pick``), worst files first, up to ``limit``
    pages (default ``QUEUE_PAGES``; the worst file whole, however long). Texts with an answer
    waiting on main are left out."""
    answered = {p.stem for p in (data_dir / ANSWERS).glob("*.yaml")}
    found = [(s, pages) for s in stored_texts(text_root(data_dir))
             if s.id not in answered and (pages := pick(s))]
    limit = QUEUE_PAGES if limit is None else limit
    out, total = {}, 0
    for s, pages in sorted(found, key=lambda f: (f[0].quality.known, f[0].id)):
        if out and total + len(pages) > limit:
            break
        out[s.id] = (s, pages)
        total += len(pages)
    return out


@functools.cache
def _mappings(data_dir: Path) -> dict:
    return {m.id: m for m in all_files(text_root(data_dir), READABLE)}


def fetch(s: StoredText, to: Path, data_dir: Path) -> None:
    """The bytes ``s`` was read from into ``to``: BPK's own file from the Hugging Face mirror
    when that is what was read, else the archive's copy. ``ValueError`` when they cannot be had."""
    m = _mappings(data_dir).get(s.id)
    if m is None:
        raise ValueError("no longer in the archive's mappings or our records")
    if s.original == "mirror" or not m.archive_url:
        if not original(m, to, data_dir):
            raise ValueError("not in the mirror now")
    else:
        with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True,
                          timeout=httpx.Timeout(30, read=300)) as client:
            download(client, m, to)
    if hashlib.sha256(to.read_bytes()).hexdigest() != s.sha256:
        raise ValueError("the file is not the one the stored text was read from")


def write_pictures(pdf: Path, pages: list[int], folder: Path) -> None:
    import pymupdf

    folder.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(pdf) as doc:
        for n in pages:
            pix = doc[n - 1].get_pixmap(dpi=DPI, colorspace=pymupdf.csGRAY)
            (folder / f"{n}.jpg").write_bytes(pix.tobytes("jpeg", jpg_quality=JPEG_QUALITY))


def queue_entry(s: StoredText, pages: list[int], data_dir: Path) -> dict:
    meta = meta_of(data_dir, s.id)
    rows = [p.rows for p in stored_pages(meta)[1]]
    return {"id": s.id, "jenis": s.jenis, "tahun": s.tahun, "sha256": s.sha256,
            "pdf": s.archive_url or s.bpk_url, "verdict": s.verdict, "known": s.quality.known,
            "pages": [{"page": n, "picture": f"{s.id}/{n}.jpg", "rows": list(rows[n - 1])} for n in pages]}


def _same_entry(path: Path, s: StoredText, pages: list[int]) -> bool:
    queued = load_yaml(path.read_text())
    return queued["sha256"] == s.sha256 and [p["page"] for p in queued["pages"]] == pages


def _remove(queue_dir: Path, id_: str) -> None:
    (queue_dir / f"{id_}.yaml").unlink(missing_ok=True)
    shutil.rmtree(queue_dir / id_, ignore_errors=True)


def collect(data_dir: Path, queue_dir: Path, limit: int | None = None,
            pick: Callable[[StoredText], list[int]] = pages_to_check) -> Iterator[str]:
    """Bring ``queue_dir`` in line with the text store: an entry with pictures for each text
    ``waiting``, written unless one for the same bytes and pages is there; other entries go."""
    wanted = waiting(data_dir, limit, pick)
    queue_dir.mkdir(parents=True, exist_ok=True)
    for old in sorted(queue_dir.glob("*.yaml")):
        if old.stem not in wanted or not _same_entry(old, *wanted[old.stem]):
            _remove(queue_dir, old.stem)
            yield f"gone {old.stem}"
    for id_, (s, pages) in wanted.items():
        out = queue_dir / f"{id_}.yaml"
        if out.exists():
            continue
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / f"{id_}.pdf"
            try:
                fetch(s, pdf, data_dir)
            except (httpx.HTTPError, ValueError) as e:
                yield f"FAIL {id_}: {type(e).__name__}: {str(e)[:200]}"
                continue
            write_pictures(pdf, pages, queue_dir / id_)
        out.write_text(yaml.safe_dump(queue_entry(s, pages, data_dir), allow_unicode=True,
                                      sort_keys=False, width=100))
        yield f"ok   {id_}: {len(pages)} page(s)"
