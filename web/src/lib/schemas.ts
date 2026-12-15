import * as v from "valibot";

/**
 * The kinds of law the site has pages for, in their order on `/peraturan/` (decision 0046). A law's
 * address is `/<jenis>/<nomor>/<tahun>/`, so adding a kind here (and its label and citation word in `JENIS`)
 * is the web's side of publishing it; the pipeline must write its pages first.
 */
export const SITE_JENIS = ["uu", "perppu"] as const;

export type SiteJenis = (typeof SITE_JENIS)[number];

export const siteJenis = v.picklist(SITE_JENIS);

const JENIS_PATTERN = SITE_JENIS.join("|");
const LAW_PATH = String.raw`/(?:${JENIS_PATTERN})/\d+/\d{4}/`;
const SLUG = "[a-z0-9-]+";
const DRAFT_DOCUMENT_ID = "[a-z0-9_-]+";
const DRAFT_PAIR = `${DRAFT_DOCUMENT_ID}\\.\\.\\.${DRAFT_DOCUMENT_ID}`;
const VERSION_DATE = String.raw`\d{4}-\d{2}-\d{2}`;

/** The segment after a document's address where its versions are compared (decision 0055). It is not a `versi` (`asli` or a date), a Lampiran or a bill's document id (which starts `ruu_`), so no other address takes it. */
export const COMPARE_SEGMENT = "bandingkan";

const matching = (source: string, flags = "u") =>
  v.pipe(v.string(), v.regex(new RegExp(`^${source}$`, flags)));

export const lawPath = matching(LAW_PATH);

/** A law's Lampiran, numbered from 1 in printed order, or one of the pages of a long one. */
export const lampiranNumber = matching(String.raw`[1-9]\d{0,2}`);
export const year = matching(String.raw`\d{4}`);
export const slug = matching(SLUG);
export const draftDocumentId = matching(DRAFT_DOCUMENT_ID);
export const collectionVersion = matching(`(?:latest|${VERSION_DATE})`);

/** The version segment of a law's address: its original text or a merged version's date. */
export const lawVersion = matching(`(?:asli|${VERSION_DATE})`);

/** What the router asks of the first and the last segment of a law's address, `/<jenis>/<nomor>/<tahun>/<versi>?`, so no other page of the site is taken for a law. */
export const lawRouteFilters = {
  jenis: (jenis: string) => v.is(siteJenis, jenis),
  versi: (versi: string) => v.is(lawVersion, versi),
};

const VERSION_ID = "[a-z0-9_-]+";
const RELEASE_ID = "[a-z0-9][a-z0-9-]{0,63}";
const COMPARISON_FILE = `(?:index|${VERSION_ID}\\.\\.\\.${VERSION_ID})`;

export const releaseId = matching(RELEASE_ID);

/** A kept picture of a Lampiran (decision 0024), served from the corpus bucket's `pictures/`. */
export const picturePath = matching(
  String.raw`/gambar/(?:${JENIS_PATTERN})/\d{4}/[a-z0-9_]+-[1-9]\d{0,3}\.webp`
);

/** A published file of a comparison, served to the browser from a release's own address: a
 * collection's `index` (the versions) or `<older>...<newer>` (the pasal that differ between two),
 * or a bill's `<older>...<newer>` (every pasal of the two documents). */
export const comparisonFilePath = matching(
  `/data/${RELEASE_ID}/(?:collections/${SLUG}/comparisons/${COMPARISON_FILE}|drafts/${SLUG}/comparisons/${DRAFT_PAIR})\\.json`
);

const compareVersions = v.pipe(
  v.string(),
  v.regex(new RegExp(`^(?:${VERSION_ID}(?:,${VERSION_ID})?)?$`, "u")),
  v.maxLength(1024)
);

/** The versions a page compares: `v` lists at most two, left to right (more is not valid).
 * One version stands for it against the one before it; an empty `v` for the first against the
 * latest. */
export const compareRequest = v.object({ v: v.optional(compareVersions) });

export const internalLink = matching(
  `/[a-z-]+/[a-z0-9_-]+(?:/(?:\\d{4}|${VERSION_DATE}))?/`,
  "iu"
);

export const webLink = v.pipe(v.string(), v.url(), v.regex(/^https?:\/\//u));

export const searchHitLink = matching(
  `/(?:${JENIS_PATTERN}|koleksi|ruu)/[a-z0-9./_-]+(?:#[a-z0-9_.:%-]+)?`,
  "iu"
);

export const collectionComparisonPath = matching(
  `/koleksi/${SLUG}/perubahan\\.json`
);

export const publicDocumentPath = v.union([
  matching(`${LAW_PATH}(?:(?:asli|${VERSION_DATE}|${COMPARE_SEGMENT})/)?`),
  matching(String.raw`${LAW_PATH}lampiran/[1-9]\d{0,2}/(?:[1-9]\d{0,2}/)?`),
  matching(`/ruu/${SLUG}/${DRAFT_DOCUMENT_ID}/`),
]);

export const staticPagePath = v.union([
  publicDocumentPath,
  matching("/(?:tentang/|peraturan/)?"),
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
  v: v.fallback(v.optional(v.string()), undefined),
  pasal: v.fallback(v.optional(v.string()), undefined),
});

export const regulationJenis = v.picklist(["", ...SITE_JENIS, "ruu"]);

export const regulationStatus = v.picklist([
  "",
  "berlaku",
  "tidak_berlaku",
  "ruu",
]);

/** The `/peraturan/` search text, filters and page; a value that does not parse falls back to its default. */
export const regulationsSearch = v.object({
  q: v.optional(searchText, ""),
  jenis: v.fallback(regulationJenis, ""),
  tahun: v.fallback(year, ""),
  status: v.fallback(regulationStatus, ""),
  halaman: v.fallback(
    v.pipe(v.string(), v.regex(/^[1-9]\d*$/u), v.transform(Number)),
    1
  ),
});

export type RegulationsSearch = v.InferOutput<typeof regulationsSearch>;
