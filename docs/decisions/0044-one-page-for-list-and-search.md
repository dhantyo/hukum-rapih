# 0044 One page for the list and the search

Date: 2026-12-14 · Decided by: the operator; change by Claude

Supersedes the "`/cari/` is its own page" part of [0020](0020-search-in-the-browser.md) and the
`action="/cari/"` of the search forms in [0042](0042-javascript-is-required.md).

## What

Browsing, filtering and searching regulations is one page at one address:
`/peraturan/?q=&jenis=&tahun=&status=&halaman=` (`regulationsSearch` in `lib/schemas.ts`; `q` is
`searchText`: trimmed, 200 characters). `/cari/` is deleted with its route, router entry,
prerendered page, `staticPagePath` entry and tests. It answers 404, with no redirect.

- **Forms.** Every search form (header, home, the page's own `SearchBox`) is `GET /peraturan/`
  with the field `q` and no filters. The header drops its own field on `/peraturan/`, as on the
  home page.
- **No `q`.** The list as before: filters, 50 per page, the count line.
- **With `q`** (read from the address after hydration, because the prerendered shell has no
  query), under the same filter bar, in this order:
  1. *Pasal* and *Dikenal sebagai*: query-specific shortcuts (a pasal of a named law, the
     collections a name points to). The filters do not narrow them. They show only when they match.
  2. *Peraturan*: the laws and bills that match `q`, narrowed by jenis, tahun and status, ranked
     best first, 50 per page (`halaman`). Matching is fuzzy (uFuzzy, `lib/regulation-search.ts`) over
     `cite short title`, so "uu 4 2009", "minerba", a typo and any word order find a law. This
     replaces the prefix-token matching of `searchMatches`.
  3. *Teks lengkap*: the Pagefind hits, narrowed by the same filters (`pagefind.search(query,
     { filters })`, an unset filter left out).
- **Typing.** The box searches as you type; the shown results follow at once and the address is
  written (`replace`, `halaman` back to 1) after a 200 ms pause. A filter change keeps `q`; "Atur
  ulang" clears everything.
- **Filters equal the index's.** The full-text records carry Pagefind filters `jenis` (`uu` or
  `ruu`), `tahun` and `status` (`berlaku`, `tidak_berlaku`, `ruu`). The catalog filter decides the
  status by the catalog status key alone (`dicabut` counts as `tidak_berlaku`; a bill is `ruu`),
  so a list row and a full-text hit of one law answer the same filter.
- **No Diubah option.** In the data no law has the status key `diubah`: the index holds only
  `berlaku`, `tidak_berlaku` and `ruu`. The status filter offers Berlaku, Tidak berlaku and Sedang
  dibahas. The old rule "or amended at least once" is gone, not kept in a second place.

## Why

Two pages did one job: a visitor who wanted "pidana, only RUU" had to choose between a search that
could not filter and a list that could not search. Searching and filtering are one question asked
of one set of regulations. The list's typo-free prefix matching also missed what people type
("uu 4 2009", a slip in a title); a fuzzy match over the cite, the short name and the title does
not.

## Gave up

`/cari/` links (none are kept; the site has had no stable public links to it). A search that
never narrows. The "Nomor dan judul" section that left out the laws a collection already showed:
*Peraturan* lists every match, and a collection is a shortcut above it. A new dependency,
`@leeoniya/ufuzzy` (MIT, no dependencies), recorded in `docs/ARCHITECTURE.md`.
