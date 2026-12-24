# Plan: one Akoma Ntoso structure for every regulation (2026-12-13)

Agreed on 2026-12-14: the answers to section 7 are [decision 0037](decisions/0037-one-akoma-ntoso-shape-for-every-regulation.md).
This plan is updated as work ships.

It rests on two research docs:

- [research-regulation-layout-2026-12.md](research-regulation-layout-2026-12.md): what the drafting
  law sets, by type and era.
- [research-regulation-survey-2026-12.md](research-regulation-survey-2026-12.md): what 59 real
  texts do, Perda included.

Section numbers below ("survey 6") point into the survey.

## 1. Goal and limits

- One document shape for UU, Perppu, PP, Perpres, the UUD and Keppres in `data/`. The same shape
  must fit Perda, Qanun, Perdasus, Perdais and Peraturan Kepala Daerah when phase 3 brings them in
  (in their own repository, decision 0032). Nothing regional is imported by this plan.
- The text stays as printed. A part that is not printed is left out. A part printed elsewhere (a
  Lampiran of pictures, a missing treaty) is marked, never rebuilt or filled.
- Work runs on the stored plain texts (decision 0033). No OCR and no model reading are needed to
  restructure. Heavy runs go on GitHub Actions.

## 2. The shape

Today `akn/bluebell.py` writes PREFACE, PREAMBLE, BODY, CONCLUSIONS and ATTACHMENT for the
Penjelasan and the Lampiran. The plan keeps this and fills in what the survey found missing.

| Indonesian part | Akoma Ntoso | Bluebell | Now |
|---|---|---|---|
| Judul: kind, number, year, name | `preface`: `docType`, `docNumber`, `docTitle` | PREFACE with inline marks | title text only |
| Opening phrase (`DENGAN RAHMAT …`, `BISMILLAH…`) | `formula name="opening"` in `preamble` | see section 7, question 1 | text |
| Jabatan (`PRESIDEN REPUBLIK INDONESIA,`) | `p` holding `role` | as above | text |
| Menimbang | `recitals name="menimbang"` | as above | BLOCKLIST |
| Mengingat, Mengingat pula | `citations name="mengingat"` | as above | BLOCKLIST |
| Mendengar, Memperhatikan | `recitals name="mendengar"` / `"memperhatikan"` | as above | not split |
| Dengan Persetujuan … | `formula name="persetujuan"` | as above | text |
| MEMUTUSKAN: Menetapkan: …, Mencabut : … | `formula name="enactingFormula"` | as above | text |
| Bab, Bagian, Paragraf, Pasal, ayat, list items | `chapter`, `part`, `subpart`, `article`, `paragraph`, `point` | CHAPTER, PART, SUBPART, ART, PARA, POINT | done |
| Buku | `book` | BOOK | not read |
| Group heading without Bab (`Aturan umum.`) | `crossHeading` | CROSSHEADING | text |
| Diktum units (`PERTAMA.` …) | `article` without `num`, the word as its `heading` | ART | a body of diktum only (rule S50); Roman `I.` `II.` not read |
| Unnumbered Pasal (`Pasal penutup.`) | `article` without `num`, heading kept | ART | done (rule S49) |
| Quoted units in an amendment or omnibus change | `mod` holding `quotedStructure` | QUOTE (Bluebell writes `embeddedStructure`) | flat text |
| Agar-formula, signatures, approval decisions | `conclusions`: `formula`, `blockContainer` with `signature` (`role`, `person`, `date`, `location`) | CONCLUSIONS | text lines |
| Penjelasan | `attachment` → `doc name="penjelasan"` | ATTACHMENT | done (decision 0021) |
| Lampiran with text | `attachment` → `doc name="lampiran"` | ATTACHMENT | partly |
| Lampiran that is a regulation (a Perppu in a UU) | `attachment` holding its own `preface`, `preamble`, `body`, `conclusions` | ATTACHMENT with PREFACE … | flat |
| Lampiran not in the text (pictures, a missing treaty) | `attachment` with one placeholder `p` and a link | ATTACHMENT + `{{IMG}}` or a link | absent |
| Tables | `table` | TABLE / TR / TH / TC | UU 23/2014 (rule S44) |
| Lines that are not law text | `remark` in a component named `catatan` | see section 4 | mixed in |

