# 0036 The text store's judge counts numbers, look-alike letters and abbreviations as read

Date: 2026-12-11 · Decided by: the operator (sort through the poor and bad texts); change by Claude

## What

Three changes to how the text store (decision 0033) judges a text. With `JUDGE_VERSION` 4, the
next `text-store.yml` run judges every stored text again, with no download.

- **Numbers are read.** A page holding a picture is listed as "a picture and no text" only when
  nothing was read on it. Rows of numbers no longer count as nothing; they used to, because a
  number is not a word.
- **Look-alike letters.** On OCR'd pages the judge maps letters of other scripts that look like
  Latin ones (`ocr_fix.map_lookalikes`, UTS #39) before it counts words, as the parser does
  (`fix_lines`). Indra writes a dotless "ı" for "i" ("Penıngkatan").
- **Abbreviations.** A word of 2 to 4 capitals (`ABBREVIATION`: "MFN", "KBLI", "PLTU") counts as
  known. Whether a page is a map sheet (decision 0035) is still told by the other words alone,
  because a map's labels are capitals too ("KEC", "BT"): with them counted, 113 of the 143 map
  texts were no longer maps.

## Why

On 2026-12-11, 467 texts were `poor` and 18 `bad`. Three causes stood out:

- 112 were poor only because of pages with a picture and no text, and most of those pages were
  tables of numbers read right. An example is the pension tables of `pp_20_2019_2` ("2.014.901
  s.d. 2.029.900"). Of the 3,366 such pages, 2,736 held numbers. The rest were maps and charts
  with nothing to read but the header, and they stay listed.
- The dotless "ı" stands 23,899 times in 279 OCR'd texts. The parser already reads it as "i",
  so no published law shows it, but the judge counted those words as unknown.
- In a sample of 60 of these texts, 96,573 unknown words were 2 or 3 letters long, mostly
  abbreviations: "MFN" and "NT" alone, 56,000 times, in trade agreements' tariff schedules (UU
  1/2021). Every one of the abbreviations checked by hand in 6 texts that the rule turns `ok`
  was real ("TD", "HPLC", "PLTU"), or an island's name printed in capitals.

Measured on the 485 poor and bad texts, the first two changes alone make 84 of them `ok`.
All 8,366 stored texts judged again with this version (2026-12-11); no text got a worse verdict:

| | ok | poor | bad | map |
|---|---:|---:|---:|---:|
| Before | 7,738 | 467 | 18 | 143 |
| After | 7,917 | 296 | 10 | 143 |

## What we gave up

- A misread that happens to be 2 to 4 capitals counts as known. OCR rarely writes one, and the
  rest of such a page still shows a misread.
- A picture page where OCR read nothing at all is still listed. Such a page is mostly a map or a
  chart, and it can only be told from a failed scan by looking at it (decision 0034).
- What stays `poor` is mostly lists of names (districts, islands, medicines) and pages read
  wrong. The word count cannot tell these apart; the agent routine's queue (decision 0034) can.
