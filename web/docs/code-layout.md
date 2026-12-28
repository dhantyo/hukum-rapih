# Code layout

Where code goes and the shape each kind of file takes. Copy the named example when you add a new one of the same kind. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## Layout

`src/` root holds only the app shell the Solid plugin finds by name (`app.tsx`, `document.tsx`, and `client-setup.ts`, the polyfills it runs first: decision 0074), the router (`router.tsx`) and the request middleware (`middleware.ts`). Pages are in `routes/`, UI in `components/`, styles in `styles/`. `lib/` is code the browser can import (server functions, queries, schemas, search matching). `server/` is server only: `corpus.ts`, `records/`, `middleware/`.

## Published records

One file per JSON object in `server/records/`: a valibot schema, an inferred type, and a read function that fetches the active-release text and parses it with `parseRecord`. Nothing else parses published JSON. Example: `server/records/law.ts`. Reader text is checked without being rebuilt (`records/reader-text.ts`), so large laws are not copied.

## The CI corpus

`pnpm run build` prerenders `/`, `/peraturan/`, `/topik/`, `/bantuan-hukum/` and `/kantor-hukum/` from a corpus (`HUKUM_CORPUS_DIR`); with none, each read throws, `Errored` answers 500 and the crawler reports `Pages that did not render`. The `web` job in `.github/workflows/ci.yml` points it at `fixtures/corpus/`, written by hand: `active-release` (the id `fixture`) and `releases/fixture/listings/overview.json` (`{ "recent": [], "latest": [] }`) and `drafts.json` (`[]`), `releases/fixture/topik/index.json` (`{ "topics": [] }`), `releases/fixture/bantuan-hukum/index.json` (no provinces) and `releases/fixture/kantor-hukum/index.json` (no firms), the records those pages read while prerendering. Its one law, `releases/fixture/laws/uu/16/2011/index.json` without its text, is there because `/bantuan-hukum/` links it. When a prerendered page reads another record, add that file here in the shape of its schema in `server/records/`; the build fails until you do.

## Ids, paths and links

Define each once in `lib/schemas.ts` and reuse it with `v.is` or inside a record. Never write the pattern again in a route or middleware.

The kinds of law with pages are `SITE_JENIS` in `lib/schemas.ts`; its label and citation word are the `JENIS` table in `lib/labels.ts`. Build a law's link with `lawUrl`, read its kind with `jenisOf`, test an address with `isLawHref` (`lib/paths.ts`); never write `/uu/` in `web/src`. A new kind needs its pipeline pages first (`SITE_TYPES` in `pipeline/src/hukum_rapih/corpus/regulations.py`), then one line in `SITE_JENIS` and one in `JENIS` (decision 0047); a kind with no number also goes in `NUMBERLESS_JENIS`, and its citation in `citeLaw` (decision 0063).

A document page is built in `lib/`, not in a route: `lawView` (`lib/law-view.ts`), `mergedView` (`lib/merged-view.ts`) and `billView` (`lib/bill-view.ts`) return one `DocumentView` (`lib/document-view.ts`), and `components/document-page.tsx` renders it (decision 0046).

## Server functions

In `lib/`, `GET(async (...) => { "use server"; ... })`. Check every argument against a `lib/schemas.ts` schema, return `null` (or `[]` for a list) when it fails, then call one reader from `server/records/`. Example: `lib/collections.ts`. A function a crawled page reads is `prerendered(async (...) => { "use server"; ... })` from `@solidjs/prerender` instead of `GET` (decision 0019): the build bakes its calls into `_static/` so a client navigation reads a file; a call the browser makes after load stays `GET` (`getCollectionComparison`). A server function may return a component (a server component, `serverFunctions: { components: true }` in `vite.config.ts`, the `server-components` skill); example: `lib/law-text-view.tsx`, placed with `dynamic()` rather than a query.

## Queries

Wrap each server function once, in `lib/queries.ts`, as `query(fn, "key")`. Never pass a trailing `undefined` argument: arguments travel as JSON and it throws (see `fetchReader`). The router's `query` dedupes within a request and for a few seconds in the browser; there is no query client.

## Components

One arrow const per component with its props typed inline, in a kebab-case file. Test text for presence with `isPresent`, never as a truthy string. Components import record types, never record readers. No `data-pagefind-*` attribute anywhere: `components/full-text-search.tsx` and `lib/pagefind.ts` are the only code that know Pagefind, and the pipeline builds the index from the exported records (`corpus/search.py`), not from the markup.
