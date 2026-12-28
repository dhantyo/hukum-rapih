# Design

Hukum Rapih is a public service: Indonesian law as clean, readable text, and draft bills (RUU)
with every version and what changed. It should feel like a calm, trustworthy reference work:
closer to a well-made official gazette than to a startup. Indonesian first.

Direction taken from legislation.gov.uk, Fedlex (Switzerland), the GOV.UK design system and
La Fabrique de la Loi (looked at 2026-11-21): metadata panel beside the text, breadcrumbs,
version timeline, table of contents, prominent search, one link color. The look is monochrome with blue links (see Color). Not copied: no logos, crests or brand assets of those sites.

Tokens live in `web/src/styles/tokens.stylex.ts` as literal StyleX tokens; components use the names, never raw values.

## Color

Monochrome, with one colour for links ([decision 0061](docs/decisions/0061-monochrome-with-blue-links.md)).
The palette is one set of tokens, `color` in `web/src/styles/tokens.stylex.ts`, each a
`light-dark()` pair; that file holds every value, this section holds the rules.

- **Neutral greys, no tint.** The page is white (`background`), with a light grey for panels and
  table heads (`backgroundSubtle`). Dark mode is a near-black grey with light grey text, never pure
  black.
- **Soft black, not black.** Body text is a near-black grey (`text`), about 15:1 on white, never
  #000. Meta and captions use `textMuted`, at least 4.5:1 on both grounds.
- **Blue only for links** (`accent`): link text, and the focus ring of anything that takes focus.
  The current place (navigation, the BAB being read, the version on screen, a chosen setting) is
  marked in the ink with a rule, a filled dot or weight, never in blue: blue always means "you can
  follow this". The other way round too: a link in a text or a list is blue; only what looks like a
  button (a border or a fill), the header, the tabs of the kinds of law and the breadcrumbs are not.
- **Rules are hairlines.** `line` for separators, `lineStrong` for the edge of a control (3:1
  against the ground, WCAG 1.4.11). Nothing is boxed, filled or shadowed to separate it.
- **Any other status is a word, in grey.** `ok`, `warn` and `gone` are greys (`gone` the muted one); the
  word (berlaku, diubah) carries the meaning.
- **The one exception: comparison marks** keep their soft tints (`insBackground`/`insText`,
  `delBackground`/`delText`, `modBackground`/`modText`), because inserted, deleted and reworded
  text must be told apart at a glance; their text stays above 7:1 on its tint. Deleted also means
  struck through, so the meaning never rests on colour alone. Nothing else uses these tints.
- **A law no longer in force** has a muted red (`goneBackground`, `goneText`, `goneLine`): its
  banner, and its badge in a list, always with the word (decision 0094). Nothing else
  uses it.
- **Never:** saturated fills, gradients, a second accent. A new colour is a token with a role here
  first; a component never writes a colour.
- `scrim` dims the page behind the phone drawer and dialogs.

## Typography

- **Public Sans** (variable): interface, headings, navigation, metadata. A public, open
  government typeface.
- **Source Serif 4** (variable): the legal text itself (pasal, ayat, penjelasan), so the law
  reads like a document and the interface like a tool.
- The law-text face is **Atkinson Hyperlegible Next** by default. Readers can change it in the
  settings popover (`web/src/components/reading-settings.tsx`, stored in their browser, one
  `hb-font` choice): Source Serif 4, Literata, Public Sans, Atkinson Hyperlegible Next; size
  normal or large. Components keep using `--font-law` / `--fs-law`, which the choice
  overrides.
- The table of contents shows the number and heading as printed ("BAB I", "KETENTUAN UMUM");
  it is navigation, not the law text.

