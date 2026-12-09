# 0031 The search without JavaScript answers from a few shards, in a prerendered page

Date: 2026-12-09 · Decided by: the operator's brief (keep `/cari/hasil/` under the free-plan CPU limit); change by Claude

## What

`/cari/hasil/` is the one page the Worker still answers per request (decisions 0019 and 0020). It
now does the least it can:

- **The page is the prerendered `/cari/`.** `server/middleware/plain-search.ts` runs ahead of the
  app, reads `/cari/` from the `ASSETS` binding once per isolate and rewrites it
  (`lib/plain-search-shell.ts`): no hydration scripts, the query in the field, the results in place
  of the examples, and a script that sends a browser with JavaScript on to `/cari/?q=`. The app
  (router, document, head, ui-sdk) is never rendered on this request.
- **The results are a string.** `components/plain-search-html.ts` writes the groups with the class
  names the StyleX styles of `components/search-results.tsx` compile to, in the same markup. It
  replaced a `renderToString` of those components, which cost about 4 ms a request on its own.
  Compared with the Solid render over 1,304 queries (every title word, citation and collection
  name of the catalog, and queries with `&`, `<` and quotes), the markup was the same, apart from
  `"` written as `&quot;`.
- **The catalog is read in pieces.** `scripts/write-search-shards.ts` splits the catalog into
  `data/<release>/search/<key>.json`, one per first four characters of a token. A shard holds the
  laws and collections with a token that starts with its key, the laws of those collections and
  the place of each in the whole catalog. `lib/search-shards.ts` names the shards a query needs
  (its longest word, its citation, and for "pasal 27 ite" the words after the number) and merges
  them back in catalog order, so `searchMatches` is the same function, unchanged, over fewer
  laws. `pnpm run build` writes the shards; the deploy workflow proves, for every token of the
  catalog as a query, that the answers over the shards equal the answers over the whole catalog.
- **A request lists every law the search returns** (up to `LAW_LIMIT`, 48), not the first 8 with a
  button that is hidden without JavaScript.

## Why

Measured on real Cloudflare on 2026-12-09 (`.github/workflows/worker-cpu-check.yml`, a trial Worker
that is deleted after the run; numbers in `docs/performance.md`): the page took 5 to 14 ms at the median, 29 to 115 ms at p99 per minute slot and 148 ms at most, so the free plan's 10 ms limit failed it on most requests. A probe Worker that did the steps one by one showed where it went:

- the full app render with no query: 5.5 ms warm, 36 ms on a fresh isolate;
- reading the 457 KB catalog from R2: 3 ms, parsing it with valibot: 7 ms, tokenising it: 6 ms,
  matching it: 6 ms, each repeated on every request unless cached, and 15 to 35 ms each on a
  fresh isolate, where the code has not been compiled yet (cost grows with the laws touched).

The first fix removes the app render. Caching the parsed catalog per isolate (it already was)
cannot help a fresh isolate, which is the case that decides p99. Reading less is the only fix
that does, and sharding keeps the matching in one place.

After the three changes (run 48203249964) a warm request costs 0.4 to 1.8 ms at the median, and a
request on a fresh isolate 6 to 12 ms. The gate of this decision, p99 and max under 5 ms, is not met
for fresh isolates; the cold floor is the part that does not depend on the query (an empty query
costs 6 ms on a fresh isolate), and `docs/performance.md` names the next step.

## What we gave up

- About 2,000 more files (the shards, 7.7 MiB): a build holds 10,487 files (8,469 before) of the 20,000
  the free plan allows, so the corpus can about double.
- A very common word reads a big shard: `peraturan` or `pemerintah` read about 47 KB. A search
  made only of the words every law holds (`tahun`, `nomor`) reads the whole catalog and can still
  pass the limit. Nothing guards that yet.
- A second shape of the results markup to keep in line with `search-results.tsx`. A change to one
  needs the same change to `plain-search-html.ts`.
- The page without JavaScript no longer reads R2 (it reads the assets of its own build), so a
  release newer than the build is not searched until a deploy, as for every page (decision 0019).
