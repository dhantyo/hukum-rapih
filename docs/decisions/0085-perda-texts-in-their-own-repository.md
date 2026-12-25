# 0085 The texts of Perda are read once into a repository of their own

Date: 2026-12-25 · Decided by: the operator; change by Claude

## What

- The PDFs that `frenicohansen/idn-dharmasastra-archive` maps as `perda` are read as decision
  [0033](0033-text-store.md) reads the national ones, into `dhantyo/hukum-rapih-perda`, under the
  same paths (`data/sources/text/perda/<tahun>/<id>.txt` and `.yaml`).
- The code stays here. That repository's workflow checks this one out and runs
  `hukum-rapih --data-dir <its data/> text-store --jenis perda`. Without `--jenis`, the text store
  reads the types of `JENIS` (`textstore.py`) as before.
- Pages read poorly go to a model with their picture, as in decision
  [0034](0034-a-model-reads-the-pages-ocr-could-not.md), with a stricter mark: every OCR'd page under
  `OCR_KNOWN` (`textstore.py`) of its words known, whatever the file's verdict
  (`quality.doubtful_pages`; `text-queue --doubtful`, `--pages N` for how many wait at a time). Of the
  2,293 OCR'd pages judged in a pilot of 300 files (2026-12-25), 516 are under it and 116 under
  `PAGE_KNOWN`; 29 `poor` files had no page under `PAGE_KNOWN`, so none of theirs was queued.
- The pictures of that queue are drawn where the model runs and are not committed: the full run is
  about 20,000 pages, 3 GB at decision 0034's 150 KB. The model writes each page as a text file beside
  its picture; `hukum-rapih answers-from-transcripts` turns those into answers and `apply-answers`
  stores them.
- The model copies a Perda page from its picture alone, without seeing OCR's rows. A word or number
  it cannot read is `⟦?⟧` in its row, never a guess, so one bad word does not lose the page. Of 24
  pages read twice by separate agents (2026-12-25), the two readings shared 99.1% of their words
  and 99.7% of their numbers; OCR shared 79.8% and 90.5% with the first.
- Only the text is kept. No record, no parsing and no page on the site: whether the parser can
  read a Perda is looked at once the texts are there.

## Why

- Size. The archive maps 45,128 Perda files (2026-12-25). A random sample of 260 PDFs had 33 pages
  a file on average, which at decision 0033's 1.2 KB a page is about 1.7 GB in 90,000 files. Each
  CI run, deploy and agent session here would check them out.
- Reading them takes many batches. Here each would be a push to `main`, which starts a deploy and
  competes with the imports.
- `docs/BRIEF.md` planned a separate repository for Perda.

## What we gave up

- Two repositories to keep in step: a change of `EXTRACT_VERSION` or `JUDGE_VERSION` here makes
  the texts there due again.
- The parser finds a stored text by its hash in one store (`HUKUM_RAPIH_TEXT_STORE`), so parsing
  Perda means pointing it at the other repository.