| Token | Size / line height | Use |
|---|---|---|
| `--fs-xs` | 13px / 1.4 | badges, fine print |
| `--fs-sm` | 14.5px / 1.5 | metadata, captions, panels |
| `--fs-base` | 16px / 1.6 | interface text |
| `--fs-law` | 17.5px / 1.65 | legal text (serif), measure ≤ 70ch |
| `--fs-md` | 17.5px | sub-headings in law text (Bagian, Penjelasan's "Umum") |
| `--fs-lg` | 20px / 1.4 | section headings (h2) |
| `--fs-xl` | 26px / 1.25 | page titles on small screens, a bill's name in its banner |
| `--fs-2xl` | 32px / 1.2 | page titles (h1) |

Weights: 400 text, 600 headings, labels and `<strong>`, 500 only for the main navigation,
700 only for the site name (`--fs-lg`).

Hierarchy, checked against the rendered pages (2026-11-21): interface pages use page title
`--fs-2xl` · section heading `--fs-lg` · item title (law rows, cards) `--fs-base`/`--fs-md`
600 · text `--fs-base` · meta `--fs-sm` · labels `--fs-xs`. Law text has its own scale,
anchored on the text (see "Law text").

## Spacing and layout

4px base: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32, `--s-7` 48,
`--s-8` 64; `--s-0` 2 only for the vertical padding of pills. `--tap` 44px: minimum size of
anything tapped: buttons, text fields and the gear are all `--tap` high (`styles/button.ts`, `styles/field.ts`), and a quiet link beside them gets its 44px hit area from padding that a negative margin takes back, so nothing moves. Rows of a dense reader (the pasal cells and rows of the contents, the fold headings of the text) are exempt (decided 2026-12-15), because a taller row would change the text's spacing; the breadcrumbs, which sit alone in their row, get their 44px from a pseudo-element. The header, the page and the footer share one width on every page (`page.width` in `web/src/styles/page.ts`): `--page`, 84rem, from 1344px (`media.shell`), 64rem (`--reading`) below it. A document page is three columns on that width: side panel 17rem, gutter 3rem, text 42rem, gutter 3rem, right rail 17rem (`--rail`), so the header's controls, the title block, the panel, the text and the rail end on the same two edges and the text sits in the middle of the window (2026-12-15: the earlier 64rem document page next to a 100rem comparison moved the brand 360px at 2560px when a comparison opened; one 100rem page leaned left with a third of the window empty). The same width holds a comparison: the panel and the text's left edge stay, and the two columns spread over the text and the rail (about 29rem each, the minimum is `pairColumns`). From 1920px the root font size is 112.5% and from 2560px 125% (`media.wide`, `media.ultrawide`), so every rem size, the page and the columns grow together as one design. Reading column 42rem (about 70 characters of the 17.5px law text, the upper end of the readable 60 to 75; never widened, the extra width goes to the rail and the margins); the gutter between panel and text is 3rem (`--gutter`, the only space between them); hanging numbers 2.4rem (`--hang`, 1.9rem `--hang-sm` on phones). Phone gutter 16px.

Document pages (decision 0046): one page (`web/src/components/document-page.tsx`) for a law's own
text, a merged text, a bill and a bill's document: breadcrumbs, title block, then two columns: side
panel (the table of contents, or what changed in a comparison; sticky) and the text
(`web/src/components/doc-layout.tsx`). On wide screens the
panel is a fixed 17rem column that is always shown (not resizable, not hideable), so the text
sits in the same place for everyone. The title block spans the whole page width. The status line and the
version strip with its "Bandingkan" button live in the right rail (`--rail`, from 1344px, on a page that
shows a document to read): sticky under the header like the panel, level with the panel's first line, the
strip running down it one version to a line (each 44px high), then what surrounds the text
(decision 0050): the facts, and for a bill its stages and documents. The rail sticks only while it fits the
window, else it scrolls with the page. On a comparison and below 1344px they sit above the text instead,
the strip across, and each block is one closed line that opens it. Nothing in
the panel ends before the panel does: its scrollbar sits in the gutter. The text of a contents row and
the grid of its pasal share one left edge. Up to 960px (and, on a page that compares versions,
up to 1343px) the panel is a
drawer from the left over the text (`--scrim` behind it), opened from a chevron tab on the
left edge (`size.tab` wide, inside the page's side padding, so the text keeps the header's edges; its touch
target is 24px wide and 88px high, because a wider one takes the taps on the start of a heading): tap it, or pull it right and the drawer follows the
finger; push the drawer left to close. Past a third of its width or a flick it opens / closes,
otherwise it goes back. Escape, the scrim or a link also close it; the page behind is inert.

The site header follows the scroll. At the top of the page it sits in its place and scrolls away
with the page. Further down, the first step down slides it away and the first step up slides it
back in whole (0.24s ease-out), however small the step: one motion each way, never a header
half shown by the scroll and then snapped. (The retired Astro site brought
it back by the distance scrolled and settled a half-shown header after 140ms; a short wheel step
showed it half, then full.) Script only switches its mode; the browser runs the slide. It stays while the settings popover is open or focus is in it, and tucks away
after a jump within the page. Sticky things below it (side panel, comparison bar) sit at
`--header-shown`: its height while pinned, else 0.

## Shape and depth

Square corners (`size.radius` and `size.radiusMd` are 0). No shadows and no filled cards but a bill's banner on the home page:
borders and space do the separating; floating things (popovers, tooltips, the phone drawer) are
a paper surface with a `lineStrong` edge. A notice is one line with a thin rule on its start edge.

## Components

- **Header** (decision 0098): the site name, the search, then the sections (Peraturan · Topik · Tentang) and the gear at
  the page's right edge. The search is 34rem wide at most and has the same space on both sides at every width; on a
  document page of three columns that puts its left edge on the text's. One row down to 641px; on a phone the name
  and the search, then the sections and the gear. The search
  is the header's only outlined control. It is a button ("Cari UU, pasal, atau kata kunci…", shorter on a phone, with ⌘K or Ctrl+K) that opens the search
  dialog (decision 0097) in its own place and at its own width, dimmed behind; the dialog fills a phone's screen. Until the reader types (decision 0103), it lists the last five
  things opened from it (decision 0102), each with a clock and, at the right, an icon that opens it in a new tab; then
  "Semua peraturan" and "Semua topik", each with an arrow. With no history an empty state stands in its place: a clock,
  "Belum ada pencarian", and one sentence on what to type. It is
  the one search of the whole site (the Peraturan list has its own column filters), in the same place on every page. On a results page it shows the words searched
  for, and opening it lets the reader change them.
- **Home page** (`web/src/routes/home.tsx`, decision 0095): one line that says what the reader can find, then three
  sections, low enough to show together in a laptop's window (about 1440 by 790px):
  - The bills in progress, each a slim strip over the whole window, attached under the header and above the headline
    (`web/src/components/bill-strip.tsx`); all of it is the link, and it scrolls away with the page. It has the page's colours turned round (the ink as its ground, `textMutedOnInk` for its facts) and one
    line (two on a phone): the filled badge "Baru", the bill's name, its last stage and the date. Its full
    title, which repeats the name, and its versions are on its page. Left out when there is no bill. It is the only filled block of the site.
  - "Topik sehari-hari", the eight everyday topics (decision 0106), each with its number of laws and a link to its page.
  - "Peraturan terbaru", the four laws last enacted by date, with what each amends or repeals.
  Topics and laws are the same outlined boxes on the same four columns (`web/src/styles/card.ts`): an icon and a name in
  the ink, facts in grey under it, the whole box one link; a law's title in its box is a blue, underlined link. A title longer than four lines ends in "…"; the law's page has
  it in full. A
  section that shows only a part has a link with an arrow at the right end of its heading ("Semua topik", "Semua
  peraturan"). No box has an arrow at rest: under the pointer and on
  keyboard focus a small chevron shows in its lower right corner, halfway down in the strip (`web/src/components/card-chevron.tsx`). On a touch screen the strip always shows it, since
  nothing else there says it is a link; the boxes show none.
- **Results page** (`web/src/routes/peraturan.tsx`): the heading names the search (`Hasil untuk "…"`), with
  "Hapus pencarian" after it, which keeps the filters. Without a search the page is the Peraturan list.
- **Peraturan list** (decision 0100): the kinds of law in a row of links, each with its count under the other
  filters (no counts during a search). Above them, on the title's line, stand the count with the order and, at the right
  end, "Hapus filter" while any is set and Tahun. Over the columns stand their names and a search for each (decision 0104): "Cari nomor…", "Cari judul…" and the
  status picker, their text in line with the rows'. On a phone the title's field has its own line. A search by words has no
  such fields, and Status stands beside Tahun. The laws stand newest first, with no headings for the years; search results are ranked. Search results
  have the width and the columns of the list; only the lines of text in _Teks lengkap_ stop at 60rem.
  The list scrolls in a box as high as the window leaves, so the filters, the laws and the page links, centred under them, are in view together
  (decision 0101). On a tablet, a phone or a low window the page scrolls instead. The
  kinds of law stay under the header at every width, unless the window is too low for them.
- **Breadcrumbs** (`web/src/components/breadcrumbs.tsx`, decision 0099): first on every page but the home page and the
  error pages, always from "Beranda" down to the page itself. The pages above are muted links; the page itself is text in
  the text colour. `›` separates them and stays at the end of a line that wraps.
- **Footer** (`web/src/components/site-footer.tsx`, decision 0105): what the site is, with "PDF resminya yang berlaku. Ini
  bukan nasihat hukum." on its own line in the ink; the main kinds of law; the project, with "Laporkan kesalahan teks".
  Its links are blue and underlined, and a link to another site has the new-tab icon. Below 960px the text stands over the two lists.
- **Status badge**: small square tag, colored text and border, no fill (berlaku/diubah/dicabut;
  Resmi/Arsip/Media/Belum ditemukan).
- **Status row** (`web/src/components/status-row.tsx`, every document page, under the title): one line in plain words: "Berlaku", "Berlaku · diubah 2016, 2024", "Dibahas di DPR", "Disahkan". A merged text adds a small "disusun otomatis" tag. "belum lengkap" is one short note naming what is missing.
- **Banner of a law no longer in force** (`web/src/components/gone-banner.tsx`, decision 0094): last in the title block, in place of the status row: one line, "Tidak berlaku · dicabut oleh UU 27/2026" (or "dibatalkan oleh Putusan MK …", decision 0079), each law and ruling a link, on the muted red. No icon and no button. The only banner box.
- **Version strip** (`web/src/components/version-strip.tsx`, decision 0038): the only place "versi" appears. Dated dots on one time axis: a law's asli text and each amendment, a bill's drafts. The dot on screen is filled in the ink with a ring; a hollow dot has no text here (a known amendment or draft we lack); one "Bandingkan" button compares the version being read with the original (none on the original; decision 0057). In a comparison the strip only marks the two compared versions and links nowhere; the pair is chosen in the column headers. Data: each record's `history` (decision 0010).
- **A bill's page** (decision 0046): `/ruu/<slug>/` shows the text of the bill's newest document, as a
  law's address shows its latest text. The stages ("Perjalanan") and the documents with where each came
  from ("Dokumen dan versi") are in the right rail, under the strip, with the facts;
  `/ruu/<slug>/<document>/` is the page of one document, its provenance under the title. A bill with no
  document text lists its stages and documents in the page.
- **One address per law** (decision 0038): `/<jenis>/<nomor>/<tahun>/` (only `uu` has pages so far) opens the merged current text of a law that has amendments, `/asli/` the text as enacted, `/<date>/` a dated version. There is no Koleksi section. The merged text is the same reading view as any law page, built automatically and never an official consolidation; under each changed pasal "Diubah oleh / Disisipkan oleh / Dihapus oleh UU n/yyyy", and a change whose wording could not be read keeps the previous text and says so (`backgroundSubtle` tint).
- **Jump target**: the pasal a link jumped to gets `backgroundSubtle`, which fades out after about two
  seconds (it marks where you landed; it is not a selection).
- **One pasal** (`web/src/components/pasal-reader.tsx`, decision 0093): the title is the pasal ("Pasal 27"), with the law
  above it and the BAB and Bagian it stands under below it; then its text and its Penjelasan. The bar with the pasal
  before and after (`pasal-pager.tsx`) stays at the bottom of the window whatever the length of the pasal, so the
  buttons do not move while a reader steps through; each names the pasal it opens, with "6 dari 236" between them. At
  either end the button is disabled, not gone. Left and right arrow keys do the same. No swipe: on a phone it is the
  browser's "back", and wide tables scroll sideways. On the whole text each pasal's heading is a blue link to its page;
  the rest of the row folds.
- **Fact list** (right rail, under the version strip; decision 0050): label above value, `--fs-sm`; a
  block is a muted heading over its content, and where there is no rail one quiet full-width button with its chevron at the right end
  that opens it. An amending law is named once: on the strip its name is a link to the law, and the
  list leaves it out.
- **Table of contents** (decision 0049): one dense row per BAB: its label and pasal range on a line, its
  heading under it (two lines at most, whole when it is the BAB being read); the BAB being read is marked
  with an ink left border and semibold text and opens to a grid of its pasal numbers (no pasal is marked: decision 0053); laws without BAB show the grid of all pasal. Above the rows a strip of one tick per
  BAB, as wide as its pasal are many, shows the law's shape and where the reader is (a link to each BAB,
  out of the tab order, hidden from screen readers; the rows are the accessible list). The list follows the
  reader down the page (`lib/reading-place.ts`). A "Ke pasal" box lists the pasal whose number starts with
  what is typed; picking one jumps to `#pasal-<n>`. Where the panel is in the drawer (below 960px, and
  below 1344px when comparing) a line above the text names the BAB being read and opens the drawer.
- **Law text**: hanging numbers for ayat/huruf/angka; one look
  ([decision 0048](docs/decisions/0048-one-reading-look.md)): headings left-aligned in the
  interface font, one token step per level, anchored on the text (17.5px; phones one step smaller):

  | Level | Desktop | Phone | vs text |
  |---|---|---|---|
  | BAB (rule above, number muted) | `--fs-xl` 26 | `--fs-lg` 20 | 1.5× |
  | Bagian (number muted) | `--fs-lg` 20 | `--fs-md` 17.5 | 1.1× |
  | Pasal, Penjelasan entry | `--fs-md` 17.5 | `--fs-base` 16 | 1× bold sans |
  | Paragraf (rare) | `--fs-md`, muted | `--fs-base`, muted | 1× |

  Set as `--h-bab`, `--h-bagian`, `--h-pasal` on `.law`. A heading sits closer to its first
  pasal than to the text before it,
  a thin rule above each BAB, no boxes. Pembukaan folded to one line with what it contains
  ("Menimbang (7) · Mengingat"); the closing under "Pengesahan dan pengundangan".
  - BAB, Bagian, Paragraf and Pasal headings, and the Pembukaan, Batang tubuh and Penutup rows, are
    buttons that fold their content. Every heading starts on the text's left edge; its arrow sits at
    the right end of the row, all arrows on one edge, pointing down while closed and up while open
    (decision 0062). A folded pasal shows its
    first words. Folded content uses `hidden="until-found"` so find-in-page still finds it.
  - "Salin" at the end of a pasal's heading line, left of the arrow, in muted ink with a copy icon: copies
    the citation and link (decision 0096). It reads "Tersalin" with a check mark for two seconds, or "Gagal menyalin".
  - Penjelasan at the end, under each pasal (thin left rule, interface type, label
    "Penjelasan"), or hidden; "Cukup jelas" can be hidden; labels such as "Ayat (1)", "Huruf d"
    and "Angka 3" are shown as printed (decision 0040), with a `max-content` grid track so they stay on one line.
  - Each pasal has a short anchor `#pasal-27` (first pasal with that number) beside its Akoma
    Ntoso eId; the pasal cells of the contents link to it. There is no "#" link on the heading
    (removed 2026-12-18: readers did not know what it was for); the heading itself links to the pasal's own page (decision 0093).
  - Long laws use `content-visibility: auto` per chapter.
- **Settings (gear in the header, 1.5rem, no outline, with the tooltip "Pengaturan")**: one popover, each option its own labelled group divided by a hairline. Every page: Tema, "Terang", "Gelap" and "Ikuti sistem", each with its icon, stored in the browser and applied before first paint. Pages with a law or draft text add, under "Teks peraturan": Huruf, Ukuran, Penjelasan (Di akhir / Per pasal / Sembunyi, and "Tampilkan Cukup jelas") and Bagian yang ditampilkan. The font and size are reader-only. Built from ui-sdk controls; the chosen one takes an ink border.
- **Table of contents**: "Tutup semua · Buka semua" as quiet links beside its title; closing
  everything turns the text into an outline of BAB and Pasal.
- **A bill's comparison** (decision 0045; replaces the synopsis of decision 0006): the same
  bar, two columns and marks as "Comparing versions in place" below, on the bill's own address
  (`/ruu/<slug>/?v=a,b`), listed in the page's text area. One row per pasal pair, in the order of
  the pair file, not of the numbers: under the row's mark and the word of its status ("Berubah",
  "Baru", "Dihapus", "Tidak berubah") come muted tags where they apply ("nomor berubah", "dipindah",
  "kemiripan rendah"), then a heading per column with the label each document gives the pasal (the
  older one struck when the number changed). A pasal with no partner says so in its note and points
  a line with no partner to its counterpart ("≈ Pasal 7 (2026)"). Pasal that read the same under the
  same number are one quiet row that opens to the text; "Yang berubah saja" hides them. Each BAB is
  a muted divider. Sideways scroll, like the merged text, on a phone.
