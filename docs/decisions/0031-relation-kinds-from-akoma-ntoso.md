# 0031 Relation kinds are Akoma Ntoso's modification types

Date: 2026-12-09 · Decided by: the operator; change by Claude

## What

- Every relation between regulations is named by an Akoma Ntoso 3.0 modification group and type,
  as the OASIS XSD lists them (`textualMod`, `meaningMod`, `scopeMod`, `forceMod`, `efficacyMod`,
  `legalSystemMod`, each with its types; `docs/research-law-relations-2026-12.md`, section 5).
  No kind of our own is added where an AKN type fits.
- An Indonesian case that one AKN type covers several ways gets a `subtype`, never a new kind:
  revocation (`textualMod` repeal) with subtype `ditarik_kembali` (withdrawn before force),
  `sebagian` (some pasal) or `lapsed` (with its base law, decision 0025).
- A relation carries the fields of section 2 of that research: kind, source and target (law and,
  where known, the provision or phrase), effective date, condition, duration or deadline, scope,
  evidence and confidence. A status ("dicabut", "berlaku sebagian") is computed from the
  relations for a date; it is not a relation and not stored as one.
- The site shows Indonesian labels; the labels live in one table, not in the record.
- The current `relationships` keys (`Relationships` in `pipeline/src/hukum_rapih/records.py`) map
  onto these kinds, and are replaced when the relations step of the build order is done
  (`docs/research-mk-relations-2026-11.md`, "Build order", step 5). The schema changes in
  `records.py` first.

| Key today | Kind |
|---|---|
| `amends` / `amended_by` | `textualMod` substitution, insertion or repeal, one per change in `changes` |
| `revokes` / `revoked_by` | `textualMod` repeal on the whole work |
| `enacts` / `enacted_by` | `legalSystemMod` conversion (a Perppu made into a UU) |
| `reinstates` / `reinstated_by` | `forceMod` reEnactment |
| `ends` / `ended_by` | `forceMod` endOfEnactment |

## Why

Section 3 of the research lists about 60 kinds of relation. AKN's types cover all but two
("spent" and doctrine, which are not relations a text states), already carry source,
destination, condition and dates, and are what the AKN export writes (decision 0021). Naming
our data the same way means the export is a copy, not a translation, and nobody invents a
vocabulary that only this project understands. ELI is coarser (no delegation, conversion or
unconstitutionality) and stays a possible linked-data export.

## What we gave up

- AKN's names are Italian-school legal English ("prorogationOfForce", "endOfEnactment"), not
  Indonesian. Contributors read them through the label table.
- Where AKN is vaguer than Indonesian law (a Perppu's rejection and a law's revocation are both
  an end of force), the difference lives in `subtype` and the source law's kind, not the kind.
- Whether to show a status per pasal or only per law is left open until the relations are mapped
  (`docs/open-items.md`).
