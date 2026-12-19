# Plan: a law's family as versions and revisions (2026-12-18)

Status: **proposal; the owner answered four of the five questions on 2026-12-18** (section 4),
and on 2026-12-19 asked for a timeline instead of the tree and for collections as tags (sections 6
and 7). The questions still open are in section 8. Once those settle, the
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

- **The collection page** (its address is still open; see section 8) is the timeline in section
  6, built from the tree above: versions as rows with their status, each opening to its revisions. A revision row links
  to that dated text, and a version row links to the work's page. A comparison is offered inside a
  version, as now (pasal by pasal). Across versions it is offered only where the structures line
  up, through the bill comparer (decision 0058, "not built").
- **A law's page** stays as it is (owner, 2026-12-19): no timeline, and the rail's strip shows
  its own revisions only, as now.

## 4. The owner's answers (2026-12-18)

1. **Words:** research them in the drafting law (section 5).
2. **Who decides "replaced":** automatic, with a badge on a replacement a person has confirmed.
   Nothing waits for a person, and a confirmed link says so.
3. **Partial repeals are revisions,** ordered by the date they take effect.
4. and 5. were not answered: they stay in section 8.

On 2026-12-19:

6. **A timeline instead of the tree** (section 6), with the selected tag's line as the trunk.
7. **Collections become tags, and tags nest** (section 7). The owner's case: a reader opens
   "minerba in one region" and sees that tag's laws in full, with what belongs to other levels
   paler.
8. **No timeline on a law's own page.** It keeps today's strip of its own amendments, and shows
   its tags.
9. **One concept, not two:** `data/koleksi/` goes; a law and its amendments become the lowest
   level of the tags (section 7). A tag's page is `/topik/<slug>/`, with its timeline on it.
10. **Dasar hukum:** the Mengingat links, and the levels of law, belong in the timeline
    (section 6, `docs/research-dasar-hukum-2026-12.md`). Nothing is built until the owner has
    seen it.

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

## 6. How each shape is displayed: a branching timeline

The indented tree of 2026-12-18 was dropped on 2026-12-19: it put UU 8/2012 above UU 42/2008 and
UU 15/2011, though UU 7/2017 revoked all three at once and none of them comes first. A family is
drawn instead as a timeline in which **a lane is a line of laws that replaced one another**,
running left to right.

### What was looked at

| Look | Where it comes from | Taken | Not taken |
|---|---|---|---|
| Lanes over real time, merges and forks | Lévénez's UNIX history chart (levenez.com/unix) and the GNU/Linux distribution timeline drawn by gnuclad | time on the x axis, one lane per line, curves where lines meet | a lane per product name: here a lane belongs to a line of laws, not to a title |
| Branches that rejoin | Mermaid `gitGraph`, `git log --graph` | a Perppu forks below its law and rejoins at the UU that enacts it; the phone list | commit-by-commit rows on desktop |
| Layered DAG layout | d3-dag (Sugiyama, Zherebko, Grid) | nothing | it places nodes by rank, not by date, so equal gaps in time would not look equal |
| Amendment networks | Graphie for UK legislation (arXiv 2210.02165), VisuaLaws, Legislative Explorer | the reader asks "which law is in force, and what did it replace", not "how are all laws linked" | a force-directed graph: no time, and it moves |

None of the libraries draws a timeline with a fixed time axis on the server (Solid SSR, no
script needed to read it). The layout is written (`pipeline/src/hukum_rapih/corpus/lineage.py`
for the lanes, `web/src/lib/lineage-layout.ts` for the drawing) and is in the "Reused instead
of written" table of `docs/ARCHITECTURE.md` with the checks above.

### The rules (mockup of 2026-12-19, real data)

Built on 2026-12-19 in decision 0065, with these differences: a dashed stem is a partial repeal;
more than three changes of one kind in a year are one label instead of a fan; levels, dasar
hukum, the constitution's lane, the badge and the list view are not built yet. The trunk was
built the same day in decision 0066, as the topic's own lines, with laws one replacement outside
the topic drawn paler.