Every row is a known Akoma Ntoso element. What the Bluebell grammar cannot say is added by a step
in `akn/build.py` after Bluebell, checked by the OASIS schema as now (`validate_akn.py`).

**One document type.** Every regulation is an `act`; a bill stays `bill`. The kind (`uu`, `pp`,
`perpres`, `perda`, `qanun`, `perbup` …) is the FRBR subtype, as today's
`/akn/id/act/uu/2011/12`.

## 3. Vocabulary as data, not parser branches

The survey's most common finding is that the same part is worded differently by type, era and
region (survey 1). Each wording becomes a row in a table that the line rules read, beside
`pdf/lines.py`:

- opening phrases (with and without `RAHMAT`, the Aceh forms, `MAHAESA`, `RAKHMAT`);
- jabatan lines (`KAMI PRESIDEN`, `Pejabat Presiden`, `Pj.`, `KEPALA DAERAH TINGKAT I` …);
- Pembukaan heads (`Mengingat pula`, `Mendengar`, `Memperhatikan`, `Membaca`);
- approval lines and who approves (BP-KNP, DPR, DPR-GR, DPR RI, DPRD, DPRP);
- signing and promulgating verbs (`Disahkan`, `Ditetapkan`, `Diundangkan`, `Diumumkan`, `Djakarta,
  tanggal`), and the promulgator's titles by period;
- publication lines (Lembaran Negara, Berita Negara, Lembaran Daerah with `SERI`, Lembaran
  Kabupaten, Berita Daerah, Tambahan);
- Penjelasan headings (`I. UMUM`, `A. UMUM :`, `PENJELASAN UMUM :`, `Umum.`, `PENDJELASAN` …).

Each row carries its source (`UU 1/1945:6`) and the era or type it is known from, like the line
registry does now. A new wording is a new row and a test, not a new branch.

## 4. Lines that are not law text

The survey found them in almost every file (survey 6). They fall into three kinds:

| Kind | What | Where it goes |
|---|---|---|
| Page furniture | page headers, page numbers, catchwords (`Pasal 2 . . .`), site headers (`www.peraturan.go.id 2021, No.15 -2-`), stamps (`DISTRIBUSI II`) | removed; the text store keeps the page as read |
| Notes about the copy | `SALINAN`, `Salinan sesuai dengan aslinya` blocks, `CATATAN` / `Kutipan …`, `Sumber: LN …`, `NOREG …`, a DPR approval note, cover sheets | kept as `remark` in a `catatan` component, never in the law's structure |
| Another document joined in | an approval decision or letter after the regulation (Jawa Tengah 1/1975, Aceh Barat Daya 3/2024) | split off as its own component, named for what it is; not a relation until read |

A catchword is not a heading. A line ending in `...`, `. . .` or `…` that repeats the next page's
first words is page furniture. `pdf/extract.py` drops catchwords today; the survey shows the
rule is needed in every type.

## 5. What comes from the record, not the text

- **Publication numbers** (LN, TLN, Lembaran and Tambahan Lembaran Daerah, Berita Daerah) are
  missing from the text in about half the old laws (survey 7). They are record fields, taken from
  BPK's detail page where the text has none. A number read from the text is compared with the
  record, not trusted alone.
- **Kind** comes from the title as printed. BPK's heading is a hint (survey 8): a Qanun, Perbup or
  Perwal filed as a Perda keeps its own kind.
- **Region** (phase 3) is a record field, and part of the id and FRBR URI.
- **Dates** stay as today: the pengundangan date, else the penetapan date, never made up. A Hijri
  date is kept as printed beside the Gregorian one.
