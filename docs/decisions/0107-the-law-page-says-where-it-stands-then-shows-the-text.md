# 0107 The law page says where the law stands, then shows the text

Date: 2026-12-28 · Decided by: the operator (called the page untidy and accepted this structure); design and change by Claude

Amends [0049](0049-the-strip-chooses-and-the-contents-follow.md) (the ticks), [0050](0050-related-laws-in-the-right-rail.md)
and [0059](0059-three-blocks-each-with-one-job.md) (what the rail holds), [0061](0061-monochrome-with-blue-links.md) (link colour),
[0075](0075-head-blocks-closed-below-rail.md) (closed blocks, the drawer's tab) and
[0093](0093-one-pasal-at-a-time.md) (how a reader gets to one pasal).

## What

- **Title block:** the name, then one status line on every document: "Berlaku · Diundangkan 28 Oktober 2026". The date is the
  promulgation, else the enactment ("Ditetapkan"). A date of another year than the law's is not shown there. A law no longer in
  force keeps its banner (decision 0094).
- **One column, top to bottom, on every width:** what is known of the whole law, then the text. No rail and no list beside the text.
- **The facts stand in the title block,** in line with the name and always visible: the relations ("Mencabut" once with all its
  laws), the dates, Oleh, Pemrakarsa, Topik, empty ones left out. "Dicabut oleh" is left out where the banner names the same laws.
- **The sources are buttons** under them: "Unduh PDF resmi", "Buka di JDIH BPK", "Buka salinan arsip".
- **What to read is a filter that follows the law:** "Semua BAB › Semua pasal" in a bar above the text that stays under the header.
  Choosing BAB II leaves only that BAB on the page, and only its pasal in the second list; choosing Pasal 4 leaves only that pasal.
  A pasal picked by its number sets its BAB. Each choice is an address (`?baca=bab#…`, `/pasal/<n>/`), so back and a copied link
  work, and taking a choice off leads to the pasal being read. One BAB has the bar with the one before and after, as one pasal has
  (decision 0093).
- **There is no separate list of contents:** the list of BAB, with headings and ranges of pasal, is it, and the list of pasal is
  "Ke pasal". The strip of ticks and the tab on the left edge are gone.
- **Text:** no "Batang tubuh" heading or fold. The BAB follow the Pembukaan.
- **A bill** has the same page. Its stages and documents are long lists, so they stay behind one closed line, "Perjalanan dan
  dokumen". Its filter has no pasal, because its pasal have no page.
- **A comparison** keeps its panel beside the text: its list says what changed, and its two columns need the whole width.
- **The notice of the newest text** says only "Teks terbaru": the line of versions above it says which change made it.
- **A merged text has the source and the facts** of the law it belongs to; its PDF is named "Unduh PDF resmi teks asli".
- **Links on a document page** have the ink of the text around them and a thin line under them, not blue.

## Why

"Berlaku" was small and at the far right, or between three closed lines on a phone. Five controls stood before the first BAB, and
three headings with an arrow each before the first sentence. The phone's contents were behind an arrow without a word. UU ITE
and every other amended law showed no source and no date of enactment, which were only on the page of the original text.

A usability expert, a citizen and a lawyer, all three simulated, reviewed the page. No real reader has tested it.

The operator refused four earlier versions of this change: three columns (the parts had no visible relation), two columns with
"Tentang peraturan ini" as a closed line, that line's list as buttons (still not clear), and one column with "Semua", "Per BAB" and
"Per pasal" beside each other: a pasal is a part of a BAB, not another choice than a BAB. A reader
should see one thing to read, and choose how much of it is on the page.

## Not chosen

- "Dicabut sebagian" and MK rulings on parts of a law in the status line: the records have some, the export does not carry them.
- One list with BAB and pasal in it as a tree: 313 pasal in UU 27/2026 make it long, and it does not say what is on the page.

## Cost

- The status line leads with dates from BPK's records, and some are wrong. The check on the year catches only a wrong year.
- The BAB are one click away on a wide screen, where they were always in view.
- With one BAB chosen the browser's find-in-page searches only the BAB shown.
- The facts take two to four lines above the text, more on a phone.
- On a wide screen the room at both sides of the text stays empty: the text is 44rem (was 42rem), and wider lines are harder to read.
