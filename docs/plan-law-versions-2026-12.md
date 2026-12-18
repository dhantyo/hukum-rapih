# Plan: a law's family as versions and revisions (2026-12-18)

Status: **proposal; the owner answered four of the five questions on 2026-12-18** (section 4).
The display (section 6) and the questions still open (section 7) are next. Once those settle, the
choices go into a decision record, and this file stays as the reasoning.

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
   ├─ Text   Naskah asli · 16 Agu 2017
   └─ Text   setelah Perppu 1/2022 → UU 7/2023 · Des 2022   a revision (amendment, partial repeal, …)
└─ Version   UU 8/2012 · dicabut oleh UU 7/2017             no revisions: one text
└─ Version   UU 10/2008 · dicabut oleh UU 8/2012
   ├─ Text   Naskah asli · 31 Mar 2008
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

- **The collection page** (`/koleksi/<slug>/` again, or a new address; see section 7) is the tree
  above: versions as rows with their status, each opening to its revisions. A revision row links
  to that dated text, and a version row links to the work's page. A comparison is offered inside a
  version, as now (pasal by pasal). Across versions it is offered only where the structures line
  up, through the bill comparer (decision 0058, "not built").
- **A law's page** stays as it is. The rail's strip shows its own revisions only. One line above
  the strip places it in the family (section 6). On a replaced
  law, the notice bar adds "Diganti oleh UU 8/2012" with a link.

## 4. The owner's answers (2026-12-18)

1. **Words:** research them in the drafting law (section 5).
2. **Who decides "replaced":** automatic, with a badge on a replacement a person has confirmed.
   Nothing waits for a person, and a confirmed link says so.
3. **Partial repeals are revisions,** ordered by the date they take effect.
4. and 5. were not answered: they stay in section 7.

## 5. Names, from the drafting law

Every level uses a word that Lampiran II of UU 12/2011 already uses. The quotes below are read from
the stored text, `data/peraturan/uu/2011/uu_12_2011/uu_12_2011_2011-08-12.txt`.

| Level | Word on the site | From Lampiran II |
|---|---|---|
| Collection | **Riwayat pengaturan** (over the name: "Riwayat pengaturan · UU Pemilu") | A law "mengatur kembali suatu materi yang sudah diatur" (item 225); the collection is the history of how one *materi* was regulated |
| Version (a law that replaced another) | **menggantikan / diganti oleh**: "Menggantikan 3 undang-undang", "Diganti oleh UU 7/2017" | "Peraturan Perundang-undangan lama yang … diganti dengan Peraturan Perundang-undangan baru" (item 221); "dicabut dan disusun kembali dalam Peraturan Perundang-undangan yang baru mengenai masalah tersebut" (item 237) |
| Revision: amendment | **Perubahan**, numbered as in the title: "Perubahan", "Perubahan Kedua" | Section D, "Perubahan Peraturan Perundang-undangan"; titles "PERUBAHAN ATAS", "PERUBAHAN KEDUA ATAS" |
| Revision: a Perppu and its UU | **"Perppu 1/2022, ditetapkan dengan UU 7/2023"**, one row | Section E, "Penetapan Peraturan Pemerintah Pengganti Undang-Undang menjadi Undang-Undang" |
| Revision: partial repeal | **Pencabutan sebagian** | "pencabutan sebagian atau seluruh Peraturan Perundang-undangan yang lama" (item 222) |
| A dated text | **Naskah**: "Naskah asli", "Naskah setelah UU 19/2016" | A changed law "disusun kembali dalam naskah sesuai dengan perubahan yang telah dilakukan" (item 238) |

Words left out on purpose:

- **"Versi":** Lampiran II never uses it, and it would mean two things on one site. The strip's
  heading and its "Teks …" labels move to "Naskah …" with the rest.
- **"Pengganti":** it is already part of "Peraturan Pemerintah *Pengganti* Undang-Undang" (Perppu),
  so "UU pengganti" would read as a kind of regulation. Only the verbs "menggantikan" and "diganti
  oleh" are used.
- **"Konsolidasi":** official portals do not use it for a merged text (searched 2026-12-18), and
  Lampiran II says "disusun kembali dalam naskah".

### How "replaced" is found automatically

This reverses one line of decision 0058 ("'Replaced' is not modelled"). 0058 dropped a guess from
subject words. The rule below reads what the law itself does instead, and every link it makes can
be confirmed. 0058's address rule stands: each law keeps its own page and its own texts.

Lampiran II separates two kinds of full revocation:

- A new law that regulates the matter again revokes the old one "dalam salah satu pasal dalam
  ketentuan penutup" (item 225). That is a **replacement**.
