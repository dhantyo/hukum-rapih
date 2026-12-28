# 0106 Everyday topics are topics with a page

Date: 2026-12-28 · Decided by: the operator (asked for the everyday topics on `/topik/` too, chose this form and accepted the
lists of laws "for now"); change by Claude

## What

- The eight boxes of the home page are topics: a file each in `data/topik/` with `everyday`, its place among them
  (`data/topik/README.md`). They were word searches written in the page (decision 0095).
- A file names its laws one by one, the main law first, each amendment after the law it changes. A law's family does not join,
  so an omnibus law that changed many of them (UU 6/2023) is on no list unless a file names it.
- Each has a page, `/topik/<slug>/`: a line that says Hukum Rapih chose the laws and the list is not complete, the laws in the
  order of the file, then a link to BPK's subjects with every law (`subjects`). It has no timeline.
- The heading is "Topik sehari-hari", on the home page and at the top of `/topik/`, above the letters. The A-Z keeps to BPK's
  subjects. The search dialog finds an everyday topic first, also by its `aliases` ("KDRT", "sertifikat", "pesangon").
- A law's page does not list its everyday topics: "Topik" there stays BPK's word on the law.
- `export-corpus` prints a GitHub Actions warning for each listed law that is no longer in force.

## Why

- "Kerja dan PHK" was called a topic but opened a search, which listed one regulation and not UU 27/2026, the new labour law.
- BPK files the law on domestic violence under HAK ASASI MANUSIA, where a reader without legal training does not look.

## Not chosen

- The eight among the letters of the A-Z: names of our own would stand as if BPK had given them, and a reader must know to
  look under K.
- Boxes on `/topik/` that open searches: one word, "topik", for two different things.
- Everyday words written under BPK's names: the reader must still scan 108 of them.

## Cost

- The lists are kept by hand. Nothing adds the law that replaces one of them, or a new amendment of a PP, whose records state no
  relations. The warning only says that a listed law lapsed.
- No lawyer has checked the lists. Two need care: UU 27/2026 Pasal 310 keeps older labour rules only where they do not
  conflict with it, and PP 18/2021 Pasal 103 repeals parts of PP 24/1997. The pages show those rules as "Berlaku".
- The eight stand on two pages.
