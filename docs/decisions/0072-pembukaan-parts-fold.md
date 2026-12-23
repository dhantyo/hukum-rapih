# 0072 The Pembukaan's parts fold, each under its printed head

Date: 2026-12-20 · Decided by the owner; change by Claude

The Pembukaan was shown as flat lines: "Menimbang:", its points, "Mengingat: …", "MEMUTUSKAN:",
"Menetapkan: …". The Batang tubuh folds by BAB and pasal; the Pembukaan did not, and in older
laws the decisions under MEMUTUSKAN ran into one paragraph ("MEMUTUSKAN: Mencabut: 1. …; 2. …").

## What

- **Each part with a printed head is one node of the reader text**, its head as printed for a
  `heading` (Menimbang, Mengingat, Mendengar, Memperhatikan, Dengan Persetujuan Bersama,
  MEMUTUSKAN), its text under it. The node's tag is the part's Akoma Ntoso element (`recitals`,
  `citations`, `formula`), named in the stored text since decision 0037. A part with no head (the
  formula "DENGAN RAHMAT …", the jabatan) stays its paragraphs. Written by the export
  (`pipeline/src/hukum_rapih/corpus/preamble_parts.py`), not the web (decision 0040).
- **Each decision under MEMUTUSKAN is a point of its own** (`block` with a `heading`): the verb as
  printed, with a number or "Dengan" before it ("Menetapkan", "Mencabut", "I. Mentjabut",
  "Dengan mencabut"), its text under it. The verbs are `DECISION_HEADS` in `pdf/vocabulary.py`.
  A run of numbered entries in its text ("1. …; 2. …", "a. … b. …") is cut into a list at each
  next number, and each entry keeps the links in its words.
- **The site folds each part like a pasal** (`PreamblePart` in `web/src/components/preamble-part.tsx`),
  with its first words beside the heading while closed, and draws a decision as a heading with
  its text indented under it (`DecisionPoint`).
- Words are not changed: a head and its colon leave the paragraph they opened, and entries are cut
  where a number starts; the stored text and the AKN XML stay as they were.

## What we gave up

- A decision run into the text of another ("… Kedua: Menetapkan …") stays in that text, unless it
  has the next Roman number ("I. Mencabut: … II. Menetapkan: …", 2026-12-23: UU 1/1962): then it is
  cut off as a point of its own.
- A text whose parts are not named (a Pembukaan with no head, as the UUD 1945's) shows its
  paragraphs as before.
