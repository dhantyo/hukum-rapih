# 0031 Serve the rendered pages from the R2 release, not from the deploy

Date: 2026-12-08 · Decided by: the operator; change by Claude

Supersedes the "Worker", "?v=" release and "What we gave up" parts of decision 0019, and the
"Static files" part of decision 0020. Pages are still rendered once, at build, by
`prerender-crawler` (0019).

## What

A data fix goes live without a Worker deploy. The build still renders every page, but the pages
and the baked server-function results live in R2 beside the corpus release they were rendered
from, and the Worker passes them on untouched.

- **Data shape** (bucket `hukum-bersih-corpus`):

  | Key | Holds | Written by |
  |---|---|---|
  | `releases/<release>/…` | the corpus files, now with `pagefind/` | `upload-release.sh` |
  | `releases/<release>/site/<build>/<path>index.html` | a page rendered by app build `<build>`, brotli | `publish-site.sh` |
  | `releases/<release>/site/<build>/_static/<build>/…` | a baked server-function result, brotli | `publish-site.sh` |
  | `builds/<build>/release` | the release the Worker of `<build>` serves; written last | `publish-site.sh` |
  | `builds/<build>/assets.txt` | the static assets of `<build>` (sha256 and path) | `publish-site.sh`, first publish |
  | `live-build`, `previous-build` | the commit deployed as `web`, and the one before it | Deploy site |
  | `active-release` | the newest exported release; the Worker no longer reads it | `upload-release.sh` |

  `<build>` is the commit. `SITE_BUILD` names it at build (`prerender-crawler`'s `buildId`, so
  the baked results sit under `_static/<commit>/`) and at deploy (`wrangler deploy --var`).
- **Worker** (`web/worker.ts`). It reads `builds/<SITE_BUILD>/release` and keeps it for a minute
  per isolate. A GET or HEAD for a page path (`staticPagePath`) or for its own `_static/<build>/`
  gets the stored object's body stream with `Content-Encoding: br` and `encodeBody: "manual"`:
  no parsing, no render. A release file (`/data/<release>/…`, `/search-index/<release>/…`,
  `server/release-files.ts`) is streamed the same way from the release its address names. A page
  that is not stored is a short 404 page; no pointer is a 503. It never renders a page on
  request. Everything else (search without JavaScript, `/_server`, redirects, other 404s) goes
  to the Solid app with that release as `activeCorpusRelease`. The app is imported on the first
  such request, so an isolate that only serves stored files never loads it. Static assets keep
  the scripts, styles and fonts.
- **Release in the page, not the scripts.** The document head carries
  `<meta name="corpus-release">` (`server/middleware/page-release.ts`, `lib/page-release.ts`),
  inside `<NoHydration>`. Search and the browser comparison read it. `CORPUS_RELEASE` is gone
  from the build, so one build serves every release and a re-render of the same commit produces
  the same assets. Two dependency patches (`web/patches/`) make that hold: `@solidjs/vite-plugin`
  takes its server-function build id from `SITE_BUILD` instead of random bytes, and `fontless`
  inserts its `@font-face` blocks in source order instead of the order its lookups finish
  (2026-12-08: two CI builds of one commit differed in both).
- **Search and comparisons from the release.** `/data/<release>/law-catalog.json` and
  `/search-index/<release>/…` stream from R2 beside the comparison files (the Worker, and
  `server/middleware/release-data.ts` in dev). `export-corpus --public` is no longer used by the deploy, and the deploy's
  static assets drop from about 6,900 files to about 140.
- **Code change** (Deploy site, every push to `main`): export, build with `SITE_BUILD`, split
  the pages and baked results out of `dist/client` (`split-site.sh`), upload the release, the
  site and the build's pointer, deploy, record `live-build`, prune.
- **Data fix** (Refresh site, by hand): read `live-build`, check out that commit's `web/`, export
  the corpus from `main`, render with the live build, upload the release and the site, move
  `builds/<live>/release`. `publish-site.sh` refuses the render if its static assets differ from
  the deployed ones. No `wrangler deploy`.
- **Prune** (`prune-releases.sh`, after either flow): keeps `builds/` of the live and previous
  build, the releases they point at, `active-release`, and the release the live build pointed at
  before the run (isolates may read it for a minute). Everything else goes.

## Why

The free plan gives a Worker 10 ms of CPU per request. Passing a stored body on costs almost
none of it, whatever its size: the runtime streams the bytes outside JavaScript. Measured on
Cloudflare on 2026-12-08 (`.github/workflows/worker-cpu-check.yml`, numbers in
`docs/performance.md`): the web Worker spent at most 5.3 ms on any stored page or release file
in a warm isolate over two runs, including UU 11/2020 (6.9 MB), and 4 to 6.6 ms on the first
requests after 48 redeploys. One request in about 2,200 took 10.1 ms: the first of its minute,
with 386 ms of wall time, most likely a new isolate. A minimal trial Worker measured the same
bodies at 4.8 ms. We asked for a margin of two (5 ms): warm requests nearly meet it; a new
isolate does not, and relies on the free plan tolerating an occasional overrun (open items).

Rejected:

- **Content-hash keys to upload only changed pages.** They save bytes, not writes, unless the
  Worker reads a manifest of every page, and parsing one costs CPU in every new isolate. A full
  site per release is about 4,300 writes and 66 MB (brotli), well inside the free tier.
- **A render on request when a page is missing.** UU 11/2020 took about 1 s of CPU; one such
  request fails with error 1102.

## What we gave up

- Every page view, `_static` fetch, catalog and Pagefind file is now a Worker request. The free
  plan allows 100,000 a day; a full-text search costs about 30 (the Pagefind files). Static
  assets cost none of it.
- A data fix renders the whole site again (about 9 minutes of CI, then 2 to 3 minutes of upload) and writes about 9,100 R2
  objects (Class A); the free tier allows 1,000,000 a month.
- The site is live within a minute of the pointer moving, not at once.
- Rolling back the Worker to an earlier build serves that build's release; rolling back more than
  one deploy finds no site (the prune keeps two builds).
