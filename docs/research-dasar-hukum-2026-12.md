# Research: the Mengingat (dasar hukum) and its links (2026-12-19)

The owner asked why the UUD is still not linked in every Pembukaan, and whether a law's dasar
hukum can show the hierarchy of laws (for Perda later). This file is the measurement and the
proposed fix. The display is in `docs/plan-law-versions-2026-12.md` (sections 6 and 7).

## 1. What the corpus holds

Measured on the earliest stored text of every UU and Perppu whose Mengingat was found: 2,067
texts. The Mengingat runs from "Mengingat" to "MEMUTUSKAN" or "Menetapkan:", and
`hukum_rapih.akn.cites.refs` was run on it, as `akn/pembukaan.py` does at build.

| What the Mengingat cites | Laws | Era of the citing law |
|---|---|---|
| The UUD 1945, recognised (`/akn/id/act/1945/uud`) | 1,291 | |
| The UUDS 1950, recognised (links to UU 7/1950) | 388 | |
| "Undang-undang Dasar" with no year, or "… Republik Indonesia" | 110 | before 17 Aug 1950 |
| | 5 | 17 Aug 1950 to 5 Jul 1959 |
| | 253 | from 5 Jul 1959 |
| The Konstitusi RIS ("Konstitusi", "Republik Indonesia Serikat") | 7 | 1950 |
| A misread or a variant not yet read | 9 | |
| No constitution | 4 | |

## 2. Why the UUD is not linked

1. **The UUD 1945 has no page.** `SITE_TYPES` in `pipeline/src/hukum_rapih/corpus/regulations.py`
   holds `uu` and `perppu` only, and a link to a regulation without a page is dropped
   (`corpus/reader_text.py`). So the 1,291 citations the parser does recognise reach the site as
   plain text: the built page data of UU 4/2009 has no link for "Undang-Undang Dasar Negara
   Republik Indonesia Tahun 1945". `docs/open-items.md` already says the UUD gets a link "when
   the site shows it" (decision 0027). The UUDS links work, because UU 7/1950 has a page.
2. **The constitution is often named without a year.** `LAW_RE` in `akn/cites.py` needs "45"
   after "Undang-Undang Dasar", so 368 laws are missed. Most are the Perppu of 1959 to 1962
   ("Undang-undang Dasar") and the laws of 1945 to 1950 ("Undang-undang Dasar dan Maklumat Wakil
   Presiden … No. X").
3. **Printed variants of "Sementara":** "Sementera" (UU 22/1957, UU 9/1957), "Se-mentara"
   (UU 6/1954) and "Dasar. Sementara" (UU 3/1953). The text stays as printed; only the parser
   learns to read these.
4. **The Konstitusi RIS** is not imported (decision 0027), so its 7 citations have nothing to
   link to.

## 3. The fix (pipeline, nothing in `web/` rewrites text)

1. **Give the UUD 1945 a page.** Add `uud` (and `uud-perubahan`) to the types that get one. The
   id breaks the `<jenis>_<nomor>_<tahun>` pattern (decision 0027), so the path rule in
   `corpus/laws.py` (`LAW_PATH`) and the web's paths need a case for it, such as `/uud/1945/`.
   This alone links 1,291 laws. Done in decision 0063 (2026-12-19): 1,255 UU and 53 Perppu pages
   now link to `/uud/1945/`. Fixes 2 to 5 are not built.
2. **Read a constitution named without a year by the citing law's date.** Before UU 7/1950
   took effect (17 Aug 1950, its `tanggal_berlaku`) and from the decree of 5 Jul 1959
   (`keppres_150_1959`), the constitution was the UUD 1945; in between it was the UUDS. Both
   dates are in the records. This links 368 more laws. One check found the rule right: UU 10/1950
   (4 Jul 1950) cites "Undang-Undang Dasar, Maklumat Wakil Presiden tanggal 6 Oktober 1945 No. X
   dan Undang-Undang No. 22 Tahun 1948", which are the Republic's own laws. The 110 laws from
   before 17 Aug 1950 are to be checked one by one when this is built, because the Konstitusi
   RIS was also in force for part of that time (laws of the RIS name it "Konstitusi").
3. **Read the variants** in section 2, item 3.
4. **Link to the text in force that day.** UU 11/1967 cites Pasal 5 and Pasal 33 of the UUD
   1945 as it stood in 1967. Pasal 5 ayat (1) was changed by the First Amendment in 1999, so a
   link to today's text points at different words. The link should open the UUD's version in
   force on the citing law's date. The UUD's history dates its first two amendments by year only
   (`date_basis: year` in `uud_1945.yaml`), so laws made in 1999 and 2000 cannot be placed until
   the pipeline reads those two dates from the amendments' own texts.
5. **Keep the Mengingat as a relation.** Today the citations exist only in the AKN build. Stored
   in `relationships` (for example `based_on: [{id, pasal}]`, written by `relations.py` with the
   others), they can be drawn on a tag's timeline (plan section 6), and a law's page can say when
   a law it rests on has since been revoked.

## 4. Dasar hukum as the hierarchy

UU 12/2011 Pasal 7 ayat (1) gives the "jenis dan hierarki": UUD 1945, Ketetapan MPR,
UU/Perppu, Peraturan Pemerintah, Peraturan Presiden, Perda Provinsi, Perda Kabupaten/Kota. A
Mengingat names laws of the same or a higher level. So the hierarchy needs no tags: each level
is a band of the timeline, and each Mengingat entry is a line up from a law to the text it
rests on, at the date it was made.

For the Perda case: opening "Minerba" narrowed to one kabupaten would draw that region's Perda
in full in the bottom band, and, paler, the UU, PP and UUD versions their Mengingat cite. That
is the "other levels less bold" the owner described, and it comes from the texts themselves.
Perda are not in the corpus (`docs/BRIEF.md`), so this waits for them.