- **The status of a Penjelasan.** A Penjelasan that is not the official one (the later commentary
  in UU 1/1945, the bill's `MEMORI PENJELASAN` of UU 16/1958, Bali 2/2024's Penjelasan of the
  draft) is kept and marked as such in the record.

## 6. Relations

The relation kinds are decided (decision 0031). Section 9 of the survey adds where in the text they
are found, beyond what `relations.py` and `revocations.py` read today:

- **The Menimbang.** `untuk melaksanakan ketentuan Pasal N … Undang-Undang Nomor X Tahun Y`
  gives a delegation link down to the pasal (7 of 12 PP and Perpres). One phrase may name several
  pasal or two regulations.
- **The decision.** `Mencabut :` / `Dengan mencabut` before `Menetapkan`.
- **Partial revocation.** By territory (`tidak berlaku di wilayah`), by subject (`semua ketentuan
  mengenai … dalam`), by part (`sepanjang berkaitan dengan`), and across kinds (a Perda revoking a
  Peraturan Gubernur).
- **Mengingat items that are not regulations** (speeches, Manifesto Politik, MPRS decisions,
  colonial Staatsblad, Keputusan DPRD) are kept as citations with no link target.
- **An approval or evaluation by a higher authority** (Mendagri, Gubernur), printed on the text or
  cited as a ground, is a relation of its own for phase 3.

## 7. Questions answered

Answered in decision 0037. Question 1 went the other way: the Pembukaan's parts are marked in
the stored text and linked, not only split in the XML. The others as proposed.

1. **How the Pembukaan is split.** Bluebell has no keyword for `recitals`, `citations` or
   `formula`. Either we mark them with Bluebell attributes and rename the elements in
   `akn/build.py`, or we keep the Bluebell text as is and split it only in the XML. Proposed: the
   build step, so the stored text stays readable and diffs stay small.
2. **Notes that are not law text.** Should the site show copy marks and source notes at all? For
   example, a small "catatan sumber" panel under the law, or only in the data. Proposed: in the
   data, and shown only in the "about this text" panel.
3. **A Penjelasan that is not official** (UU 1/1945's later commentary). Proposed: shown, with a
   line saying what it is.
4. **Regional FRBR URIs** for phase 3. Akoma Ntoso puts a subdivision in the country part
   (`/akn/id-jt/…`). Provinces have ISO codes; kabupaten and kota do not. Proposed: `/akn/id-<province
   ISO code>/act/perda/…` for a province, and `/akn/id-<province code>-<kabupaten slug>/act/…`
   below it, settled in phase 3's repository.
5. **Order of work** (section 8): fix the shape on the UU we have first, or start with PP and
   Perpres. Proposed: shape first on UU, then PP and Perpres, so each step is measured on texts
   whose counts we already know.

## 8. Order of work

Each step is one PR. A step is merged when CI's `regression` and `report` jobs and the self-checks
(decision 0026) show no law worse than before.

1. **Decision record** of this plan: decision 0037 (done).
2. **Vocabulary tables** (section 3), read by the existing line rules. Done 2026-12-14:
   `pdf/vocabulary.py` holds L13, L14 and L21's wordings. Every distinct line of the stored texts
   (4,688,960) got the same classes as before.
3. **Notes not law text** (section 4). Furniture is dropped and notes are kept apart, for UU and
   Perppu. Check: word coverage stays, and `missed_heading` and `pasal_gap` do not rise. Done
   2026-12-14 for the notes: rule L27 and S41 (`docs/parser-rules.md`) write BPK's `CATATAN`,
   `Kutipan:`, `Sumber: LN`, a picture Lampiran's menu text and an erratum as `ATTACHMENT Catatan`,
   and the `copy_notes` self-check finds stored texts that still hold them. Page furniture was
   already dropped by `pdf/extract.py`; what older stored texts still hold goes at their reparse.
4. **The Pembukaan split** (recitals, citations, formulas, jabatan) and the preface marks, through the
   build step. Check: the OASIS schema and Mengingat counts against today's. The split is done
   (2026-12-14, `akn/pembukaan.py`): the stored texts carry the parts' names, the build makes
   `formula`, `recitals` and `citations`, and the reader shows them as before. `Mendengar` and
   `Memperhatikan` are heads of their own. The links are done too (`akn/cites.py`): each law and
   `Pasal N` a Menimbang or Mengingat entry names is a `ref` to the Work, and the site links it
   when the law has a page (a UU; not yet the UUD, a Perppu or a PP). The preface marks are done
   (`akn/preface.py`): `docType`, `docNumber` and `docTitle` at build, for every title with a type, a
   number and a year; a `Presiden Republik Indonesia,` run into 172 old titles is the jabatan again.
5. **Quoted structure** in amending and omnibus laws (QUOTE, `mod`), and a Perppu inside a
   Lampiran. Check: `scripts/amendment_report.py` and the count of a host's own pasal. Amending
   laws are done (2026-12-14, parser v26, rule S42): the wording Pasal I quotes is its own
   structure in a QUOTE under the change, Bluebell's `embeddedStructure` in the XML; the reader
   shows it as a `quote`. Measured on the 293 amending laws' stored page texts: own pasal and the
   Penjelasan unchanged in all, words unchanged but for spacing and four `BAGIAN` now a `PART`,
   the 206 that read quoted ayat as Pasal I's own down to 21 (their own Pasal II's ayat, or a
   change numbered `(1)`). Left: omnibus laws, whose quotes stand in their Arabic pasal
   (UU 7/2021, UU 6/2023); `mod` and `quotedStructure` in place of `embeddedStructure`; a
   Perppu inside a Lampiran.
