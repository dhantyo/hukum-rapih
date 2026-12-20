# 0071 MK rulings BPK lacks come from MK's own list

Date: 2026-12-20 · Decided by the owner; change by Claude

BPK lists 173 MK rulings on 124 laws (decision 0028). MK's own list of PUU rulings
(www.mkri.id, `docs/sources.md`) has 401 granted ones on 2026-12-20 ("Mengabulkan …"); 224 of them
are on no BPK page. The owner asked for MK's site and for all of them to be imported.

## What

- **Granted rulings only**: a kind of amar "Mengabulkan …", or, for the first years' rulings MK
  gives no kind ("-"), an amar "Dikabulkan …". Rejected, inadmissible, withdrawn and interim
  rulings change no law.
- **Added to the law they test**: the first law the ruling's "pokok perkara" names that is in
  `data/`. The laws named after it amend or enact it ("… sebagaimana telah diubah dengan …").
  A KUHP ruling goes on `uu_1_1946`, as BPK files them (0028); a "UU Nomor 49 Prp Tahun 1960" on
  its Perppu id. A ruling any law already lists, by case number and year, is not added.
- **What is kept**: MK's number, its PDF on s.mkri.id, the day it was read out (MK's list),
  `amar: null` and `sumber: mk`. MK's short amar ("Dikabulkan Sebagian") is not kept; the
  court's own words are read from the PDF into `mengadili` (0070), and a whole-law part is read
  from them where BPK gives no amar.
- **BPK stays the main source**: when BPK is read again, a ruling from MK's list is kept until
  BPK lists the same ruling, whose entry then replaces it.
- **How**: `hukum-rapih mk-rulings` (`sources/mk_list.py`), in `ruling-dates.yml` with
  `mk_list`, on GitHub Actions. Scrapling's `StealthySession` passes MK's Cloudflare check one
  page at a time; BPK's way, the clearance in `curl_cffi`, was challenged again.

## What we gave up

- Rulings on the KUHPerdata and the KUHD (3 on 2026-12-20): neither is in `data/`.
- A ruling whose "pokok perkara" names the wrong law first is filed under it, as MK lists it.
- The applicants' names on MK's list are not read.