- A law made only to revoke, "peraturan pencabutan tersendiri" (item 227), ends the old law
  without regulating the matter again. That is **not** a replacement.

The rule: law A replaces law B when A revokes all of B and A is neither a "Pencabutan" law nor a
"Penetapan Perppu" law (the Perppu it enacts did the revoking). Measured on the 336 revocation pairs in
`relationships.revokes`, 10 come from a "Pencabutan" law and 5 from a "Penetapan" law, and the
other 321 would count as replacements. The stored entries are bare ids: whether a revocation is
whole or partial is not stored yet (BPK's "Mencabut sebagian" is), so the pipeline must record that
before this rule can trust "all of B".

A replacement listed in a `data/koleksi/` file (`versions: [...]`) is **confirmed** and shows the
badge "✓ Terverifikasi". Every other replacement shows the same row without the badge.

Laws "revoked in full by more than one law" (12 found) are not splits:

- 4 are revoked by a Perppu and by the UU that enacted it or replaced it (Perppu 6/1962 and UU
  1/1964; UU 11/2020 and Perppu 2/2022 on UU 3/1982).
- The rest are revoked a second time after the law that first revoked them fell away. For example,
  UU 11/1974 was revoked by UU 7/2004, came back when the MK struck UU 7/2004 down (85/PUU-XI/2013),
  and was revoked again by UU 17/2019. UU 25/1997 and then UU 13/2003 both revoke the same four
  older labour laws.

The rule keeps the latest revoker as the successor and lists the earlier one as a relation.

## 6. How each shape is displayed

Mockup rendered 2026-12-18 with real data. Each rule below is one of its parts.

- **Line (shape 6):** the law in force is the top row, marked with an ink rule and "Berlaku".
  The law it replaced is indented under it, and so on back in time. Each row's revisions are listed
  under it as "Naskah asli" and then each Perubahan.
- **Merge (shape 8):** "Menggantikan 3 undang-undang" over three indented rows, each continuing its
  own line back. Pemilu: UU 7/2017 replaced UU 8/2012 (back to UU 15/1969), UU 42/2008 (back to UU
  23/2003) and UU 15/2011 (back to UU 22/2007): 9 earlier laws. The tree only ever branches into
  the past, so one law is always the one in force.
- **Older rows are closed:** an older law shows "UU 12/2003 · 2 perubahan ▾" and opens on demand.
  Two of UU 12/2003's four amending acts are the UUs that enacted its two Perppu, so it has 2
  revisions, not 4.
- **Partial repeal (shapes 10 and 3):** a row in the revisions, dated by its effect:
  "Pencabutan sebagian: 13 ketentuan oleh UU 1/2023 (KUHP) · berlaku 2 Jan 2026".
- **Split (shape 9):** the old law is the only row, closed. A one-line note says it was not
  replaced by one law, and a closed group lists the successors by what they cover: "Dipecah ke 38
  undang-undang · 2024–2025", then "Kabupaten Donggala · UU 124/2024", "Kabupaten Muna · UU
  9/2025", and so on. UU 29/1959 is the example: BPK lists it "Dicabut dengan" UU 124/2024 and
  "Dicabut sebagian dengan" 37 more. The successors are not versions, because none of them
  regulates the old law's whole matter. Each has its own page, linking back with "Mencabut sebagian
  UU 29/1959 (Kabupaten Muna)". The group's label comes from the successor's `tentang`.
- **On a law's own page,** one line above the strip places it in the collection: "Riwayat
  pengaturan UU Pemilu · diganti oleh UU 7/2017", or "· berlaku" for the newest.

## 7. Still open

1. **Address:** bring back `/koleksi/<slug>/`, which decision 0038 removed (old links 404 today),
   or use a new path such as `/riwayat/<slug>/`?
2. **Order of work:** shape 11 (omnibus) and shape 15 (MK) need pipeline work first (decision
   0025; `docs/research-mk-relations-2026-11.md`). Build the tree for shapes 2 to 10 first?
3. **Partial repeals in the merged text:** the record has `tanggal_berlaku` (UU 1/2023: 2 Jan 2026),
   but which provisions a partial repeal names is in BPK's note, not yet in `relationships`
   (every stored `revokes` entry is a bare id). The pipeline has to read the pasal list before a
   merged text can apply it.
4. **When a split is a split:** UU 29/1959's successors only *partly* revoke it (BPK "Dicabut
   sebagian dengan"), and the parser does not read those yet (`relationships` is empty for it). A
   split is then: one law partly revoked by many laws over its regions, until nothing is left.