- **Comparing versions in place** (`web/src/components/compare-bar.tsx`, decision 0010; replaces the
  Perubahan page). A law's own text is the whole law, and the reader stays put: "Diubah oleh UU 3/2020" under
  a pasal compares the version before that amendment with the one it made, keeping that pasal
  where it was on screen; "Bandingkan versi" (Versi panel) or `?v=<id>[,<id>]`. Exactly two versions are
  compared (decision 0043); three or more ids in `v` are an unknown selection. A merged text's and a
  bill's comparison list only the changed pasal at first (decision 0049).
  Every changed pasal opens in place (a pasal the text lacks is placed after its neighbour);
  rows pair by ayat / item number, so "8. Dihapus." sits beside the old item 8.
  - Header: eyebrow, title and one status line (no subtitle or "teks per..." notes), laid out as on the
    reading page; the two column headers are selects that choose the versions (decision 0057), listing
    a version with no text disabled with its reason. Each select stands
    under "Versi lama" or "Versi baru", by date and not by side. Bar: "Perbandingan dua versi", one
    sentence that says how to read the page, "Yang berubah saja" (on by default for a merged text and a
    bill), "Tukar kolom", "Kembali ke teks", and the counts, which are also the legend: "36 pasal diubah",
    "34 pasal baru", "28 pasal dihapus", each a chip whose whole surface has the tint the text uses, with its mark (2026-12-27: a reader could not
    tell what the page showed). Missing amendments are one "Belum lengkap" note
    (a merged text's own notice, the same words); a comparison shows no Penjelasan note. "Tukar kolom"
    is a link to the swapped `?v=`. There is no add or remove column, no quick choices and no
    second "Bandingkan" button.
  - Colours are chronological whichever side a version is on: inserted `ins*`, deleted
    `del*` struck, reworded `mod*` (struck on the older side), "Dihapus." in `gone`
    italic, "tidak ada di versi ini" grey italic on `backgroundSubtle`. A hairline runs between the columns.
  - Contents: "Yang berubah" lists only the BAB and pasal that changed, with the count of each kind
    for the BAB under a line that says what the counts are, without the strip of ticks, and follows the reader; a link lands on a row of the list, whether "Yang berubah saja" is
    on or off. A law's own text in place keeps its whole contents, its pasal cells tinted `ins*`,
    `del*` (struck) or `mod*`. Marks are inline SVGs (`MARKS` in `components/compare-block.tsx`: a bold pencil, plus and
    minus without a box), the same in the chips, the contents and the rows, never font glyphs.
  - Width: the page is the same width as everywhere (`--page`) and opening a comparison moves neither the header, the panel nor the text's left edge; the columns spread over the text and the rail's columns, and unchanged text stays at `--measure`. From 1344px the side panel stays; below it the panel is in the drawer (as up to 960px), so the
    columns have the room.
  - Motion: none. "Tukar kolom" swaps the two columns at once (the glide was removed 2026-12-15, decision 0043).
- **Buttons**: one style (`styles/button.ts`): hairline edge, ink text, the edge darkens to the ink on hover. Focus: 3px accent outline with 2px offset, always visible on keyboard focus.
- **Topic list** (`web/src/routes/topics.tsx`, decision 0103): first "Topik sehari-hari", the same boxes with icons as on the home page (`web/src/components/everyday-topics.tsx`, decision 0106). Then "Semua topik, A sampai Z": a row of the letters in use, in the same style as the kinds of law on the Peraturan list (`web/src/styles/sticky-links.ts`), which stays under the header while the page scrolls and marks the letter being read (`web/src/components/letter-links.tsx`), the last letters in turn as the page ends, where they cannot reach the top; on a phone it is one row that scrolls sideways. Then the topics under each letter, as printed, with their number of laws. The letter stands left of its topics, above them on a phone. A row is one link in the ink, like a row of laws. The page has no field of its own: the header's search finds topics.
- **Lists of laws** (`web/src/components/law-row.tsx`, the Peraturan list and the topic pages): rows in fixed columns: number/year, title in the ink with one line of facts under it, status at the end. The whole row is the link and turns grey under the pointer, with 0.75rem between its text and its edges; headings above the rows stay on the page's edge. On a phone the text has the full width, and number and status share the first line.

## Imagery and icons

No photos or illustrations. Icons only where they carry meaning (external link, PDF, search),
inline SVG at 16px, `currentColor`.
