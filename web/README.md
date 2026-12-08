# Hukum Rapih web

The Solid 2 rewrite serves law pages on demand. Public law data and Pagefind assets come from the same corpus release.

## Run locally

Use the Node.js version in `.node-version` and the pnpm version in `package.json`. From this directory run `pnpm install --frozen-lockfile`. The first build downloads the web fonts from Google Fonts and caches them in `node_modules/.cache/fontless`, so it needs network access.

The corpus is not built here. The pipeline writes it from `data/`, in one command from `pipeline/`:

```sh
cd ../pipeline
uv run hukum-rapih export-corpus --publish ../web/.corpus   # about 15 minutes
cd ../web
HUKUM_CORPUS_DIR="$PWD/.corpus" pnpm run dev                          # or: pnpm run build && pnpm run start
```

`export-corpus` writes the whole corpus into a temporary stage, in this order: the laws (`laws/`), the collections (`collections/`, with `comparisons/` for every ordered pair of versions of an amended law), the drafts (`drafts/`, with the comparison of every pair of versions that have text), the catalog (`law-catalog.json` and the `listings/` rows for the home page, `/uu/`, `/uu/tahun/` and `/ruu/`), and last the Pagefind index (`pagefind/`). `--publish` then stores the stage as `releases/<id>/` in the corpus folder (`hukum-rapih release publish`) and points `active-release` at it; the stage is deleted. The release id is the SHA-256 of every file, so an unchanged corpus gives the same id and publishing it again changes nothing. `--public <dir>` then writes the active release's `law-catalog.json` to `<dir>/data/<release>/` and the Pagefind index to `<dir>/search-index/<release>/`, and removes the other release folders there; give it `../web/public`, whose `data/` and `search-index/` Vite copies into the build and serves in dev (`public/_headers` is committed and makes both immutable on Cloudflare). `.corpus/` and those two folders are ignored by git. Run it before `pnpm run dev` or `pnpm run build`.

To keep the stage, give a folder as the first argument and publish it yourself:

```sh
uv run hukum-rapih export-corpus ../web/.snapshots/stage
uv run hukum-rapih release publish ../web/.snapshots/stage --corpus ../web/.corpus
```

Open `http://localhost:3000/uu/11/2008/` for the reader and `http://localhost:3000/cari/` for search. Publishing a new release makes it the active one. To go back to an earlier one, run `uv run hukum-rapih release activate <release-id> --corpus ../web/.corpus` (`--corpus` defaults to `HUKUM_CORPUS_DIR`); the next request reads it.

Run `pnpm run check`, `pnpm exec tsc --noEmit`, and `pnpm run test --run` to check the preview code.

To prove a refactor changed no output, build, then run `CORPUS=.snapshots/before-corpus scripts/route-snapshot.sh .snapshots/before`. The first run has the pipeline export and publish the corpus into that directory (about two minutes) and prints its release id. Make the change, rebuild, run `CORPUS=.snapshots/before-corpus scripts/route-snapshot.sh .snapshots/after`, and run `diff -r .snapshots/before .snapshots/after`. The release id hashes every released file, so an unchanged id after re-exporting means the export is unchanged. The script header lists the few bytes it normalises. The `.snapshots/` folder is ignored by git.

## Prerendered pages

`pnpm run build` also renders every public page, so it needs the corpus: set `HUKUM_CORPUS_DIR` to a directory written by `export-corpus --publish` (the same one `pnpm run dev` reads). `prerender-crawler` (see `vite.config.ts` and [decision 0019](../docs/decisions/0019-prerender-pages-at-build.md)) crawls the built server in process from the five index pages, follows every link, and writes each page to `dist/client/<path>/index.html` with the data calls it made in `dist/client/_static/`. `dist/prerender-report.json` lists every page, its timing and what linked to it. The build fails if a linked page does not render, except the `/perppu/<n>/<year>/` links, which have no route. `SITE_BUILD` names the build (the deploy passes the commit), so the baked results sit under `_static/<commit>/`. Each page names its release in `<meta name="corpus-release">`, which search and the browser comparison read; the scripts carry no release.

The deploy does not ship the pages as assets ([decision 0031](../docs/decisions/0031-pages-from-r2.md)): `.github/scripts/split-site.sh` moves them and `_static/` out of `dist/client`, brotli compressed, and the workflow stores them in R2 under `releases/<release>/site/<build>/`. `worker.ts` passes a stored page on untouched and hands everything else to the app: `/cari/hasil/` (search without JavaScript), a call that was not baked, the release files under `/data/<release>/` and `/search-index/<release>/`, and every 404. `dist/client` keeps the scripts, styles and fonts. To try it locally, seed a local R2 with a release, its site and `builds/<build>/release` (a scratch Worker that writes what it is sent works) and run `pnpm exec wrangler dev --var SITE_BUILD:<build> --persist-to <dir>`; never `--remote`. `pnpm run dev` needs no site: it renders each page.

## Cloudflare preview

This Worker is the only site. The old Cloudflare Pages project `hukum-bersih`, which held the last Astro deployment, was deleted on 2026-11-27. The Worker is reachable on its `workers.dev` URL; no production hostname is attached yet (a subdomain of `suarakami.id`, DNS managed outside our Cloudflare account, see `docs/open-items.md`). Rollback is redeploying an earlier Worker version.

The **Deploy site** workflow, which runs on every push to `main` or by hand, runs `hukum-rapih export-corpus --publish` in `pipeline/` for the full corpus (every law, the collections, the draft bills and the search index), builds and renders with `SITE_BUILD` set to the commit, and splits the site from the assets. It uploads the release with rclone (`.github/scripts/upload-release.sh`: the release files, then its ready marker, then `active-release`), then the site and the build's pointer `builds/<commit>/release` (`.github/scripts/publish-site.sh`). A subset would leave the draft and collection pages out, and `export-corpus` has no subset option. It deploys the `web` Worker with `--var SITE_BUILD:<commit>`, records `live-build` and `previous-build`, and runs `.github/scripts/prune-releases.sh`, which keeps the live and previous build and the releases they read, and deletes the rest (`--dry-run` only lists it).

The **Refresh site** workflow (by hand) is a data fix without a deploy: it renders the `data/` of `main` with the live build and moves that build's pointer. The Worker serves the new pages within a minute. The **Worker CPU check** workflow deploys a commit as a separate Worker, `web-r2-trial`, and reads its CPU per request from Cloudflare; run it before a change that could make a request cost more ([performance](../docs/performance.md)).

Create the R2 bucket `hukum-bersih-corpus` (the corpus releases, named for what it holds, not for this preview) and enable a `workers.dev` subdomain for the Cloudflare account. Configure the repository secrets `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_API_TOKEN` for Worker deployment, and `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` for object access to that bucket. The workflow verifies the deployed article permalink, comparison permalink, a collection page, a draft page and the Pagefind index. Its summary records the preview URL and corpus release ID.