- **Lane:** a law with one predecessor in the family continues that predecessor's lane. A law
  that replaced several takes the middle lane, and the others bend into it at its date.
- **Trunk (added 2026-12-19):** opened from a collection, the line through that collection's laws
  is the top lane and stays straight. A merge continues it, and the family's other lines are
  drawn paler and bend up into it. Opened from "Pemilu Presiden", UU 23/2003 → 42/2008 → 7/2017
  is the trunk. A collection that holds every line, such as "Pemilu", has no trunk and keeps the
  middle lane. Pemilu:
  UU 15/1969 → 3/1999 → 12/2003 → 10/2008 → 8/2012, UU 23/2003 → 42/2008, and UU 22/2007 →
  15/2011 are three lanes, and all three meet in UU 7/2017.
- **Law:** an open circle at its date, with its citation (a link) and its `tentang` as printed,
  cut off with an ellipsis where the next law starts. The law in force is a thicker ink line to
  today, with "Berlaku". Laws no longer in force are grey.
- **Revision (amendment):** a dot on the lane where the text changed, and a short branch below
  it to the amending law. A Perppu forks down at its own date, runs under the lane, and rejoins
  at the date of the UU that enacted it, so the time it was a Perppu shows. Every branch has the
  same depth. When labels would overlap, only the label drops a row, on a thin leader line: the
  first mockup dropped the branches themselves, which looked like a difference in kind
  (UU 12/2003's two Perppu sat at two depths).
- **Partial repeal:** a revision, so it hangs below as well. A dashed branch means the record
  links a revoking law that BPK does not list (UU 22/2014 and UU 15/2011), so whole or partial
  is not known.
- **Split (UU 29/1959):** each date on which laws took a part away is one branch below the
  lane, fanning into one hairline per law: "27 undang-undang · 28 Okt 2024" and "10
  undang-undang · 20 Agu 2025", 37 laws in all. A fan opens into its list on demand. The lane
  ends after the last one with "tidak berlaku · tanggal tidak tercatat": the record says it is no
  longer in force, but no date for that is stored, and none is made up.
- **Time:** one scale per family. A stretch of more than 10 years with nothing in it is cut out
  and shaded, so 1969 to 2026 takes about 1,700 px at 34 px a year. The chart scrolls sideways and opens at
  the right end, today.
- **Confirmed replacement:** a small ✓ by the law's circle (section 5). In the mockup it sits on
  UU 3/1999 as an example only.
- **Phone and screen readers:** the same family as a list, newest first, with one thin column
  per lane drawn beside it, as `git log --graph` does. A merge is a row of its own, "menggantikan
  3 undang-undang", and a law's revisions are listed under it, oldest first. This list is the
  page's text; the wide chart is `aria-hidden` and has a "Tampilkan sebagai daftar" switch.
- **Levels (added 2026-12-19):** the timeline is cut into bands, one per level of UU 12/2011
  Pasal 7 ayat (1): UUD, UU/Perppu, PP, Perpres, Perda Provinsi, Perda Kabupaten/Kota. The tag's
  own laws sit in their band in full ink; the other bands are paler.
  Built in decision 0067; no band shows until a lower level is published.
- **Dasar hukum:** a dotted line runs up from a law to the text of the law it rests on, as its
  Mengingat names it, landing on the version in force that day, with the pasal cited: "Pasal 5,
  33 · naskah asli" for UU 11/1967, "Pasal 5, 20, 33 · naskah setelah Perubahan 4" for UU 4/2009.
  Only the tag's lane laws draw one; an amendment's dasar hukum shows when it is selected, so
  the lines stay few.
- **The constitution's own lane:** UUD 1945 (only the year 1945 is recorded, drawn as the whole
  year), its end not recorded, then the UUDS 1950 (UU 7/1950, from 17 Aug 1950), then the UUD 1945
  again from the decree of 5 Jul 1959 (Keppres 150/1959), with its four amendments.
- **Not shown:** UU 22/2007 also revokes UU 10/2006, which is the law that enacted Perppu 1/2006
  into UU 12/2003. Revoking an amending law is not a replacement, so it gets no lane.

The mockup was drawn from the records on 2026-12-19 and is not in this repository.

