import * as v from "valibot";

const LAW_PATH = String.raw`/uu/\d+/\d{4}/`;
const SLUG = "[a-z0-9-]+";
const DRAFT_DOCUMENT_ID = "[a-z0-9_-]+";
const DRAFT_PAIR = `${DRAFT_DOCUMENT_ID}\\.\\.\\.${DRAFT_DOCUMENT_ID}`;
const VERSION_DATE = String.raw`\d{4}-\d{2}-\d{2}`;

const matching = (source: string, flags = "u") =>
  v.pipe(v.string(), v.regex(new RegExp(`^${source}$`, flags)));

export const lawPath = matching(LAW_PATH);

/** A law's Lampiran, numbered from 1 in printed order, or one of the pages of a long one. */
export const lampiranNumber = matching(String.raw`[1-9]\d{0,2}`);
export const year = matching(String.raw`\d{4}`);
export const slug = matching(SLUG);
export const draftDocumentId = matching(DRAFT_DOCUMENT_ID);
export const draftPair = matching(DRAFT_PAIR);
export const versionDate = matching(VERSION_DATE);
export const collectionVersion = matching(`(?:latest|${VERSION_DATE})`);

const MAX_COLUMNS = 32;
const VERSION_ID = "[a-z0-9_-]+";
const RELEASE_ID = "[a-z0-9][a-z0-9-]{0,63}";
const COMPARISON_FILE = `(?:index|${VERSION_ID}\\.\\.\\.${VERSION_ID})`;

export const releaseId = matching(RELEASE_ID);

/** A kept picture of a Lampiran (decision 0024), served from the corpus bucket's `pictures/`. */
export const picturePath = matching(
  String.raw`/gambar/(?:uu|perppu)/\d{4}/[a-z0-9_]+-[1-9]\d{0,3}\.webp`
);

/** A published file of a collection's comparison, served to the browser from a release's own
 * address: `index` (the versions) or `<older>...<newer>` (the pasal that differ between two). */
export const comparisonFilePath = matching(
  `/data/${RELEASE_ID}/collections/${SLUG}/comparisons/${COMPARISON_FILE}\\.json`
);

const compareVersions = v.union([
  v.pipe(
    v.string(),
    v.regex(new RegExp(`^(?:${VERSION_ID}(?:,${VERSION_ID})*)?$`, "u")),
    v.maxLength(1024)
  ),
  v.pipe(v.array(matching(VERSION_ID)), v.maxLength(MAX_COLUMNS)),
]);

/** The versions a page compares: `v` lists any number of them, one column each, left to right.
 * One version stands for it against the one before it; an empty `v` for the first against the
 * latest. */
export const compareRequest = v.object({ v: v.optional(compareVersions) });

export const internalLink = matching(
  `/[a-z-]+/[a-z0-9_-]+(?:/(?:\\d{4}|${VERSION_DATE}))?/`,
  "iu"
);

export const lawAnchorLink = matching(
  `${LAW_PATH}(?:\\?v=[a-z0-9_-]+)?(?:#[a-z0-9_.:%-]+)?`,
  "iu"
);

export const webLink = v.pipe(v.string(), v.url(), v.regex(/^https?:\/\//u));

export const searchHitLink = matching(
  "/(?:uu|koleksi|ruu)/[a-z0-9./_-]+(?:#[a-z0-9_.:%-]+)?",
  "iu"
);

export const collectionComparisonPath = matching(
  `/koleksi/${SLUG}/perubahan\\.json`
);

export const publicDocumentPath = v.union([
  matching(LAW_PATH),
  matching(String.raw`${LAW_PATH}lampiran/[1-9]\d{0,2}/(?:[1-9]\d{0,2}/)?`),
  matching(`/koleksi/${SLUG}/(?:${VERSION_DATE}/)?`),
  matching(`/ruu/${SLUG}/${DRAFT_DOCUMENT_ID}/`),
  matching(`/ruu/${SLUG}/beda/${DRAFT_PAIR}/`),
]);

export const staticPagePath = v.union([
  publicDocumentPath,
  matching("/(?:tentang/|cari/|uu/|koleksi/|ruu/)?"),
  matching(String.raw`/uu/tahun/\d{4}/`),
  matching(`/ruu/${SLUG}/`),
]);

export const searchText = v.fallback(
  v.pipe(
    v.string(),
    v.trim(),
    v.transform((text) => text.slice(0, 200))
  ),
  ""
);

export const compareSearch = v.object({
  v: v.fallback(
    v.optional(v.union([v.string(), v.array(v.string())])),
    undefined
  ),
  pasal: v.fallback(v.optional(v.string()), undefined),
});

export const searchPage = v.object({ q: v.optional(searchText, "") });

export const regulationJenis = v.picklist(["", "uu", "ruu"]);

export const regulationStatus = v.picklist([
  "",
  "berlaku",
  "diubah",
  "tidak_berlaku",
  "ruu",
]);

/** The `/peraturan/` filters and page; a value that does not parse falls back to its default. */
export const regulationsSearch = v.object({
  jenis: v.fallback(regulationJenis, ""),
  tahun: v.fallback(year, ""),
  status: v.fallback(regulationStatus, ""),
  halaman: v.fallback(
    v.pipe(v.string(), v.regex(/^[1-9]\d*$/u), v.transform(Number)),
    1
  ),
});

export type RegulationsSearch = v.InferOutput<typeof regulationsSearch>;
