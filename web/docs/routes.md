# Routes and links

How a page is added, reads its data and links to others. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## Routes

`router.tsx` lists every route as `defineRoute({ path, component: lazy(...), preload })`; a more specific pattern goes before a general one (`/ruu/:slug/:doc` before `/ruu/:slug`). A page is one file in `routes/` with a default-exported arrow const typed `RouteProps<"/pattern">`. It reads data with `createMemo(async () => await xQuery(...))` and shows a missing record with `<Show when={record()} fallback={<NotFound />} keyed>`; `NotFound` sets the 404 status. The preload calls the same query as the page, so the click, the hover and the first render share one request. Title: `<PageTitle>` from `components/page-title.tsx` (a `@solidjs/meta` `Title` with the site suffix), description: `<Meta name="description" ...>`, both rendered inside the page. Search indexing is decided by the pipeline's `corpus/search.py` from the exported records, not by the page or a robots meta. UI longer than a page goes in `components/`. Example: `routes/law-year.tsx`.

## A law's address

A law has one address (decision 0038). One route, `routes/law.tsx` at `/:jenis/:nomor/:tahun/:versi?`, renders `LawAddress` for every jenis in `SITE_JENIS` (`lib/schemas.ts`, the one list of the kinds of law with pages): `matchFilters` is `lawRouteFilters`, so `jenis` must be in the list and `versi`, when present, must match `lawVersion`; any other first segment is a 404 and never reaches the page. The base law of a collection with a merged text shows that merged text (`mergedSlug` in `lib/law-page.ts`), `asli/` its own text and a date a dated merged version; any other law shows its own text and has no version segment. A Lampiran page is `/:jenis/:nomor/:tahun/lampiran/:nomorLampiran/:halaman?`, filtered by `jenis` the same way. Write a law's link with `lawUrl` (`lib/paths.ts`), never a literal `/uu/`. `preloadLawAddress` reads the law first and then preloads the text it will show. A `/koleksi/...` link in a record is turned into the law's address where it is rendered, with `lawAddress` from `lib/paths.ts`; there are no `/koleksi/` pages and no redirects. Moving between `/uu/19/2003/`, its `asli/` and a dated version keeps one `LawAddress` and only `props.version` changes, so `LawAddress` reads it in JSX (`<Show when={props.version !== ORIGINAL_TEXT}>`), never in the function child of a `Match` or `Show`, which does not track (dev `STRICT_READ_UNTRACKED`): the page would keep the old text, or show a 404, after a client-side click.

## A bill's address

A bill (`/ruu/:slug/`) shows the text of its newest document with text, as a law's address shows its latest text (decision 0046): its stages and its documents are in the right rail, under the version strip (decision 0050). `/ruu/:slug/:doc/` is the page of one document (the analogue of a law's dated version). A bill with no document text shows its stages and documents in the page instead. A bill's address reads its record, and the newest document's text record (`useNewestDraftText` in `lib/draft-page.ts`, preloaded by `preloadDraft`). It takes the same `?v=a,b` as a law (`compareSearch`, decision 0045): two document ids, one for it against the document before, or an empty `v`. A link to a bill's comparison is `draftCompareUrl(slug, [older, newer])` in `lib/paths.ts`. There is no page of its own for a comparison and no redirect from the old `/ruu/:slug/beda/:pair/`, which is a 404.

## Search params

Declare a valibot schema in `lib/schemas.ts`, set it as the route's `search`, and parse `props.location.query` with `v.parse(schema, ...)` in the page and in its preload. A schema never throws: use `v.fallback` for a value the page can ignore. Example: `regulationsSearch`, the text, filters and page of `/peraturan/`.

## Links

Plain `<a>`: the router handles every same-origin anchor, preloads on hover, focus and touch, and marks the current one. Public URLs end in a slash and `Router.paths` never adds one, so build route links with `slashed(Router.paths...)` from `lib/paths.ts`; URLs that come from a record are used as stored. An in-page `#` link carries `target="_self"` so the router leaves it alone and does not mark it as the current page. A GET `<form>` is submitted by the browser, not the router.

## Pending state

A navigation holds the old screen until the new one is ready, and dev reports `SILENT_HOLD` when nothing on screen says so. `app.tsx` shows one status line from `useIsRouting()` for every route; a new page needs nothing of its own. Do not read `isPending(() => props.children)` for this: the data a page waits on is read inside the page, below `props.children`, so that read never sees it and every hold is reported as silent.
