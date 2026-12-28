# 0088 A law no longer in force says so first, and ranks after the ones that are

Date: 2026-12-26 · Decided by the operator; change by Claude

Amends [0061](0061-monochrome-with-blue-links.md) (one exception to the palette), [0059](0059-three-blocks-each-with-one-job.md) (where the state stands) and [0060](0060-version-notice-bar.md) (its words).

## What

- A law whose status is `dicabut` or `tidak_berlaku` (`isGone`, `lib/labels.ts`) has a banner at the end of its title block (`GoneBanner`): the state, what ended it, each law that repealed it a link. It takes the place of the status line, on the reading page and on the comparison.
- The banner is a muted red (`goneBackground`, `goneText`, `goneLine`), with the words, so the meaning does not rest on colour. (Until 2026-12-28 it had an icon and a button to each repealing law; the operator asked for the plain line with its links.) The status badge of such a law in a list takes the same ink. Nothing else uses these colours.
- The newest text of such a law is its "Teks terakhir", never "Teks terbaru".
- In a search, laws in force come before those that are not. A law with every word as typed comes before one found through a typo. A citation ("uu 13/2003") names one law, so it is not reordered.
- The "Dikenal sebagai" group is gone. A law found by its common name or alias leads the list of laws, under the page's filters.
- When no record has every word of a query, the full-text search shows those that have some of them, and says so.

## Why

UU 13/2003 was repealed by UU 27/2026, but its page said "Teks terbaru" in bold above the text and its state in small grey type, beside the text on a wide screen. A search for "uu ketenagakerjan" listed it above the law in force. "dipecat tanpa pesangon" found nothing.

## What we gave up

- A strictly monochrome page: one state now has a colour.
- The list of a named law's amendments in the search results. The law's own page has it (the version strip), and an amending law's row says what it amends.
