# Plan: a law's family as versions and revisions (2026-12-18)

Status: **proposal, not decided.** The open questions at the end are the owner's to answer. Once
answered, the choices go into a decision record, and this file stays as the reasoning.

The owner asked for the full collection of a law back (the `/koleksi/` pages were removed in
decision 0038), with a hierarchy: **a law that replaced another is a new version, and an amendment
is a revision of that version.** This plan lists every combination the data holds, then proposes
one model that covers them.

It builds on, and does not repeat, the relation catalogue in `docs/research-law-relations-2026-12.md`
(every kind of relation and its wording) and decision 0058 (a law keeps its own address and its own
versions).

## 1. What the data holds (measured 2026-12-18, 2,106 records in `data/peraturan/`)

Counts are records with the field set: `relationships` from the text, `bpk.status_peraturan` from
BPK's page (which also lists relations the parser does not read yet).

| BPK label | Records | Meaning here |
|---|---|---|
| Dicabut dengan / Mencabut | 385 / 289 | ended in full by a later law |
| Diubah dengan / Mengubah | 370 / 291 | text changed by a later law |
| Mencabut sebagian / Dicabut sebagian dengan | 150 / 55 | some pasal ended by a later law |
| Menetapkan / Ditetapkan dengan | 41 / 16 | a Perppu made a UU by a later UU |
| Diubah sebagian dengan / Mengubah sebagian | 8 / 2 | old wording of an amendment |

1,277 records (61%) have no relation at all. They need no family view; their page stays as it is.

## 2. The combinations, with an example of each

A **work** is one law (one id, one address). A **text** is a dated state of a work's wording.

| # | Shape | Example in the data | Level it belongs to |
|---|---|---|---|
| 1 | Never changed | most of the 1,277 | none: a work with one text |
| 2 | Amended, in a line | UU 11/2008 (ITE) by UU 19/2016, UU 1/2024; at most 5 (UU 6/1983) | revisions of one version |
| 3 | Amended by a Perppu, which a later UU makes law | Perppu 1/2020 then UU 2/2020 | one revision in two steps |
| 4 | An amending Perppu that a later law revokes | Perppu 4/2009 (amends UU 30/2002), revoked by UU 3/2010 | a revision that was withdrawn |
| 5 | An amendment that is itself amended | UU 25/1959 (amends Perppu 3/1950; amended by Perppu 3/1964 and UU 14/1964; the only one) | a revision of a revision |
| 6 | Replaced in full on the same matter, in a chain | Pemilu: UU 15/1969, 3/1999, 12/2003, 10/2008, 8/2012, 7/2017; Pemda: 7 laws from UU 22/1948 to UU 23/2014 | versions |
| 7 | Amended, then replaced | UU 12/2003 (4 amendments, then UU 10/2008); 31 such records | a version with revisions, closed |
| 8 | Several laws replaced by one (merge) | UU 7/2017 ends UU 42/2008, UU 15/2011 and UU 8/2012; UU 13/2003 ends 8 laws; UU 20/2009 ends 15 | one version with several predecessors |
| 9 | One law partly ended by many (split) | UU 28/1959 partly ended by 17 regency laws of 2024; UU 29/1959 by 37 | not a version: relations |
| 10 | Some pasal ended by an unrelated law | UU 11/2008 (ITE): 13 provisions ended by UU 1/2023 (KUHP) | a revision of the version |
| 11 | Omnibus: one law amends many | Cipta Kerja: BPK lists 82 laws changed by UU 11/2020 and 87 by UU 6/2023, so one revision in each of those families | a revision, shared |
| 12 | An omnibus law replaced by a Perppu, which a UU then enacts | UU 11/2020, then Perppu 2/2022, then UU 6/2023 | versions, with step 3 inside |
| 13 | Ended in steps by different laws | Perppu 7/1963 by Perppu 6/1964 and UU 17/1965 | relations on the closed version |
| 14 | Reinstated: an older work comes back | Keppres 150/1959 restores the UUD 1945 and ends the UUDS 1950 | a version returning |
| 15 | Changed by an MK ruling | Cipta Kerja conditionally unconstitutional (MK 91/PUU-XVIII/2020) | a revision; **not in the data** |

Two things the data does not settle:

