# 0031 One page per law, its versions on one strip

Date: 2026-12-09 · Decided by: the operator; change by Claude

## What

- A law has one address, `/uu/<nomor>/<tahun>/`. When the law is the base of a collection with a
  merged text, that address shows the newest merged text; `asli/` under it shows the law's own
  text and `<yyyy-mm-dd>/` a dated merged version (`lawVersion` in `web/src/lib/schemas.ts`,
  routes `/uu/:nomor/:tahun` and `/uu/:nomor/:tahun/:versi` in `web/src/router.tsx`). Any other
  law, an amending law included, shows its own text at its address.
- The `/koleksi/`, `/koleksi/<slug>/` and `/koleksi/<slug>/<date>/` pages are gone, with no
  redirect: an old link gives a 404. Records still carry `/koleksi/...` links; the web maps them
  to the base law's address when it renders them (`lawAddress` in `web/src/lib/paths.ts`), and a
  collection search hit links to its base law. `/koleksi/<slug>/perubahan.json`, the comparer's
  data, stays.
- Every document page (law, merged version, bill) has the same head: short name and full title,
  one status line in plain words (`web/src/components/status-row.tsx`: "Berlaku · diubah 2016,
  2024", "Dicabut oleh …", "Dibahas di DPR", "Disahkan"), and a strip of its versions on one time
  axis (`web/src/components/version-strip.tsx`), the only place the word "versi" appears. A filled
  dot has text, a hollow one is known but has none here, the one in the accent ink is on screen; "Bandingkan"
  opens the comparer. "Koleksi" is no longer a word on the site.
- Removed with it: the banners above the text (`law-banners.tsx`, the long merged-text box), the
  "diubah N×" counts, the side panel's version list and the collection timeline page. A merged
  text keeps a small "disusun otomatis" tag in its status line and a "Belum lengkap" note when
  its merge is incomplete.

## Why

A reader looking for UU ITE wants the law as it stands, at the address people cite. The old site
split it over a law page with the 2008 text and a collection page with the merged text, and
explained the split in banners. A persona panel (citizen, journalist, law student, practitioner)
and the sites it was compared with (legislation.gov.uk, Légifrance, e-Gov Japan, congress.gov)
all put one document at one address with its versions on a timeline.

## Not chosen

- Redirects from the old `/koleksi/` addresses: the operator chose to let old links 404.
- Picking two dots to compare: each dot is a link, and one "Bandingkan" button opens the existing
  comparer.
