# Upstream sources

What we know about each site we read, and from where it answers. Dated, newest facts win. The code that reads each site is in `pipeline/src/hukum_rapih/sources/`.

## peraturan.bpk.go.id (main source since 2026-11-21)

- Sits behind a Cloudflare managed challenge ("Verify you are human", 403). It is not geo-blocked.
- Scrapling `StealthyFetcher` with a real Chrome under xvfb passes it from GitHub runners (2026-11-21). The `cf_clearance` cookie and the browser's user agent then work in `curl_cffi` for detail pages and PDFs. `sources/bpk_session.py` reuses one clearance per workflow run. Plain Playwright, SeleniumBase UC and Camoufox failed on the same runners.
- Browser tests against Cloudflare are meaningless from the Claude cloud container: its proxy re-terminates TLS, so every browser has a non-Chrome fingerprint.
- Listing pages, page size and the `jenis` codes per regulation type are in `sources/peraturan_bpk.py`. Detail pages give tanggal pengundangan and berlaku, LN/TLN, subjek, Uji Materi, and status with notes.
- BPK's retyped copies of old laws seem to use modern spelling (UU 6/1964 "yang" for "jang", UU 30/1947 "Yogyakarta" for "Jogjakarta"). BPK's UU 19/1997 names SOEHARTO under the State Secretary too, likely a retyping error. Kept as printed, pending a lawyer's review.
- The UUD 1945 is one entry, "UUD 1945 dan Amandemen" (`/Details/101646`), with six PDFs: `UUD45.pdf`, `UUD45_perubahan1.pdf` to `UUD45_perubahan4.pdf` and `UUD45_SatuNaskah.pdf`; it gives no dates (2026-11-28). The UUDS 1950 is UU 7/1950. Keppres 150/1959 (Dekrit Presiden) is `/Details/96516`.
- 2026-11-28, read by `import-bpk uud` and `import-bpk keppres`: `UUD45.pdf` prints no date. Each amendment ends "Ditetapkan di Jakarta / Pada tanggal 19 Oktober 1999" (capital P) and has no "Menetapkan": the MPR's lead-in "mengubah Pasal 5 Ayat (1), Pasal 7, … sehingga selengkapnya menjadi berbunyi sebagai berikut:" is followed by the pasal. A detail page opens without its slug (`/Details/96516`). Unlike the UUD entry, Keppres 150/1959's page gives tanggal and tempat penetapan (5 Juli 1959, Jakarta) and LN 1959/75; its one PDF prints the decree, then the UUD 1945 with its Penjelasan as reprinted in LN 1959/75 under "CATATAN", and BPK's retyping uses modern spelling ("berlakunya", "Juli").
- Status lists ("Mengubah", "Mencabut" …) are whole-law only and typed by hand. They also list the earlier amenders of a chain as amended or revoked (UU 23/2014 "Mencabut" UU 32/2004, UU 8/2005 and UU 12/2008, while its text names UU 32/2004 "sebagaimana telah diubah … terakhir dengan" UU 12/2008), and some pairs no text states (UU 18/1997 to UU 21/1948). A hint only (decision 0025).
- A law's PDF can hold another law. 2026-12-11: UU 9/1990's file (`/Download/35462`, "UU Nomor 9 Tahun 1990.pdf") is UU 8/1990, the Akademi Ilmu Pengetahuan Indonesia, so our record `uu_9_1990` showed that law's text under the title Kepariwisataan. peraturan.go.id's `uu9-1990.pdf` (the dharmasastra archive's copy) is the right law, a poor scan (the text store judges it `bad`). Found when sorting the text store's bad texts. The text store already reads the archive's copy (sha256 `57ce0813…`); on 2026-12-13 UU 8/1990's text was taken off the record and the scan's 29 pages were compared with their pictures, 27 read again and 2 unreadable (decision 0034), so the importer parses the record afresh.
- File names of a law's PDFs follow no pattern ("Hal. 1-150", "(i-409)", "_pjl", "Naskah Resmi", "Lamp. Eng"), and the listing order is not always the reading order (UU 23/1968 lists its lampiran first). See decision 0023.
- BPK has an Android app (`id.go.bpk.jdih.pro`) that may use an API. The APK was never obtained (APKPure blocked from runners, Google Play needs a login).
- A formal KIP request to BPK's PPID is the other route to the files.

## Our own archive.org items (uploaded before 2026-11-24, decision 0014)

- 2026-12-10: all 29 items our records link (`bpk.files[].archive_url`, one item per law,
  `archive.org/download/<id>/…`) are dark: `archive.org/metadata/<id>` gives `is_dark: true`
  and downloads answer 403. The archive below holds the same bytes for those laws.
  `pipeline/tests/regression.yaml` now points to its copies, and `reparse-bpk` reads a law from
  the text store when it holds all of the law's files (decision 0033).

## archive.org copies of BPK's PDFs: `frenicohansen/idn-dharmasastra-archive`

- A GitHub repository (CC0) whose workflow downloads BPK's PDFs, uploads each to archive.org
  (one item per type and year, `peraturan-indonesia-<jenis>-<tahun>`) and commits one mapping
  per PDF, `data/mapping/<jenis>/<tahun>/<id>.yaml`: `id`, `bpk_url`, `bpk_filename`,
  `archive_url`, `sha256` and `bytes` of the copy, `uploaded_at`, `verified_at`; a copy the
  archive repaired before upload has `repaired: true` and BPK's own hash as `bpk_sha256`.
- 2026-11-28: UU and Perppu only. 1,830 of our 2,054 UU files and 64 of our 170 Perppu files
  are in it by sha256; 2,096 of its 2,115 mappings carry `verified_at`. By BPK's URL it maps
  2,052 UU and 66 Perppu files; for the other 222 UU and 2 Perppu files its sha256 is not the one
  we recorded (why was not checked), so the importer takes those from BPK.
- The importer tries a listed copy before BPK and keeps it only when its sha256 is the
  mapping's (decision 0029, `sources/dharmasastra.py`). It reads the repository as one tarball
  from `codeload.github.com`, with no API token. 2026-12-10: a Claude Code cloud session's proxy
  refused `codeload.github.com` (403); GitHub's runners read it.
- 2026-12-10: 539 of its files for the four types are repaired copies (`bpk_sha256`); the Hugging
  Face mirror holds BPK's own file for 462 of them (211 UU, 2 Perppu, 64 PP, 185 Perpres) by
  file name, and 2 of 2 fetched matched `bpk_sha256`. On 4 UU, the PDF's own text was the same
  in the original and the repaired copy; MuPDF reports "No default Layer config" on the originals.
- 2026-12-10: 8,282 files for the four types we import, all PDF: 2,052 UU, 84 Perppu, 2,457 PP,
  3,689 Perpres (about 15.8 GB). Perda also hold `doc`, `docx`, `rtf`, `xls` and `xlsx` files
  and files taken out of archives (`inner_path`). The text store reads the four types (decision
  0033, `text-store.yml`).

## Hugging Face mirror `Azzindani/ID_REG`

- Apache-2.0. About 267,000 regulation PDFs scraped from peraturan.bpk.go.id around April 2025, in zips of about 1,000 PDFs, named with BPK's file names (spaces as `_`).
- Files checked against BPK downloads were byte-identical (3 of 3, 2026-11-21). Single files are read by HTTP range request (`remotezip`), with no Cloudflare.
- The importer falls back to it when a BPK download fails (`data/sources/mirrors/id_reg.json`). Nothing after about April 2025 is in it.
- `Azzindani/ID_REG_Parsed` (one row per pasal, no ayat, lists or Penjelasan) is only useful as a cross-check.

## peraturan.go.id (earlier imports; typed PDFs for OCR'd texts)

- Run by the Direktorat Jenderal Peraturan Perundang-undangan, Kementerian Hukum (not "JDIH Kementerian Hukum").
- Answers only Indonesian IPs, and the block is switched on and off (2026-11-21, check-host.net from 40 locations: only Jakarta answered; it had worked from the US the evening before). `import-peraturan.yml` works only while the site lets other IPs in.
- Reached from GitHub runners through free Indonesian proxies (probe run 46144501940, 2026-11-28, `pipeline/scripts/probe_peraturan_go_id.py`): not directly; 63 of the 228 proxies on ProxyScrape's free list reached it (58 HTTP, 5 SOCKS5; httpx cannot use SOCKS4). Of 20 sampled laws, 12 PDFs came down; 11 have a text layer (1,008 to 1,904 characters a page), among them 8 laws whose BPK text was OCR'd; UU 18/2022's is a scan with none. All 12 have the sha256 recorded on 2026-11-20 and 21. `typed-pdfs.yml` uses this (decision 0030).
- Its PDF links come in several forms (`/files/uu-no-4-tahun-2025.pdf`, `/files/uu15-2016bt.pdf`, `/files/UU_Nomor_18_Tahun_2022.pdf`). The law's page `/id/<jenis>-no-<nomor>-tahun-<tahun>` links all of the law's files in its "Dokumen Peraturan" row; it links other laws by their pages only, not by their PDFs (UU 12/2011's page in the Wayback Machine, 2026-01-20).
- A law is often split into files, and the end of each name says what the file holds (2026-11-28, the 2,084 `/files/uu*` URLs in the Wayback Machine): `uu12-2011bt.pdf` the body (batang tubuh), `uu12-2011pjl.pdf` the Penjelasan, `uu1-2012lamp.pdf` or `uu12-2011lmp1.pdf` a Lampiran and its number, sometimes in capitals (`UU12-2019BT.pdf`). Of the 1,207 laws named `uu<nomor>-<tahun>…` there, 948 have one file named by its year alone, 200 a `bt` and a `pjl`, 16 `bt`, `pjl` and `lamp`, and 20 a file named by its year and a `pjl`. Most laws from 2009 to 2022 are split (2014: all 39). One file alone loses the rest: run 46150453977 read `uu10-2014bt.pdf` alone, 458 words against the 12,137 of the stored text. `typed-pdfs` reads all of them joined (decision 0030).
- Its copies of the shrunken BPK scans (probe run 48966438876, 2026-12-12, `--laws` mode): 16 Perpres whose BPK files are shrunken scans (`perpres_32_2015_6`'s pages are 165 by 272 points) were asked for; 23 of 97 listed proxies reached the site, and 12 PDFs of 9 laws came down. Six are typed (Perpres 13/2012, 179/2014, 45/2011, 70/2014, 87/2011 and 32/2015's `bt`; 1,064 to 2,184 characters a page). Five are sharper scans: Perpres 31/2015 (2,600 px long side), 32/2015's `lamp1` to `lamp3` (1,050 to 1,400 px), 81/2014 (840 px, with some typed pages); 3/2012's `lamp` is smaller (399 px). The site splits a law into other files than BPK does (Perpres 32/2015: `bt` 124 pages, `lamp1` 301, `lamp2` 425, `lamp3` 425, against BPK's files of 275, 245, 219 and 260), and matching page thumbnails found no steady page offset between the two; the one pair checked by eye were different map sheets. So the queued pages of these scans were answered from BPK's own pictures, drawn larger (most are map sheets, answered unreadable), not from these copies.
- Use HTTP/1.1; HTTP/2 got a reset once.
- Gives "01 Januari 1970" as tanggal penetapan for some laws. The importer reads it as unknown.
- About 1,900 of its PDFs were downloaded on 2026-11-20 and 21 without being kept; only their sha256 is in the manifest. BPK's copy is used instead.

## datahukum.com (compared, not imported; 2026-11-27)

- A static compilation of consolidated UU, PP, Perpres, Perma and treaties; it says it is not an official publication, and coverage is patchy (no page for UU 8/2005).
- Refuses automated fetches (403); opens in a browser.
- Its MK ruling text per pasal is word for word BPK's. Its "Riwayat" lists, per amending law, the pasal changed, added and revoked, but skips some amendments (UU 4/2009: no UU 11/2020 or Perppu 2/2022) and files a partial revocation under "Mengubah" (UU 23/2014 on UU 28/2009). Under "Mencabut" it lists only the base law of a chain.

## www.mkri.id (Constitutional Court; list of rulings since 2026-12-20)

- The owner asked for it on 2026-12-20, to find the granted MK rulings BPK's `uji_materi` lacks.
- Sits behind a Cloudflare managed challenge, as BPK does. Scrapling's `StealthySession` (real
  Chrome under xvfb, `solve_cloudflare=True`) passes it from GitHub runners. Unlike BPK, the
  `cf_clearance` cookie was challenged again in `curl_cffi`, and a `page.goto` in the same browser
  got a 403 (2026-12-20); a session that fetches each page, solving again when needed, read all of
  them (probe run 50628320009; now `sources/mk_list.py`).
- `/perkara/persidangan/putusan?jenis=PUU&perPage=100&page=N` lists 100 rulings a page, 2,633 in
  27 pages (2026-12-20). Each comes in the page's Next.js data (`self.__next_f.push` strings) as an
  object that opens `{"jenisnya":"PUU"`: `no_perkara`, `pokok_perkara` (the law tested),
  `amar_putusan` (a short form: "Dikabulkan Sebagian", sometimes a placeholder such as "$2c"),
  `status` (the kind of amar: "Mengabulkan Seluruhnya", "Mengabulkan Sebagian (Ditolak)", …;
  "-" for 30 of the first years' rulings, whose `amar_putusan` then says "Dikabulkan"),
  `date` (read out, with time and +07:00), `supporting_file` (the PDF on `s.mkri.id`) and the
  applicants' names (not kept).
- `s.mkri.id` serves PDFs without the challenge, from the Claude container too. The yearly
  statistics there ("Mahkamah Konstitusi Dalam Angka") count 275 granted PUU cases for 2003 to
  2025; the list has 360 rulings of a granted kind dated in those years (counted differently:
  not checked further).
- 401 granted rulings in all; 224 match no ruling in BPK's lists (by case number and year), 215 of
  them on laws in `data/`. The other 9 test the KUHP, KUHPerdata, KUHD, UU 49 Prp/1960 and UU
  39/1999.

## bphn.go.id (legal aid organisations; 2026-12-28)

- `https://bphn.go.id/layanan/bantuan-hukum/obh` lists the accredited organisations: name, email,
  address, province, accreditation (A, B or C), phone, mobile and fax. 777 on 2026-12-28.
- It answers automated visitors with a Cloudflare "verify you are human" check, which we do not
  get around. To renew the list: open the page, show 100 rows, save each of its pages as text,
  then run `hukum-rapih import-obh <pages> --retrieved YYYY-MM-DD`. Commit `obh.yaml`; upload
  `kontak.yaml`, which git ignores, to `private/bantuan-hukum/kontak.yaml` in the R2 bucket
  `hukum-bersih-corpus` before the deploy (decision 0106).
- A few organisations wrote phone numbers or emails into their address; `obh.yaml` keeps the
  address up to there.
- The saved text separates cells with tabs and wraps lines at 72 columns, also inside a word after
  "-" or "/". Ampersands are escaped twice.
- The page has no speciality and does not say until when an accreditation holds.
- Provinces lag behind: only Papua and Papua Barat of the Papua provinces, and an organisation in
  Tarakan under Kalimantan Timur.

## Law firms' own websites (2026-12-28)

- `data/kantor-hukum/firma.yaml` is written by hand from each firm's own pages (`sources` in its
  entry), not from directories or rankings. `practice_areas` are as printed; `topics` are ours, each
  with the printed area it rests on.
- Office contacts only: a lawyer's own email or mobile is left out. Several sites hide their email
  from automated reading; it stays null.
- Not read: the sites of Hadiputranto, Hadinoto & Partners (429), HBT and Leks&Co (403), and Lubis
  Ganie Surowidjojo, Dentons HPRP, Bahar & Partners and Januar Jahja & Partners (no connection).

## Other hosts (2026-11-20 and 21)

| Host | From a GitHub runner (US) | From the Claude container |
|---|---|---|
| `berkas2.dpr.go.id` | 206 for PDFs | 403 |
| `www.dpr.go.id`, `berkas.dpr.go.id/jdih` | 403 | 403 |
| `jdih.go.id`, `jdih.setkab.go.id` | time out (Indonesian IPs only) | time out |
| `jdih.esdm.go.id` | 301 | |
| `web.archive.org`, `archive.org` | 200 | connection reset |

These came from `probe-sources.yml`, removed 2026-11-24. To re-check, restore it from git history (7f6dcaed).
