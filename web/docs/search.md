# Search

Browsing, filtering and searching regulations on `/peraturan/`. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## One page

`/peraturan/` is prerendered as the list and searches in the browser (decisions 0020 and 0044): `routes/peraturan.tsx` loads the catalog (`lib/search-data.ts`, schema in `lib/catalog-record.ts`) and reads `?q=&jenis=&tahun=&status=&halaman=` (`regulationsSearch`) only after hydration (`useHydrated`), because the shell is the same HTML for every query. Without `q` it is the list. With `q` it shows, under the same filters: the shortcuts (`shortcutMatches` in `lib/search-matches.ts`: a pasal of a named law, the collections a name points to; the filters do not narrow them), _Peraturan_ (the laws and bills ranked by `rankRegulations` in `lib/regulation-search.ts`, narrowed by `filterRegulations`, 50 per page) and _Teks lengkap_ (`components/full-text-search.tsx`, which pauses after the last key and streams Pagefind pages in, narrowed by the same filters; the hits of the search before stay, dimmed, until the first new ones are read: decision 0078). The box shows the results of what is typed at once and writes `?q=` (`replace`, `halaman` back to 1) after a pause.

## Matching

`rankRegulations` matches uFuzzy over `${cite} ${short} ${title}` (one typo per word, any word order, "uu 4 2009" for UU 4/2009), best first; a query uFuzzy cannot use leaves the items as they are. A number and a year belong to a UU and to a Perppu alike (123 pairs in 2026-12), so `parseCite` (`lib/search-query.ts`) reads the citation word that opens a citation ("uu", "perppu" or the full name, from the `JENIS` table) and `shortcutMatches` goes only to that jenis; with no word it goes to every jenis that has the number and year. The status filter equals the index's: `matchesStatus` reads the catalog status key alone (decision 0044).

## Full text

Every full-text record carries the Pagefind filters `jenis`, `tahun` and `status` (`corpus/search.py`); `pagefindFilters` in `lib/pagefind.ts` turns the page's filters into `search(query, { filters })` and leaves an unset one out. `lib/pagefind.ts` and `FullTextSearch` are the only code that knows Pagefind.

## Forms and files

Every search form has `action=PERATURAN_PATH` and field `q` and takes `useSearchSubmit` (`lib/search-form.ts`; the page's own `SearchBox` uses its handler), so a submit goes to `/peraturan/?q=` with no request and no filters; a submit before the scripts load lands there and searches after hydration. A link to a search is `regulationsUrl({ q })`. JavaScript is required (decision 0042): there is no server-rendered search. A search field calls `prefetchSearch` on focus. The catalog and the index are written into `public/data/<release>/` and `public/search-index/<release>/` by `export-corpus --public` (git-ignored; `public/_headers` is committed), so Vite ships them in the build and serves them in dev.

## Questions

`/tanya/` (`routes/ask.tsx`, decision 0088) does not use the search above. `findPasal` (`lib/pasal-answers.ts`) reads a second Pagefind index, `public/ask-index/<release>/`, which holds only pasal in force in their current wording (`corpus/ask.py`); `loadPagefind(release, "ask-index")` opens it. `lib/question.ts` takes the telling words of a question and maps everyday words to the law's (`LEGAL_WORDS`). After a change to either file, run `node scripts/ask-eval.ts public/ask-index/<release>` and compare the counts with decision 0088.
