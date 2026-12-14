# Open items

Known gaps and agreed work not done yet. Remove an item when it ships.

## Parser

- The next parser iteration (self-checks, joined files, Lampiran and Penjelasan structure, relations from the text, MK rulings, references, the UUD 1945): decisions 0021 to 0028, findings and build order in `docs/research-mk-relations-2026-11.md`.
- Parser rewrite (`docs/parser-rules.md`, "Design for the rewrite"): the line registry (`pdf/lines.py`) and the structure state machine (`pdf/structure.py`) are done, with v17's output. Next: fix the known gaps G1-G4, G7 and G10, each in the cell `docs/parser-rules.md` names, then the inline references layer.
- Amending laws not read yet (rule R7 in `docs/parser-rules.md`; `amendments.yml` prints the numbers and lists them): old laws whose amendment is a list or a change of words throughout ("harus dibaca", UU 21/1948, Perppu 4/1963), of a huruf or angka (UU 17/1961, UU 4/2026's changes to UU 4/2023), or that only redraw a region (UU 2/1965 and the other 1960s Daerah laws); full restatements ("ditetapkan sebagai Undang-undang dengan perubahan sehingga berbunyi", UU 25/1959, UU 21/1958); an instruction list in Pasal II (UU 4/1975); a BAB deleted with its pasal (UU 2/2014); renumbering.
- Revocations not read yet (`revocations.py`; numbers in `docs/research-law-relations-2026-12.md`, section 8): a sentence break the source mistypes inside a title (UU 11/1990: "Jakarta Raya. Tetap"), a law kept in force for a set time and then ended (UU 7/1992 on the 1968 bank laws), deferred revocation and lapse with the base law. R1 and R8 in `docs/parser-rules.md` are two patterns for one citation: reading titles with R8's would give 12 titles a relation they lack now (the `No. 47 Prp Tahun 1960` form, enacted UU Darurat); merge them as a change of its own. Next relation slices: the laws an omnibus amends, short title forms, then the same rules on a PP and Perpres sample (decision 0032).
- The UUD 1945: Perubahan Pertama and Kedua have no text (BPK's PDFs gave none), so the merged UUD lacks their pasal (`pipeline/scripts/check_uud.py`, also run by `amendments.yml`). The Aturan Peralihan and Aturan Tambahan, and the renumbering in Perubahan Keempat, are not applied.
- One Akoma Ntoso structure for every regulation type: the drafting law's layout by type and era is in `docs/research-regulation-layout-2026-12.md` (section 7 lists what the structure must hold, section 6 what the drafting law leaves open). What 59 real texts do differently, Perda included, is in `docs/research-regulation-survey-2026-12.md` (section 9 for the structure, section 10 for open questions). The plan is `docs/plan-one-akn-structure-2026-12.md`, agreed in decision 0037; steps 2 and 3 are done and step 4's split and links; next are step 4's preface marks. The links from a Pembukaan reach only laws with a page: the UUD 1945, cited in most Mengingat, gets one when the site shows it (decision 0027); `Laws.href` still gives a Perppu a `/perppu/` path that has no page. Left from step 3: a `*) Disetujui D.P.R.` footnote without `CATATAN` above it and a `Sumber: LN` line before the title (UU 6/1967) stay in the text; the reader does not yet show the `Catatan` attachment in the "about this text" panel (decision 0037).
- UU 9/1990: page 5 of its scan is a retyped page that prints Pasal 9 from its start again, so the text holds Pasal 9's opening twice and fails `missed_heading`. Undecided: keep both as printed with a note, or treat the retyped page as replacing the end of page 4.
- The UUD 1945 and Keppres 150/1959 are in `data/` but not on the site (`SITE_TYPES` in `corpus/regulations.py`).
- Text versions are dated by tanggal penetapan when the source has no pengundangan date.
- The reparse of 2026-11-28 (parser v18/v19 under the self-check gate) brought 1,873 UU and the Perppu texts up to date, UU 16/2022, UU 17/2016 and UU 7/2021 included; the stored texts were byte for byte the same in the sample, so the check counts did not move (1,731/1,913 UU pass; `check-texts.yml`). 38 UU kept their older text (`reparse_error`): 16 fewer pasal, 13 fewer words, 6 a shorter Penjelasan, 1 `pasal_gap` worse, and UU 21/2009 and UU 26/2014, whose new parse puts the treaty's "PART I" into an attachment that is not a Lampiran. Newly measured: UU 5/2009, UU 14/2009 and UU 7/1993 have a word coverage just under 0.97. Still missing: a way for a person to accept a checked text the rule refuses.

## Web

- The contents list in the side panel scrolls itself to the pasal being read, which on collection pages pulls it past the version timeline and feels like a jump. Proposed: only scroll when the current entry is out of view, never while the reader is using the panel, and fold the timeline once the reader scrolls into the text.
- Comparing three or more versions: say between the columns what each one is compared with (each column is marked against its neighbour in the order shown, so a reordered column can be compared with a newer version).
- On a law page comparison, the "= tidak berubah" tag on unchanged pasal assumes the first version is the law's own text; check it on amending-law pages such as `/uu/3/2020/?v=…`.
- Collections without a merged text still list only the changed pasal in the comparison, with no unchanged rows.
- A search result for `/uu/1/1974/#pasal-17` lands on Pasal 11–14.
- Performance, next steps (`docs/performance.md`): replace the `<html>`-anchored `:has()` rules that restyle the whole document on every insert (about 0.5 s on UU 11/2020), then stop sending the law text a second time in the hydration data (about half of a law page's compressed HTML; postponed).
- Undecided: whether search keeps the old results or clears them while new ones load; whether the draft synopsis shares the comparer's marks and legend.
- Undecided: whether a law page shows a computed status (in force, revoked, not binding by MK ruling) for each pasal as well as for the whole law; decide once relations are mapped (decision 0031).
- Map attachments: spatial-plan Perpres such as Perpres 32/2015 print their maps as sheets cut from one grid, numbered like `I-210-1-01`, `-02`, with coordinate ticks on the edges. Show each map as one picture on the law page, stitched from its sheets in sheet-number order and lined up by the ticks, kept in R2 (decision 0024); the sheets' text pages are answered `unreadable` in the text store.
- `docs/solid-migration-handover.md` still describes the rewrite as in progress; bring it up to date or retire it.
- Production domain: attach it to the `web` Worker (whether a plain CNAME works for a Worker is not yet known).

## Sources

- Decide whether texts first imported from peraturan.go.id switch to BPK's PDFs (`bpk.pasal_count` holds BPK's count for comparison).
- Omnibus amendments (Cipta Kerja) are not linked to the laws they amend, for example PT (UU 40/2007) and Penanaman Modal (UU 25/2007). Planned in decision 0025.
- The text store (decision 0033): `text-store.yml` read all 8,366 mapped files on 2026-12-10 (progress in the issue labelled `text-store`). Map sheets, Czech and Chinese pages and `ocr_rules/broken-text-layers.yaml`: decision 0035, whose "What we gave up" lists the texts still `bad`. Pages of `poor` and `bad` texts are queued for the agent routine with their picture (decision 0034, `text-queue.yml`); `failed` files are not. `reparse-bpk` reads a law from the store alone when it holds all of the law's files. The `archive_url` of 29 records points to our own archive.org items, dark since 2026-12-10 (`docs/sources.md`): until the store holds their files, `reparse-bpk` reports them as failed. 11 PDFs of our records that neither the archive nor the Hugging Face mirror holds (the UUD texts, Keppres 150/1959, 3 Perppu, a file of UU 19/2003) are not stored.
- Joined files (decision 0023): the queue, answer check, `apply-answers` and the join are in (decision 0022, "The file-order queue"); the routine that reads the queue (`queue/file-order/`, and `queue/text-pages/` of decision 0034) and opens answer PRs is not set up.
- UU 15/2009's stored text opens with its Penjelasan (TLN 4991) and holds only Penjelasan pasal, from the one file BPK lists; it is the stored text `front_matter` failed on 2026-11-28.
- Two laws are numbered UU 1/1950: our `uu_1_1950` is the RIS law on the Mahkamah Agung; the Yogyakarta state's UU 1/1950 on the kinds and form of central rules (named in UU 10/2004 Penjelasan I and Pasal 57) is not in `data/`. An id from the number alone cannot hold both.

## Review by a lawyer

- Sample families: Minerba (UU 4/2009), PT (UU 40/2007), BUMN (UU 19/2003), Penanaman Modal (UU 25/2007).
- BPK's modern spelling in retyped old laws (`docs/sources.md`).
- Era sample check: two UU per decade, rendered PDF pages compared with the parsed text by eye.
