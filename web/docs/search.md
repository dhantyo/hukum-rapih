# Search

Browsing, filtering and searching regulations on `/peraturan/`. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## One page

`/peraturan/` is prerendered as the list and searches in the browser (decisions 0020 and 0044): `routes/peraturan.tsx` loads the catalog (`lib/search-data.ts`, schema in `lib/catalog-record.ts`) and reads `?q=&nomor=&judul=&jenis=&tahun=&status=&halaman=` (`regulationsSearch`) only after hydration (`useHydrated`), because the shell is the same HTML for every query. Without `q` it is the list. With `q` it shows, under the same filters: the pasal of a named law (`shortcutMatches` in `lib/search-matches.ts`; the filters do not narrow it), _Peraturan_ (the laws and bills ranked by `rankRegulations` in `lib/regulation-search.ts`, narrowed by `filterRegulations`, 50 per page, with a law that a common name or alias points to first: `withNamedFirst`; not shown when it is empty) and _Teks lengkap_ (`components/full-text-search.tsx`, which streams Pagefind pages in, narrowed by the same filters; the hits of the search before stay, dimmed, until the first new ones are read: decision 0078). The page has no field of its own (decision 0098): the heading names the search, "Hapus pencarian" drops `q` and keeps the filters, and new words come from the header's dialog.

## Filters

`JenisLinks` (decision 0100) links each jenis (`REGULATION_JENIS`, in the order shown); `RegulationFilters`, on the title's line, has the pickers. `countByJenis` in `lib/regulations.ts` counts each jenis under the other two; the page passes no counts while the catalog loads or during a search.

Without a query, `ColumnSearch` (decision 0104) stands over the columns of the rows: a text field for the number, one for the title, and the status picker, which stands beside the year during a search instead. `matchColumns` (`lib/column-search.ts`) narrows the items by `?nomor=` and `?judul=` before the filters and their counts see them. The address follows the typing after a short pause and replaces the history entry. A search by words ignores both, and a search from the dialog drops them.

On a window of `media.roomy` the rows scroll in a box (`components/list-scroll.tsx`, decision 0101); `lib/list-place.ts` keeps how far in the history entry, for a return by back. The links are sticky from `media.tall`.

## Matching

`rankRegulations` matches uFuzzy over `${cite} ${short} ${title}` (one typo per word, any word order, "uu 4 2009" for UU 4/2009), best first; then the laws in force come before those that are not, and a law with every word as typed before one found through a typo, unless the query is a citation, whose law comes first whatever its status (`isCited`, decisions 0094 and 0095). A query uFuzzy cannot use leaves the items as they are. A number and a year belong to a UU and to a Perppu alike (123 pairs in 2026-12), so `parseCite` (`lib/search-query.ts`) reads the citation word that opens a citation ("uu", "perppu" or the full name, from the `JENIS` table) and `shortcutMatches` goes only to that jenis; with no word it goes to every jenis that has the number and year. The status filter equals the index's: `matchesStatus` reads the catalog status key alone (decision 0044).

## Marking matches

`MatchedText` (`components/marked-text.tsx`) marks the matches in the dialog's rows and in the rows of `/peraturan/?q=`. `markedParts` (`lib/search-marks.ts`) marks only where a word starts with a word of the query, the rule `hasEveryWord` matches by, so one typed letter does not mark every such letter in the text. A law found through a typo or a common name has nothing to mark. `MarkedText` gives Pagefind's own marks in an excerpt the same look.

## Full text

Every full-text record carries the Pagefind filters `jenis`, `tahun` and `status` (`corpus/search.py`); `pagefindFilters` in `lib/pagefind.ts` turns the page's filters into `search(query, { filters })` and leaves an unset one out. Results in force come first (`currentFirst`): `searchWithStatus` runs the query again with `status: berlaku` to learn their ids, unless a status is chosen or there are more than `STATUS_LIMIT` results. Each result shows its law's status from the catalog. When no record has every word, `FullTextSearch` searches each longer word alone and `mergeByWeight` puts the records with more and rarer words first (decision 0094). `lib/pagefind.ts` and `FullTextSearch` are the only code that knows Pagefind.

## The search dialog

`components/search-dialog.tsx` (decision 0097) is in the header of every page and opens with ⌘K or Ctrl+K. It is a ui-sdk `Dialog` around a `Command` with its own filter off: `quickMatches` (`lib/quick-search.ts`) gives the pasal a query names, or up to `LAW_LIMIT` laws and bills from the catalog alone (`buildSearchItems`), each a link. When the query names one law or a pasal (`direct`), that comes first and Enter opens it; for any other words the link to `/peraturan/?q=` comes first. The dialog never runs Pagefind. It opens over the header's button (`placeOver`, `lib/dialog-place.ts`).

While nothing is typed (decision 0103) it lists what the reader last opened from it (`lib/search-history.ts`, decision 0102), kept in this browser alone, or `NoSearches`, a line of help, while there is none; then the links to `/peraturan/` and `/topik/`, which the history leaves out because they are always listed. While the reader types, `matchTopics` (`lib/topic-index.ts`) adds up to `TOPIC_LIMIT` topics from the index `/topik/` shows (`topicsQuery`): the everyday ones first, which their `aliases` find too (decision 0106). They stand above the laws, or below them when the query names one ("kerja" is in "UU Cipta Kerja").

It is the one search of the whole site; the fields of `ColumnSearch` only narrow the list in view. On `/peraturan/` the button shows the words in `?q=`, the dialog opens with them selected, and the full-text link keeps the chosen filters. After a search from the dialog the focus goes to the results heading (`lib/results-focus.ts`), since the page may not change.

## Links and files

A link to a search is `regulationsUrl({ q })`. JavaScript is required (decision 0042): there is no server-rendered search and no search form. The header's button calls `prefetchSearch` on focus or when the pointer reaches it. The catalog and the index are written into `public/data/<release>/` and `public/search-index/<release>/` by `export-corpus --public` (git-ignored; `public/_headers` is committed), so Vite ships them in the build and serves them in dev.
