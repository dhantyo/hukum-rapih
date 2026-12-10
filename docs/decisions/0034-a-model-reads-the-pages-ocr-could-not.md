# 0034 A model compares the text-store pages that look poorly read with their picture

Date: 2026-12-10 · Decided by: the operator (files that read badly go to a model); change by Claude

## What

Pages of the text store (decision 0033) that look poorly read go to the agent routine (decision
0022), which looks at the page's picture and says what it prints.

1. `text-queue.yml` (daily, after the text store's batches, and manual) runs
   `hukum-rapih text-queue` (`text_queue.py`). A page is queued when its text is `poor` or
   `bad` and the page is under `PAGE_KNOWN` or holds a picture and no text, unless a model
   checked it before. A page in one of the judge's other languages is not under `PAGE_KNOWN`
   (decision 0033). Worst texts first, up to `QUEUE_PAGES` pages at a time. On the `queue`
   branch, never on `main`:

   ```yaml
   # queue/text-pages/<id>.yaml; each page's picture is queue/text-pages/<id>/<page>.jpg
   id: pp_18_2026
   jenis: pp
   tahun: '2026'
   sha256: …                   # the bytes the text and the pictures come from
   pdf: https://archive.org/download/…/pp_18_2026.pdf
   verdict: poor
   known: 0.889
   pages:
   - page: 180                 # counted from 1
     picture: pp_18_2026/180.jpg
     rows: [PRESIDEN, REPUBLIK INDONESIA, …, 2. Fimol (Parasetamol 500 mg) Tablet 480, …]   # as stored
   ```

2. The routine answers in a PR to `main` with `data/queue-answers/text-pages/<id>.yaml`, one
   entry per page it looked at (`text_queue.Answer`):

   ```yaml
   sha256: …                   # copied from the queue file
   by: <the model that compared the pages>
   pages:
     180: {same: true}         # the stored rows are what the page prints
     181: {unreadable: true}   # the picture cannot be read either
     182:                      # else every printed line, top to bottom
       rows: [PRESIDEN, REPUBLIK INDONESIA, '- 171 -', …]
       edge_rows: [0, 1, 2]    # rows (from 0) that are the running header, footer or page number
   reason: medicine names, read right; page 181 is a stamp
   ```

   Rows are written as printed: old spelling (Djakarta, jang), the source's typos, capitals,
   punctuation and numbering stay; nothing the picture does not show is filled in. A table's
   row is one line, its cells in order. A page the model cannot read whole is `unreadable`, not
   guessed. CI checks each answer against its stored text
   (`pipeline/tests/test_text_queue.py`: same sha256, pages in range, one reading per page,
   no line break or form feed in a row).
3. After the merge, `apply-answers.yml` stores each answer (`text_queue.apply`): the rows of a
   page read again replace the stored ones, and the `.yaml` records it under `checked` (`by`,
   `on`, `same`, `read`, `unreadable`, `edge_rows`). The text is judged again, with the words of
   pages a model found right or read counting as known. The answer file is deleted.

A page a model read is not OCR's: the parser gets its rows without its header rows and without
the OCR spell fix. When the same bytes are read again (a new `EXTRACT_VERSION`), the pages a
model read are kept, and those it found right or unreadable while they still read the same.

## Why

A word count cannot tell a page read right from one read wrong when the page's words are not
in a dictionary. Of the first 159 texts stored (2026-12-10), 8 were judged poor or bad. Three
of them were read right: a Dutch tariff list in `perppu_5_1964` and treaties in Portuguese,
French and Spanish (`perpres_25_2026_2`, `perpres_30_2026_2`). The judge now knows those
languages, which left 5. Their pages that remain under `PAGE_KNOWN` are tables of names:
districts, Latin species, medicine brands. Someone looking at the picture can tell such a page
from a misread one, and can read a scan OCR could not. Pages, not files, go to the queue: one
bad page of a 300-page Lampiran costs one picture.

## What we gave up

- A model's reading is not checked by a second reader; the operator's review of the PR is the
  check.
- The pictures stay in the `queue` branch's history: about 150 KB a page (grayscale JPEG at
  `DPI`, measured on 36 scanned pages, 2026-12-10), so about 15 MB for each `QUEUE_PAGES`.
- `failed` files are not queued (nothing was read; `retry_failed` reads them again), nor a text
  under `POOR` with no page under `PAGE_KNOWN`: `pp_14_2026`, a table of outer-island base
  points ("TD", "WGS", island names), is read right and stays `poor`.
- The routine itself (decision 0022) is not set up yet; until it is, the queue waits.
