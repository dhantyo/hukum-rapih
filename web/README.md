# Hukum Rapih web

The Solid 2 rewrite serves law pages on demand. Public law data, Pagefind assets and RAG passages come from the same corpus release.

## Run locally

Use the Node.js version in `.node-version` and the pnpm version in `package.json`. From this directory run `pnpm install --frozen-lockfile`. The first build downloads the web fonts from Google Fonts and caches them in `node_modules/.cache/fontless`, so it needs network access.

The corpus is not built here. The pipeline writes it from `data/`, in one command from `pipeline/`:

```sh
cd ../pipeline
uv run hukum-rapih export-corpus --publish ../web/.corpus --public ../web/public   # about 2 minutes
cd ../web
HUKUM_CORPUS_DIR="$PWD/.corpus" pnpm run dev                          # or: pnpm run build && pnpm run start
```

`export-corpus` writes the whole corpus into a temporary stage, in this order: the laws (`laws/`), the collections (`collections/`, with `comparisons/` for every ordered pair of versions of an amended law), RAG passages (`rag/chunks.jsonl`), the drafts (`drafts/`, with the comparison of every pair of versions that have text), the catalog (`law-catalog.json` and the `listings/` rows for the home page and `/peraturan/`), and last the Pagefind index (`pagefind/`). RAG passages reuse the reader's existing segmentation and use the latest consolidated text for amended laws; amending acts remain separate records. `--publish` then stores the stage as `releases/<id>/` in the corpus folder (`hukum-rapih release publish`) and points `active-release` at it; the stage is deleted. The release id is the SHA-256 of every file, so an unchanged corpus gives the same id and publishing it again changes nothing. `--public <dir>` then writes the active release's `law-catalog.json` to `<dir>/data/<release>/` and the Pagefind index to `<dir>/search-index/<release>/`, and removes the other release folders there; give it `../web/public`, whose `data/` and `search-index/` Vite copies into the build and serves in dev (`public/_headers` is committed and makes both immutable on Cloudflare). `.corpus/` and those two folders are ignored by git. Run it before `pnpm run dev` or `pnpm run build`.

To keep the stage, give a folder as the first argument and publish it yourself:

```sh
uv run hukum-rapih export-corpus ../web/.snapshots/stage
uv run hukum-rapih release publish ../web/.snapshots/stage --corpus ../web/.corpus
```

Open `http://localhost:3000/uu/11/2008/` for the reader and `http://localhost:3000/peraturan/?q=minerba` for search. Publishing a new release makes it the active one. To go back to an earlier one, run `uv run hukum-rapih release activate <release-id> --corpus ../web/.corpus` (`--corpus` defaults to `HUKUM_CORPUS_DIR`); the next request reads it.

Run `pnpm run check`, `pnpm exec tsc --noEmit`, and `pnpm run test --run` to check the preview code.

## Prerendered pages

`pnpm run build` also renders every public page, so it needs the corpus: set `HUKUM_CORPUS_DIR` to a directory written by `export-corpus --publish` (the same one `pnpm run dev` reads). `prerender-crawler` (see `vite.config.ts` and [decision 0019](../docs/decisions/0019-prerender-pages-at-build.md)) crawls the built server in process from the five index pages, follows every link, and writes each page to `dist/client/<path>/index.html` with the data calls it made in `dist/client/_static/`. `dist/prerender-report.json` lists every page, its timing and what linked to it. The build fails if a linked page does not render, except the `/perppu/<n>/<year>/` links, which have no route. The release id is baked into the client (`import.meta.env.CORPUS_RELEASE`) so a comparison built in the browser reads its pair files from the same release as the page.

`wrangler.jsonc` serves `dist/client` as assets and runs the Worker only for a path with no asset: a comparison file under `/data/<release>/`, a kept Lampiran picture under `/gambar/`, a call that was not baked and every 404. `/peraturan/`, the law catalog and the Pagefind index are assets, so search with JavaScript makes no Worker request ([decision 0020](../docs/decisions/0020-search-in-the-browser.md)). To try it locally, seed a local R2 with a release (a scratch script that puts the release files with `getPlatformProxy`) and run `pnpm exec wrangler dev --persist-to <dir>`; never `--remote`.

## Cloudflare preview

This Worker is the only site. The old Cloudflare Pages project `hukum-bersih`, which held the last Astro deployment, was deleted on 2026-11-27. The Worker is reachable on its `workers.dev` URL; no production hostname is attached yet (a subdomain of `suarakami.id`, DNS managed outside our Cloudflare account, see `docs/open-items.md`). Rollback is redeploying an earlier Worker version. The Astro site and its Pages config are in git history: `git show 26e4d76f:web/<path>` (for example `wrangler.jsonc`, `src/pages/`).

The **Deploy site** workflow, which runs on every push to `main` or by hand, runs `hukum-rapih export-corpus --publish ... --public ../web/public` in `pipeline/` for the full corpus (every law, the collections, the draft bills and the search index), builds the Worker from it, and uploads that release to R2 (without `pagefind/`, which only the static assets use) with rclone (`.github/scripts/upload-release.sh`): the release files, then its ready marker, then the `active-release` pointer, so a reader never sees a half-uploaded release. The files go up while the pages build (`--files-only`), and the pointer moves only after the build succeeded. A subset would leave the draft and collection pages out, and `export-corpus` has no subset option. It deploys the `web` Worker, reading the `hukum-bersih-corpus` R2 bucket. After a successful deploy, `.github/scripts/prune-releases.sh` deletes every `releases/<id>/` folder except the new release and the one that `active-release` named before the upload (read by the publish step and passed on as a step output), so redeploying the previous Worker, which has its release id baked in, always finds its corpus. It deletes nothing when the previous release is unknown or equal to the new one, and `--dry-run` only lists what it would delete.

