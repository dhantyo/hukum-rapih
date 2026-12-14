# 0032 PP and Perpres are the next regulation types

Date: 2026-12-09 · Decided by: Claude, at the operator's request ("do whatever seems right")

## What

- After UU and Perppu, the next types are Peraturan Pemerintah (`pp`) and Peraturan Presiden
  (`perpres`), phase 2 of `docs/BRIEF.md`. Ids follow `docs/NAMING.md` (`pp_35_2021`).
- First comes the work on relations: the rules that find each relation of
  `docs/research-law-relations-2026-12.md` in a PP or Perpres, checked on a sample of their
  texts, before a full import.
- PDFs come from the archive.org copies that `frenicohansen/idn-dharmasastra-archive` maps
  (decision 0029, `docs/sources.md`); the record's metadata (title, dates, status) comes from
  BPK's detail pages, as for UU. The importer already knows both types (`JENIS_ID` in
  `pipeline/src/hukum_rapih/sources/peraturan_bpk.py`).
- TAP MPR(S) come after them. Perda stay in phase 3, in their own data repository as the brief
  plans.

## Why

- **Most links for the work.** A PP says, by pasal, which UU provisions it carries out ("untuk
  melaksanakan ketentuan Pasal …", Lampiran II items 24-25 of UU 12/2011), and our UU texts
  delegate to a lower regulation 3,740 times (research, section 3.E). Delegation is the largest
  group of relations, and a PP or Perpres is the only type that closes it from its own text.
- **They sit right under UU** (UU 12/2011 Pasal 7), so the hierarchy, review by the MA and the
  rules of revocation are the ones already researched.
- **The files are ready**: on 2026-12-09 the archive mapped 2,457 PP files (2,309 regulations)
  and 3,689 Perpres files (2,640 regulations), all checked on archive.org.
- TAP MPR(S) are few (139 reviewed by TAP MPR I/2003) and cited by 312 of our texts, but they
  link mostly upward to the UUD, not to the delegations above. Perda are about 20,000 in the
  archive, need regional ids and a hosting plan of their own.

## What we gave up

- The 312 laws that cite a TAP MPR keep an unlinked citation for longer.
- The archive's PP and Perpres may not be complete: how many PP and Perpres BPK lists is not
  checked yet. Missing ones come from BPK, as for UU.
- About 5,000 more pages on the site. Decision 0019 measured about 4,400 files of the 20,000 the
  free plan allows; the count after adding them is to be measured, not assumed.
