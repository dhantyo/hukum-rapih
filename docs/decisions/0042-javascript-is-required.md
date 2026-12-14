# 0042 JavaScript is required; nothing in `web/` works around its absence

Date: 2026-12-09 · Decided by: the operator; change by Claude

Supersedes the no-JavaScript parts of [0015](0015-solid-router.md), [0017](0017-one-comparer.md),
[0018](0018-compare-in-the-browser.md), [0019](0019-prerender-pages-at-build.md),
[0020](0020-search-in-the-browser.md) and [0031 (search)](0031-search-needs-javascript.md).

## What

The site supports browsers with JavaScript only. Every page is still prerendered at build and
served as a static asset (decision 0019), so first paint, search engines and a fast first load do
not change; what goes is code whose only purpose was to make a page work when its scripts do not
run.

- **Search.** `/cari/hasil/` (`routes/search-plain.tsx`), `getSearchResults` (`lib/search.ts`),
  `searchQuery`, `PLAIN_SEARCH_PATH` and `plainSearchUrl` are deleted. An old `/cari/hasil/?q=…`
  link is a 404, with no redirect. A search link is `searchUrl(...)`, a plain `/cari/?q=` link.
  Every search form still has `action="/cari/"`, so a submit before the scripts load lands on
  `/cari/?q=…`, which searches once it hydrates (that serves a visitor on a slow connection, not
  one without scripts).
- **Comparison.** The server never renders a `?v=` comparison. A page's first render, on the server
  and on the client, is the address without `v`; once the page has hydrated (`useHydrated`) the
  browser builds the comparison from the published pair files (decision 0018). On Cloudflare this
  was already the case: an asset matches on the path alone, so a `?v=` visit was served the
  prerendered page. The Node server (`pnpm run dev`, `pnpm run start`) now behaves the same.
  The DOM check that told a hydrating page the server had rendered a comparison
  (`renderedWithComparison`) is gone.
- **Address.** `v` is one comma list (`?v=a,b,c`). The repeated field a GET form sent
  (`?v=a&v=b`) is no longer read.
- **Comparison bar.** `CompareBar` is no longer a GET form: its `action`, the field names of the
  version pickers (`v`) and of the pasal filter (`pasal`) are gone, and so is the full-page
  submit that pressing Enter in the pasal filter caused. The filter already narrows the rows as
  you type. Every other control was already a link or a handler.
- **Docs.** The passages that promised a no-JavaScript page or search, in `docs/`, `web/docs/`,
  `web/README.md` and `web/AGENTS.md`, are removed or reworded.

## What stays, and why

| What | Where | Why it stays |
|---|---|---|
| Prerender of every page, `renderMode: "async"` | `vite.config.ts`, decision 0019 | The HTML is the first paint, the SEO text and the shell hydration matches. |
| The server answer to a comparison with no `v` | `isServer` branch of `fetchComparison`, `lib/queries.ts`; `getCollectionComparison` | The prerendered merged-text page carries the versions the "Bandingkan" link needs. In the browser the same function is the fallback when a tab holds a release that is no longer active (decision 0018). |
| `/koleksi/<slug>/perubahan.json` | `server/middleware/collection-comparison.ts`, `readCollectionHistoryJson` | A public data feed (decision 0038), not the comparer's input. |
| `<details>` folds, `UnchangedRun`, the only-changed and show-same toggles | `law-fold.tsx`, `unchanged-run.tsx`, `same-rows-toggle.tsx`, `styles/synopsis.ts` | Find-in-page opens a `<details>`, and a CSS state needs no per-node script on a text of 4 MB (`docs/performance.md`). (2026-12-14: both toggles now use `LabelledCheckbox` signals with local StyleX markers `onlyChanged` and `showSame` instead of `data-cmp-only`/`data-show-same`/`:has()`.) (2026-12-14: superseded in part by [0045](0045-one-comparer-for-bills.md), which deleted `same-rows-toggle.tsx`, `styles/synopsis.ts` and the `showSame` marker with the bill's synopsis; the only-changed toggle stays.) |
| `DocLayout` comparison layout props | `components/doc-layout.tsx`, `styles/` | They style the comparison layout from props. (2026-12-14: `comparing` and `wideColumns` props plus local markers replaced all five `<html>`-anchored `:has()` rules.) |
| Server-component law, collection and draft texts | `components/law-text.tsx`, `lib/law-text-view.tsx`, `lib/collection-text-view.tsx`, `lib/draft-text-view.tsx` | Performance of the first load, not a fallback. (2026-12-14: merged collection and draft texts also moved from `NoHydration` to prerendered server components.) |
| Links with a real `href` and an `onClick` | `search-results.tsx`, `compare-bar.tsx`, router `<a>` | Middle-click, copy link and prefetch on hover. |
| `action="/cari/"` on the search forms | `site-header.tsx`, `home.tsx`, `search-box.tsx` | Submit before hydration (see above). |

## Why

A fallback for a browser without scripts costs code in every control (a field name, a form, a
second route, a second renderer) and a second thing to test, for a reader the operator chose not
to serve. The search page rendered on the Worker cost 5 to 14 ms of CPU at the median and up to
148 ms on a fresh isolate, against 10 ms on the free plan.

## What we gave up

- A reader without JavaScript cannot search, and cannot change the versions of a comparison; the
  law and bill pages, their text and their links still read.
- Old `/cari/hasil/?q=…` and `?v=a&v=b` links stop working (the first is a 404, the second shows no
  comparison).
