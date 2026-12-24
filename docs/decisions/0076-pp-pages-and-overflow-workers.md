# 0076 PP is published, and the files a browser fetches after the first page sit in overflow Workers

Date: 2026-12-24 · Decided by the operator (PP, and staying on the free plan); change by Claude

The operator asked for PP (Peraturan Pemerintah) on the site and chose not to pay for hosting.
Builds on [0047](0047-perppu-is-published.md) (how a jenis is added) and
[0019](0019-prerender-pages-at-build.md) (every public page is a prerendered asset).

## What

- **PP is a site jenis.** `SITE_TYPES` (`pipeline/src/hukum_rapih/corpus/regulations.py`) and
  `SITE_JENIS` (`web/src/lib/schemas.ts`) have `pp`; `JENIS` (`web/src/lib/labels.ts`) has its label,
  "Peraturan Pemerintah", and its citation word, "PP" (the forms in `JENIS` of `regulations.py`).
  The rest follows from the lists, as for Perppu in 0047. A PP whose text gives no pasal is listed
  without a text, as a UU is.
- **Overflow Workers hold the files a browser asks for after the first page.** The free plan lets
  one Worker version hold a fixed number of asset files
  ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/)), and PP takes the site
  past it. After the build, `web/scripts/split-assets.ts` moves every file under the folders of
  `OVERFLOW_FOLDERS` (`web/src/server/overflow.ts`: the baked server-function answers and the search
  index) out of `dist/client` into `dist/overflow/<shard>/`, picked by `overflowShard`, a hash of the
  address. Each shard is an assets-only Worker (`web/overflow/`), deployed before the site. The pages
  stay with the site's Worker, so a first visit is served as before, without running a Worker.
- **The site Worker passes the request on.** A request that no asset of the site answers runs
  `web/worker.ts`, which asks the shard `overflowShard` names through its service binding
  (`services` in `web/wrangler.jsonc`) and renders the request itself only when the shard has no such
  file. A local build keeps every file in `dist/client`; without the bindings nothing is passed on.
- **The deploy checks each Worker's count.** `deploy.yml` runs the split and fails when any of
  `dist/client` and `dist/overflow/*` holds the plan's number of files.
- **The prerender lets go of each page once it is written.** `prerender-crawler` 0.3.0 keeps every
  rendered page until the crawl ends, with its HTML and its consumed `Response`, and the `Response`
  still holds the page's whole render. With PP the build ran out of an 8 GB heap. `onRendered` in
  `web/vite.config.ts` empties the HTML and swaps the `Response` for a bodiless one with the same
  status and headers, which is all the `report` integration reads. Measured 2026-12-24 with the
  crawler alone on the built server: 2.5 MB more heap per page before, flat at about 43 MB after.

## Why

Paying would have lifted the file limit with no code. Without it, the choices were: publish only
part of PP; keep the files in R2 and stream them from the Worker; or spread them over more Workers.
Part of PP leaves the rest out for no reason a reader can see. R2 writes are billed per object past
the free tier, and the baked files' names change with every build (the build id is in the path), so
every deploy would write every file again. Assets-only Workers cost nothing, Cloudflare uploads only
files whose content changed, and the split needs no list: the hash gives the same shard at deploy
and at request.

## What it costs

- A moved file is one request to the site's Worker and one to the shard, against the free plan's
  daily request allowance; a page from `dist/client` is not.
- The site deploys as four Workers. A deploy that fails between the shards and the site leaves the
  old site reading new shards until it is re-run: the old build's moved files are gone, as a
  previous build's files are after any deploy.
- Adding a shard is a new env in `web/overflow/wrangler.jsonc`, a binding in `web/wrangler.jsonc` and
  in `web/worker.ts`, and a raised `OVERFLOW_SHARDS`.

## Measured

2026-12-24, a local build of the corpus with the first 1,150 PP imported (4,645 pages, 1,437 of them
PP), under a 4 GB heap: peak memory 2.2 GB; `dist/client` keeps 4,818 files and the three shards
get 4,744, 4,611 and 4,620. The deploy before PP had 13,410 files in one Worker. Through the four
Workers run together by `wrangler dev`, a PP page, the PP filter of `/peraturan/`, a click from the
list to a PP page and the search "pp 35/2021" load with no failed request.
