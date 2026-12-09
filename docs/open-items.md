# Open items

Known gaps and agreed work not done yet. Remove an item when it ships.

## Parser

- The next parser iteration (self-checks, joined files, Lampiran and Penjelasan structure, relations from the text, MK rulings, references, the UUD 1945): decisions 0021 to 0028, findings and build order in `docs/research-mk-relations-2026-11.md`.
- Parser rewrite (`docs/parser-rules.md`, "Design for the rewrite"): the line registry (`pdf/lines.py`) and the structure state machine (`pdf/structure.py`) are done, with v17's output. Next: fix the known gaps G1-G4, G7 and G10, each in the cell `docs/parser-rules.md` names, then the inline references layer.
- Amending laws not read yet (rule R7 in `docs/parser-rules.md`; `amendments.yml` prints the numbers and lists them): old laws whose amendment is a list or a change of words throughout ("harus dibaca", UU 21/1948, Perppu 4/1963), of a huruf or angka (UU 17/1961, UU 4/2026's changes to UU 4/2023), or that only redraw a region (UU 2/1965 and the other 1960s Daerah laws); full restatements ("ditetapkan sebagai Undang-undang dengan perubahan sehingga berbunyi", UU 25/1959, UU 21/1958); an instruction list in Pasal II (UU 4/1975); a BAB deleted with its pasal (UU 2/2014); renumbering.
- The UUD 1945: Perubahan Pertama and Kedua have no text (BPK's PDFs gave none), so the merged UUD lacks their pasal (`pipeline/scripts/check_uud.py`, also run by `amendments.yml`). The Aturan Peralihan and Aturan Tambahan, and the renumbering in Perubahan Keempat, are not applied.
- The UUD 1945 and Keppres 150/1959 are in `data/` but not on the site (`SITE_TYPES` in `corpus/regulations.py`).
- Text versions are dated by tanggal penetapan when the source has no pengundangan date.
- The reparse of 2026-11-28 (parser v18/v19 under the self-check gate) brought 1,873 UU and the Perppu texts up to date, UU 16/2022, UU 17/2016 and UU 7/2021 included; the stored texts were byte for byte the same in the sample, so the check counts did not move (1,731/1,913 UU pass; `check-texts.yml`). 38 UU kept their older text (`reparse_error`): 16 fewer pasal, 13 fewer words, 6 a shorter Penjelasan, 1 `pasal_gap` worse, and UU 21/2009 and UU 26/2014, whose new parse puts the treaty's "PART I" into an attachment that is not a Lampiran. Newly measured: UU 5/2009, UU 14/2009 and UU 7/1993 have a word coverage just under 0.97. Still missing: a way for a person to accept a checked text the rule refuses.

## Web

- The contents list in the side panel scrolls itself to the pasal being read, which can feel like a jump. Proposed: only scroll when the current entry is out of view, never while the reader is using the panel, and fold the timeline once the reader scrolls into the text.
- Comparing three or more versions: say between the columns what each one is compared with (each column is marked against its neighbour in the order shown, so a reordered column can be compared with a newer version).
- On a law page comparison, the "= tidak berubah" tag on unchanged pasal assumes the first version is the law's own text; check it on amending-law pages such as `/uu/3/2020/?v=…`.
- Collections without a merged text still list only the changed pasal in the comparison, with no unchanged rows.
- A search result for `/uu/1/1974/#pasal-17` lands on Pasal 11–14.
- Performance, next steps (`docs/performance.md`): replace the `<html>`-anchored `:has()` rules that restyle the whole document on every insert (about 0.5 s on UU 11/2020).
- Server components for the other texts: a law's own text ships as markup only (decision in `docs/performance.md`, 2026-12-09), but merged-text (collection) and draft texts still render under `NoHydration` and still send their text in the hydration data. Give each an outline and a baked text, as `getLaw` and `getLawText` do. Measure the largest merged text and draft first, and watch the file count (about 10.7k of the 20k limit).
- One comparer for laws and bills, and one page template for every jenis: plan, build order and open questions in `docs/plan-comparer-and-document-template-2026-12.md`.
- One list of regulations (`/peraturan/`) with jenis, year and status as filters; "Sedang dibahas" becomes a shortcut to it (bills filtered), not a separate section. Today `/uu/` is a short overview and `/ruu/` is its own list.
- Perppu, then PP and Perda: the pipeline writes only `uu` (`corpus/laws.py`, `corpus/catalog.py`), and the web's routes, path schemas and crumbs are written for `/uu/`. Ask before adding a regulation type (`AGENTS.md`); ministry rules are not imported.
- Remove the `querySelector` calls where the app already knows the answer. Likely: `revealHash` in `components/law-fold.tsx` (current browsers open a closed `<details>` for a fragment link; check in the supported browsers first), the `[data-cmp-bar]` and `[aria-expanded]` lookups (the latter is done), and a registry filled by refs for the animation code in `lib/column-shift.ts`, `lib/text-slide.ts` and `components/law-toc.tsx`. The law-text parts moved from outside (`lib/law-text-preferences.ts`) can go if the Penjelasan is rendered in both places and chosen with CSS. Keep `closest` on a click target (event delegation).
- `modernHeading` and `modernLabel` in `web/src/lib/display.ts` re-case headings and labels in the reader, against decision 0033. Move the clean-up to the pipeline or drop the modern form.
- Undecided: whether search keeps the old results or clears them while new ones load;.
- `docs/solid-migration-handover.md` still describes the rewrite as in progress; bring it up to date or retire it.
- Export a law or version as PDF (replaces print CSS, which was removed).
- Production domain: attach it to the `web` Worker (whether a plain CNAME works for a Worker is not yet known).

## Sources

- Decide whether texts first imported from peraturan.go.id switch to BPK's PDFs (`bpk.pasal_count` holds BPK's count for comparison).
- Omnibus amendments (Cipta Kerja) are not linked to the laws they amend, for example PT (UU 40/2007) and Penanaman Modal (UU 25/2007). Planned in decision 0025.
- Joined files (decision 0023): the queue, answer check, `apply-answers` and the join are in (decision 0022, "The file-order queue"); the routine that reads the queue and opens answer PRs is not set up, and `queue-collect.yml` has not run.
- UU 15/2009's stored text opens with its Penjelasan (TLN 4991) and holds only Penjelasan pasal, from the one file BPK lists; it is the stored text `front_matter` failed on 2026-11-28.

## Review by a lawyer

- Sample families: Minerba (UU 4/2009), PT (UU 40/2007), BUMN (UU 19/2003), Penanaman Modal (UU 25/2007).
- BPK's modern spelling in retyped old laws (`docs/sources.md`).
- Era sample check: two UU per decade, rendered PDF pages compared with the parsed text by eye.
