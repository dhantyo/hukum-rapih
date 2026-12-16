# 0031 Search needs JavaScript; the no-JavaScript results page is gone

Date: 2026-12-09 · Decided by: the operator; change by Claude

Superseded by [0042](0042-javascript-is-required.md).

Supersedes the "Without JavaScript" part of [0020](0020-search-in-the-browser.md).

## What

- `/cari/hasil/` (`routes/search-plain.tsx`), `getSearchResults` (`lib/search.ts`) and
  `searchQuery` are deleted. A request for `/cari/hasil/` now gets the 404 page; no redirect.
- Every search form is a GET form to `/cari/` with the field `q` (`SEARCH_PATH`,
  `lib/search-form.ts`). With JavaScript, `useSearchSubmit` (or the page's own handler) navigates
  in the browser without a request. A submit before the scripts load lands on `/cari/?q=…`: the
  static shell, which reads `?q=` after hydration (`useHydrated`) and searches.
- A link to a search is `searchUrl(...)`, a plain `/cari/?q=` link.
- Without JavaScript, `/cari/` shows a `<noscript>` note (Indonesian) that search needs
  JavaScript, with links to `/uu/`, `/koleksi/` and `/ruu/`.

## Why

The page rendered on the Worker cost 5 to 14 ms of CPU at the median and up to 148 ms on a fresh
isolate on Cloudflare, against 10 ms on the free plan. A sharded rewrite got warm requests to
about 1 ms, but fresh isolates still took 6 to 25 ms. A search in the browser answers the same
query once the scripts load, at no Worker cost.

## What we gave up

A reader without JavaScript cannot search; the browsable lists remain. An old
`/cari/hasil/?q=…` link is a 404.