- **"Replaced" is not recorded.** The data says a law *revokes* another, not that it *replaces*
  it on the same matter. Decision 0058 dropped a guess from subject words for this reason. Shape
  6 needs that fact, and shape 9 (a split) shows why "revokes" alone is not enough.
- **Omnibus amendments are missing from `relationships.amends`.** Cipta Kerja (UU 6/2023) has
  `amends: []`, while BPK lists 87 laws it changes. Decision 0025 decided how to read them; the
  pipeline does not read them yet. Until it does, shape 11 cannot be shown.

## 3. The proposed model: three levels

```
Collection   "UU Pemilu"                                  a matter, named as people name it
└─ Version   UU 7/2017 · berlaku                           a work: one law, its own address
   ├─ Text   Teks asli · 16 Agu 2017
   └─ Text   setelah Perppu 1/2022 → UU 7/2023 · Des 2022   a revision (amendment, partial repeal, …)
└─ Version   UU 8/2012 · dicabut oleh UU 7/2017             no revisions: one text
└─ Version   UU 10/2008 · dicabut oleh UU 8/2012
   ├─ Text   Teks asli · 31 Mar 2008
   └─ Text   setelah Perppu 1/2009 → UU 17/2009 · Feb 2009
   …
```

- **Collection:** a matter, for example "UU Pemilu" or "UU ITE". It exists when a work has at
  least one revision or one successor. It lists versions newest first, and the one in force is
  marked.
- **Version = a work.** Each keeps its own address and text (decision 0058 stands): the
  collection *groups* works and files none under another's address. A version is closed by the
  law that replaced it ("dicabut oleh UU 7/2017"). A merge (shape 8) shows its predecessors as
  several versions above one successor.
- **Revision = a change to a version's text.** Each revision is dated, names the law that made
  it, and is a point on that version's strip, as now. The kinds of revision are:
  - an amendment;
  - a Perppu with the UU that enacted it as one revision ("Perppu 1/2022 → UU 7/2023");
  - a partial repeal by another law ("Dicabut sebagian oleh UU 1/2023");
  - later, an MK ruling.

  An amending Perppu that a later law revoked shows as withdrawn, struck through. An omnibus revision appears in every
  family it touches, and links to the omnibus law's own page.
- **Not versions:** a split (shape 9), an end in steps (shape 13) and a law the version simply
  cites. These stay links in the Hubungan block, so the tree stays a line of works and does not
  grow into a graph.

### What the reader sees

- **The collection page** (`/koleksi/<slug>/` again, or a new address; see question 4) is the tree
  above: versions as rows with their status, each opening to its revisions. A revision row links
  to that dated text, and a version row links to the work's page. A comparison is offered inside a
  version, as now (pasal by pasal). Across versions it is offered only where the structures line
  up, through the bill comparer (decision 0058, "not built").
- **A law's page** stays as it is. The rail's strip shows its own revisions only. One line above
  the strip places it in the family: "UU Pemilu · versi 6 dari 6 · lihat semua". On a replaced
  law, the notice bar adds "Diganti oleh UU 8/2012" with a link.

## 4. Open questions for the owner

1. **Words.** The strip uses "versi" today for what this plan calls revisions (decision 0038:
   "the only place 'versi' appears"). If successive laws become "versi", the strip needs another
   word: "perubahan", "teks" or "revisi"?
2. **Who decides "replaced".** Options:
   - (a) The collection file in `data/koleksi/` lists its chain by hand (`versions:
     [uu_15_1969, …]`). Reliable, but manual: 7 files today.
   - (b) The pipeline proposes a chain from full revocations on the same BPK `subjek`, and a person
     confirms it into the file. This is the guess 0058 dropped, but reviewed instead of shown raw.
   - (c) Show only revocations, as now.

   My recommendation is (b), stored as in (a): nothing is shown that a person did not confirm.
3. **Partial repeals as revisions.** Shape 10 changes the text that is in force: KUHP ends 13 ITE
   provisions from 2 January 2026, its date in force, not its enactment. Should a merged text
   apply them? That needs the in-force date on every revision, and decides which date orders the
   strip.
4. **Address.** Bring back `/koleksi/<slug>/`, which 0038 removed (old links 404 today), or use
   a new path?
5. **Order of work.** Shape 11 (omnibus) and shape 15 (MK) need pipeline work first (decision
   0025; `docs/research-mk-relations-2026-11.md`). Build the tree for shapes 2 to 8 first, and
   add those when the data has them?
