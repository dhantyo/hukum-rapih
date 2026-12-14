import { isServer } from "@solidjs/web";

import {
  compareColumns,
  compareDrafts,
  pairOf,
  selectColumns,
} from "./compare.ts";
import type {
  CompareRequest,
  PairIds,
  PublishedComparison,
} from "./compare.ts";
import { draftPairFile, versionList, versionPair } from "./pair-records.ts";
import type {
  CollectionVersions,
  DraftPair,
  VersionPair,
} from "./pair-records.ts";
import { parseRecord } from "./parse-record.ts";
import { isPresent } from "./text.ts";

const INDEX_FILE = "index";

class MissingFileError extends Error {
  name = "MissingFileError";
}

/** What the files are of: a collection's versions, or a bill's documents. */
type Folder = "collections" | "drafts";

const versionLists = new Map<string, Promise<CollectionVersions | null>>();
const pairs = new Map<string, Promise<VersionPair>>();
const draftPairs = new Map<string, Promise<DraftPair>>();
const shown = new Map<string, PublishedComparison>();

let knownRelease: string | undefined = isPresent(import.meta.env.CORPUS_RELEASE)
  ? import.meta.env.CORPUS_RELEASE
  : undefined;

const fileUrl = (release: string, folder: Folder, slug: string, name: string) =>
  `/data/${release}/${folder}/${slug}/comparisons/${name}.json`;

const fetchText = async (url: string) => {
  const response = await fetch(url);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  return await response.text();
};

const once = async <Value>(
  cache: Map<string, Promise<Value>>,
  url: string,
  load: () => Promise<Value>
) => {
  const known = cache.get(url);

  if (known !== undefined) {
    return await known;
  }

  const started = load();

  cache.set(url, started);

  void started.catch(() => {
    cache.delete(url);
  });

  return await started;
};

const loadVersions = async (release: string, slug: string) => {
  const url = fileUrl(release, "collections", slug, INDEX_FILE);

  return await once(versionLists, url, async () => {
    const text = await fetchText(url);

    return text === null
      ? null
      : parseRecord(versionList, text, `collection versions ${slug}`).versions;
  });
};

const pairText = async (url: string) => {
  const text = await fetchText(url);

  if (text === null) {
    throw new MissingFileError(url);
  }

  return text;
};

const loadPair = async (
  release: string,
  slug: string,
  [older, newer]: PairIds
) => {
  const url = fileUrl(release, "collections", slug, `${older}...${newer}`);

  return await once(pairs, url, async () =>
    parseRecord(
      versionPair,
      await pairText(url),
      `version comparison ${slug} ${older}...${newer}`
    )
  );
};

const loadDraftPair = async (
  release: string,
  slug: string,
  [older, newer]: PairIds
) => {
  const url = fileUrl(release, "drafts", slug, `${older}...${newer}`);

  return await once(draftPairs, url, async () =>
    parseRecord(
      draftPairFile,
      await pairText(url),
      `draft comparison ${slug} ${older}...${newer}`
    )
  );
};

const buildComparison = async (
  release: string,
  slug: string,
  request: CompareRequest
) => {
  const versions = await loadVersions(release, slug);

  if (versions === null) {
    return null;
  }

  const ids = versions.map((version) => version.id);
  const selection = selectColumns(ids, request);

  const named = pairOf(ids, selection);
  const loaded = named === null ? null : await loadPair(release, slug, named);

  return { ...compareColumns(versions, selection, loaded), release };
};

const buildDraftComparison = async (
  release: string,
  slug: string,
  request: CompareRequest,
  versions: CollectionVersions
) => {
  const ids = versions.map((version) => version.id);
  const selection = selectColumns(ids, request);

  const named = pairOf(ids, selection);

  const loaded =
    named === null ? null : await loadDraftPair(release, slug, named);

  return { ...compareDrafts(versions, selection, loaded), release };
};

const shownKey = (folder: Folder, slug: string) => `${folder}/${slug}`;

/**
 * Notes a comparison the page shows, so the browser knows the release to fetch from and what
 * stays on screen when a later one cannot be loaded. The server keeps nothing between requests.
 */
export const noteShown = <Shown extends PublishedComparison | null | undefined>(
  folder: Folder,
  slug: string,
  comparison: Shown
) => {
  if (!isServer && comparison && comparison.failed !== true) {
    knownRelease = comparison.release;
    shown.set(shownKey(folder, slug), comparison);
  }

  return comparison;
};

const inBrowser = async (
  folder: Folder,
  slug: string,
  build: (release: string) => Promise<PublishedComparison | null>,
  readOnServer: () => Promise<PublishedComparison | null>
) => {
  const release = knownRelease;

  if (release === undefined) {
    return noteShown(folder, slug, await readOnServer());
  }

  try {
    const built = await build(release);

    return noteShown(folder, slug, built ?? (await readOnServer()));
  } catch (error) {
    if (error instanceof MissingFileError) {
      knownRelease = undefined;
    }

    const before = shown.get(shownKey(folder, slug));

    return before === undefined
      ? noteShown(folder, slug, await readOnServer())
      : { ...before, failed: true };
  }
};

/**
 * The comparison `request` asks for, built in the browser from the published files of the
 * release the page was rendered from (the same files and mapping as the server). Until a page
 * has shown a comparison there is no release to read from, so `readOnServer` answers, as it does
 * when the release has no comparison index (the collection has none, or the release is no longer
 * the active one). When a file cannot be loaded, the comparison already on screen is returned
 * marked `failed`.
 */
export const compareInBrowser = async (
  slug: string,
  request: CompareRequest,
  readOnServer: () => Promise<PublishedComparison | null>
) =>
  await inBrowser(
    "collections",
    slug,
    async (release) => await buildComparison(release, slug, request),
    readOnServer
  );

/**
 * The same for a bill: `versions` are its documents with text (`draftVersions`), which the page
 * already has, so only the pair file is fetched. A bill whose pair file is missing, or whose
 * release is no longer the active one, is answered by `readOnServer`.
 */
export const compareDraftInBrowser = async (
  slug: string,
  request: CompareRequest,
  versions: CollectionVersions,
  readOnServer: () => Promise<PublishedComparison | null>
) =>
  await inBrowser(
    "drafts",
    slug,
    async (release) =>
      await buildDraftComparison(release, slug, request, versions),
    readOnServer
  );