Create the R2 bucket `hukum-bersih-corpus` (the corpus releases, named for what it holds, not for this preview) and enable a `workers.dev` subdomain for the Cloudflare account. Configure the repository secrets `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_API_TOKEN` for Worker deployment, and `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` for object access to that bucket. Upload the contacts of the legal aid organisations to `private/bantuan-hukum/kontak.yaml` in it (decision 0106); without them the workflow stops. The workflow verifies the deployed article permalink, comparison permalink, a collection page, a draft page and the Pagefind index. Its summary records the preview URL and corpus release ID.

### Law-question RAG

The chat opens from the symbol in the corner of every page (`src/components/chat-launcher.tsx`) and fills `/tanya/`; both show one conversation (`src/lib/law-chat.ts`), which is kept only while the page is open. It retrieves only passages derived from this repository's curated `data/` corpus and does not crawl upstream sites. `POST /api/rag` (`src/server/rag.ts`) asks a Workers AI model to write the question as short searches in legal terms, embeds those, searches Vectorize, and asks the model to answer from what it found. If the first step fails, it searches with the question as asked. The models are `EMBEDDING_MODEL` and `ANSWER_MODEL` in that file; the indexer names the same embedding model.

A question that cites a law by number ("UU 13/2003", read by `src/lib/cited-laws.ts`) also searches inside that law, and its passages go first. Among the rest, laws in force go ahead of revoked ones, and a revoked source is marked "tidak berlaku".

The searches take turns, so each one gets a share of the passages the model reads. The question itself is always searched on its own, so a new topic later in the conversation is found too. For a first question, the pasal that several others refer to goes first: it is usually the general rule. `LEGAL_TERMS` in `rag.ts` holds everyday words whose legal term is always searched; add one there when the model keeps missing it. `KEPT_UNDER_NEWER_LAW` lists regulations that a newer law keeps in force only where they do not conflict with it: when one is found, the newer law is searched too, its passages go first, and the model is told which amounts to use. The answer lists only the sources it cites (`src/server/rag-answer.ts`), each with the passages the model read, so the chat shows the pasal in place (`src/components/law-answer.tsx`). The first questions it offers are in `src/components/example-questions.tsx`. When one missing fact would change the answer, the model ends with a line `TANYA: question | choice | choice`; `rag-answer.ts` turns it into the reply buttons under the newest answer (`src/components/asked-back.tsx`). A press sends the question with the chosen reply, like a typed message.

#### Try it on a test site

`scripts/chat-test.sh deploy` puts this checkout on a Worker of its own, `web-chat-test`, with its own index and no R2 bucket (`env.chat-test` in `wrangler.jsonc`). It holds only the laws listed in `LAWS` in the script, whose passages fit the free plan of Vectorize. Of the omnibus law in that list only `PARTIAL_PASAL` is indexed: its changes are already in the texts of the laws it changes. It reads and changes nothing of the live site. Comparisons and Lampiran pictures do not load there, because they are read from R2. Anyone with its address can open it and use the account's AI allowance.

```sh
cd web
node_modules/.bin/wrangler login   # once
scripts/chat-test.sh deploy        # prints the address; run it again after a change
scripts/chat-test.sh index         # after a change of LAWS, for a site that runs only on this computer
scripts/chat-test.sh delete        # removes the Worker and the index
```

#### Set up the live site

Create the Vectorize index and its metadata filter before deploying the Worker and before indexing, using an authenticated Wrangler session. A deploy without the index fails, and vectors stored before a metadata index exists are not covered by it:

```sh
cd web
dimensions="$(sed -n 's/^EMBEDDING_DIMENSIONS = //p' ../pipeline/scripts/index_rag.py)"
pnpm exec wrangler vectorize create hukum-rapih-law-rag --dimensions="$dimensions" --metric=cosine
pnpm exec wrangler vectorize create-metadata-index hukum-rapih-law-rag --property-name=law --type=string
```

The corpus needs the Workers Paid plan: on 2026-12-27 it had 305,386 passages, about 313 million stored vector dimensions, and the free plan stores 5 million.

The `AI`, `LAW_RAG`, and `RAG_LIMITER` bindings are declared in `wrangler.jsonc`. Add the repository secret `CLOUDFLARE_RAG_API_TOKEN` with Workers AI Read and Edit plus Vectorize Read and Write permissions; the **Index law RAG** workflow also uses the existing account ID and R2 access secrets.

That workflow runs after every **Deploy site** run on `main`, and by hand. `.github/scripts/index-rag.sh` reads the active release's passages from R2, embeds the ones that are new or changed (each under its law's name and pasal), upserts them, deletes the ones that are gone, waits for Vectorize to process the last mutation, then writes `rag-active-release` in R2. The chat declines requests until that marker matches `active-release`, so it is off from a deploy that changes the corpus until the workflow ends. What the index holds is recorded in `rag-index-state.txt` in R2; a failed run can be rerun safely and picks up from it. If the Vectorize index is deleted and created again, delete `rag-index-state.txt` and `rag-active-release` from R2 too, or the workflow takes the empty index for a full one.

The Worker applies an approximate Cloudflare rate limit and returns source links with answers. The answer model is instructed to stay within retrieved text; this does not guarantee legal accuracy and is not legal advice. Tests and builds do not call Cloudflare AI or Vectorize, which have no local simulator, and `pnpm run dev` does not serve `/api/rag`, so the chat there shows an error.
