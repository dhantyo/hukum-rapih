# 0037 One Akoma Ntoso shape for every regulation, with the Pembukaan marked

Date: 2026-12-14 · Decided by: the operator (answers to the plan's open questions); change by Claude

## What

Every regulation type is stored and published in one shape, as set out in
[plan-one-akn-structure-2026-12.md](../plan-one-akn-structure-2026-12.md). The plan's open
questions are answered as follows.

1. **The Pembukaan is marked, in the stored text.**
   - Each part gets a name in the Bluebell text, with Bluebell's own block attributes, for
     example `BLOCKLIST{name mengingat}`:
     - the opening phrase (`DENGAN RAHMAT TUHAN YANG MAHA ESA`, `BISMILLAHIRRAHMANIRRAHIM` …);
     - the jabatan;
     - Menimbang;
     - Mengingat;
     - Mendengar and Memperhatikan;
     - the approval line;
     - the decision (`MEMUTUSKAN: Menetapkan: …`).
   - `akn/build.py` turns the named blocks into the Akoma Ntoso elements made for them:
     - `formula` for the opening phrase, the approval line and the decision;
     - `recitals` for Menimbang, Mendengar and Memperhatikan;
     - `citations` for Mengingat.
   - Each Mengingat item and each `untuk melaksanakan ketentuan Pasal …` in the Menimbang is a
     reference that links to the regulation, and the pasal, it names. The dasar hukum becomes a
     list of links, not a block of text.
   - The opening phrase is kept as printed, as its own part.
2. **Lines that are not law text.** Page furniture is dropped. Notes about the copy (`SALINAN`,
   `Salinan sesuai dengan aslinya`, `CATATAN`, `Sumber: LN …`, `NOREG …`) are kept in the data,
   apart from the law's structure. The site shows them only in the "about this text" panel.
3. **A Penjelasan that is not the official one** is shown, with a line saying what it is: the
   later commentary in UU 1/1945, a bill's `MEMORI PENJELASAN`, the Penjelasan of a draft.
4. **Regional Akoma Ntoso ids** (phase 3, decision 0032) use the province's ISO 3166-2 code in the
   country part, `/akn/id-<province>/act/perda/…`. Below a province, a kabupaten or kota name is
   added to it. The details are settled in phase 3's repository.
5. **Order of work.** The shape is first built and measured on the UU and Perppu we hold, then
   applied to PP and Perpres (the plan's section 8).

## Why

- **The Pembukaan is the dasar hukum.** It is where a regulation says what it rests on and what it
  carries out. Marked and linked, it shows how laws are connected, which a block of text can't.
- **Akoma Ntoso has the elements already.** The OASIS standard has `formula` for fixed wording
  such as an enacting formula, typed by name, plus `recitals` and `citations`.
- **Others do the same.**
  - The EU's acts lay out their citations ("Having regard to …") and recitals ("Whereas …") as
    parts of their own, as the EU's Akoma Ntoso profile (AKN4EU) models them.
  - UK Acts set the enacting formula apart before the body.
  - Laws.Africa's markup puts the enactment clause at the end of the Preamble, before the Body.
  - The Menimbang and Mengingat follow the same European pattern.
- **Marks rather than a split at build.** Bluebell's attributes (`{name …}`) mark a block without a
  new format. They came out of the existing parser as a named `blockList` in a test of 2026-12-14.
  The stored text stays readable, and the marks are in the data for anyone who reads it, not
  only in the generated XML.

## What we gave up

- **A small change to every stored text.** The stored Bluebell of every law changes once when the
  marks are added: one attribute on a few lines of each law, reparsed from the text store on Actions.
- **A step after Bluebell.** Bluebell has no keyword for `recitals`, `citations` or `formula`, so
  `akn/build.py` renames the marked blocks after parsing. The OASIS schema check in CI covers
  that step.

## Sources

- Akoma Ntoso 1.0, Part 2, elements `preamble`, `formula`, `recitals`:
  https://docs.oasis-open.org/legaldocml/akn-core/v1.0/os/part2-specs/os-part2-specs_xsd_Element_preamble.html
- AKN4EU: https://op.europa.eu/web/eu-vocabularies/akn4eu
- Laws.Africa markup guide, preface and preamble: https://docs.laws.africa/markup-guide/preface-and-preamble
- UK enacting formula: https://erskinemay.parliament.uk/section/4978/enacting-formula