## 7. Tags, with a law and its amendments as the lowest level

One concept: a **tag** (`topik`). `data/koleksi/` goes (owner, 2026-12-19). Built without the
timeline (decision 0064): the files, BPK's subjects, `/topik/` pages and the row on a law's page.

- **Levels:** a tag can have one parent. The lowest level is a single law and its amendments,
  with the strip of revisions under it, as a law's page shows it today (decision 0058):
  "PERTAMBANGAN MIGAS, MINERAL DAN ENERGI › UU Minerba › naskah 2009, 2020, …". A law is tagged
  with the narrowest tags that fit and counts as in every tag above them. No law gets a "main"
  tag: UU 7/2017 belongs to three sub-topics equally, and Cipta Kerja to dozens.
- **Files:** `data/topik/<slug>.yaml`, two shapes:
  - a topic: `slug`, `name`, `parent` (optional), `aliases`, `laws` (ids; naming one law brings
    in its family);
  - a law: `slug`, `name`, `law` (the id), `parent`, `aliases`. This is today's
    `data/koleksi/*.yaml` with `base` renamed `law`: its six files ("UU ITE", "UU Minerba", …)
    move over as they are.
  An amended law with no file gets its lowest-level tag automatically, as an unnamed collection
  does now, titled after its subject.
- **The view of a tag** is that family's timeline (section 6): the tag's own laws, sub-tags
  included, in full and as the trunk; everything else paler (laws only in a parent or sibling
  tag, predecessors that merged in, other levels). The path is above the title ("Topik ›
  PERTAMBANGAN MIGAS, MINERAL DAN ENERGI ›") and the sub-tags below it.
- **BPK's `subjek`** can seed the top level: 2,090 of 2,106 records have one, with 86 values;
  395 records have more than one (up to 20), joined with " - ". Shown as BPK prints it. A
  shorter name would be a mapping in `pipeline/`, never a re-casing in `web/` (decision 0040).
- **On a law's page:** a row of its tags under the title (owner, 2026-12-19). No timeline.
- **Region is not a tag (for Perda later).** "Minerba in one kabupaten" is the tag narrowed to
  that region. A Perda's region comes from who made it, so it is a second, automatic hierarchy
  (provinsi › kabupaten/kota). Perda are not in the corpus (`docs/BRIEF.md`).
- **What moving off `koleksi` touches:** `pipeline/src/hukum_rapih/corpus/koleksi.py` (reads the
  files, gives every law its collection and the strip's `perubahan.json`),
  `web/src/lib/collections.ts`, and the `koleksi/<slug>/` paths in the built data. Decisions
  0038 and 0058 get a successor.

## 8. Still open

1. **Order of work:** shape 11 (omnibus) and shape 15 (MK) need pipeline work first (decision
   0025; `docs/research-mk-relations-2026-11.md`). Build the timeline for shapes 2 to 10 first? Until then an omnibus
   amendment that only BPK lists is drawn dashed: UU 4/2009's record names 2 amending laws, BPK
   5 (UU 11/2020, Perppu 2/2022 and UU 6/2023 too).
2. **Partial repeals in the merged text:** the record has `tanggal_berlaku` (UU 1/2023: 2 Jan 2026),
   but which provisions a partial repeal names is in BPK's note, not yet in `relationships`
   (every stored `revokes` entry is a bare id). The pipeline has to read the pasal list before a
   merged text can apply it.
3. **When a split is a split:** UU 29/1959's 37 successors only *partly* revoke it (BPK "Dicabut
   sebagian dengan"), and the parser does not read those yet (`relationships` is empty for UU
   29/1959 and for UU 124/2024). BPK also disagrees with itself: UU 29/1959 lists UU 124/2024
   under both "Dicabut dengan" and "Dicabut sebagian dengan", and UU 124/2024 says only
   "Mencabut sebagian". A split is then: one law partly revoked by many laws, region by region,
   until nothing is left.
4. **The UUD's page**: decided in decision 0063. The UUD is at `/uud/1945/` and each amendment
   has a page of its own (`/uud-perubahan/3/2001/`).