6. **Lampiran placeholders, pictures and tables** (decisions 0024 and the planned tables). Lampiran
   headings are done (2026-12-14, parser v27, rule S43): a Lampiran printed after the closing in a
   form L23 does not read (`LAMPIRAN 1`, `LAMPIRAN A`, `LAMPIRAN UNDANG-UNDANG 1950 No. 12`) is one,
   and a map Lampiran numbered `LAMPIRAN 2` after `LAMPIRAN 1` the next; an attachment keeps its
   Roman number (`Lampiran II`, was `Lampiran Ii`). Measured on the stored page texts of every UU
   and Perppu: 18 laws gain 42 Lampiran that were closing text, no word is lost, no
   self-check gets worse. The site shows every Lampiran on a page of its own, a long one over
   several (`corpus/lampiran.py`, `web/docs/document-pages.md`). A Lampiran the law's body names
   ("tercantum dalam Lampiran Undang-Undang ini") but its text lacks gets a page that says so and
   links the official PDF (`named_lampiran`; 219 UU and Perppu on 2026-12-14, most of them budgets
   of the 1950s); the AKN XML does not carry this placeholder yet. Pictures (decision 0024):
   `lampiran-pictures.yml` measured on 2026-12-14 which Lampiran pages of the 390 UU and Perppu
   with a Lampiran hold one. Worth keeping: 22 laws, 27 pages, all with a text layer: one map
   each for the new regions of 2012–2014 and UU 9/2001, and UU 24/2009's emblem, flag and anthem.
   The rest are not pictures to keep: scanned budget reports, tables drawn in lines, and pages
   whose whole text is a picture. Some copies lost their pictures before us: UU 5/2003's BPK copy
   holds broken-image boxes where its four maps were. `lampiran-pictures.yml` cuts each kept
   picture (the page clipped to its images, WebP at 200 dpi) into R2 under `pictures/`, lists it
   in `data/sources/pictures/` (`hukum_rapih/pictures.py`), and the site shows it on its
   Lampiran page, served at `/gambar/`. Left: `{{IMG}}` in the text for the AKN `img`, and tables.
   Tables, measured by `lampiran-tables.yml` on 2026-12-14 over the 146 UU and Perppu whose
   stored pages show a Lampiran heading: 9,748 of their 11,821 Lampiran pages were read with OCR
   (budget reports above all: UU 60/2024, UU 15/2025, UU 18/2023), where `find_tables` finds
   nothing. On the rest it finds 1,172 tables in 35 laws, 830 of them in UU 1/2021 and 144 in
   UU 23/2014. Its cells need work before they are text as printed: UU 1/2021's lose the space
   between words ("WhollyObtained"), UU 23/2014's grid has empty columns and its lettered items
   run together ("a Penetapan standar . nasional pendidikan . b"), UU 29/2022's PDF holds a poor
   OCR of its own, and a typewriter table drawn with `!` and `_` (UU 17/1947) is not found as one.
   UU 23/2014's tables are done (2026-12-14, parser v28, rules L28 and S44): `lampiran-tables.yml`
   reads a stored file's Lampiran tables (`pdf/tables.py`: its doubled ruling snapped into five
   columns, each cell's lines a paragraph at each list marker, the heading printed over two lines
   one row) into `data/sources/tables/`, the parser reads them as one table per section, over its
   pages, and writes a Bluebell `TABLE`; the Lampiran page shows them as tables. Left: the other
   34 laws, each checked by eye before its tables are kept: `lampiran-tables.yml` with `keep`
   off uploads a law's tables to look at instead of committing them. UU 1/2021 (2026-12-16):
   the Indonesian file (`uu_1_2021_4`) reads 830 page tables whose words keep their spaces; the
   English file (`uu_1_2021_5`, where "WhollyObtained" was seen) shows no Lampiran heading
   `lampiran_start` reads, so it gives none. Its services schedules print four columns without
   rules between them, which `find_tables` reads as one, so a table of one column is left as
   lines; a long table goes on over Lampiran pages with its heading rows on each.
   2026-12-18: the other 36 files read with `keep` off. Kept: UU 11/1951, UU 8/1955, UU 2/1994,
   UU 10/2008, UU 9/2008, UU 35/2009, UU 1/2012, UU 8/2012, UU 12/2014, UU 11/2017, UU 29/2022 and
   UU 7/2023, whose cells read as printed; a heading row repeated on each page is the heading, and a
   page number inside a table's frame is not a row. Left as lines: the typewriter and 1957-58
   budget tables (mostly empty cells, numbers of several rows in one cell), the budget reports
   whose text layer is garbled (UU 7/2017, UU 12/2019, UU 18/2023, UU 60/2024, UU 15/2025), the
   budget laws of 2013-15 whose columns run together (UU 23/2013, UU 14/2015, UU 3/2015), and
   the 2003 files, where no table is read now.
7. **PP and Perpres**: the same parser over the stored texts, measured with the self-checks, then
   imported as records with relations first (decision 0032). Measured 2026-12-23 with
   `scripts/type_report.py` (parser v33, files in name order, not yet a record's `file_order`):
   of 4,744 PP, 4,195 pass every self-check, 20 give no pasal and 3 have no stored text (the files
   that do not open); the most failed checks are word coverage (210), `missed_heading` (131),
   `pasal_gap` (112) and `no_closing_date` (100). Of 2,672 Perpres, 1,984 pass, 14 give no pasal
   and 11 have no stored text; word coverage fails in 598 (all at 0.90 or above), every other
   check in under 35, and 5 make XML the schema refuses (control characters, a heading read in
   the closing).
8. **Penetapan Presiden and other 1959-1966 kinds**: find where they are first (survey 10).
9. **Phase 3**: Perda in their own repository on this shape, after a sample of Perdasus, Perdais
   and provincial Qanun is read.

Steps 2 to 6 change how UU and Perppu are stored. Each is a reparse from the text store on
Actions, with the reparse guard (`_poorer_than_stored`) keeping any text that gets worse.
