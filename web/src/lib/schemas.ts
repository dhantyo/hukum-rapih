import * as v from "valibot";

import { lawyerTopic } from "./lawyer-topics.ts";

/**
 * The kinds of law the site has pages for, in their order on `/peraturan/` (decision 0046), highest
 * first (UU 12/2011 Pasal 7). A law's address is `/<jenis>/<nomor>/<tahun>/`, or `/<jenis>/<tahun>/` for one with no number (`NUMBERLESS_JENIS`), so adding a kind here (and
 * its label and citation word in `JENIS`) is the web's side of publishing it; the pipeline must write
 * its pages first.
 */
export const SITE_JENIS = [
  "uud",
  "uud-perubahan",
  "uu",
  "perppu",
  "pp",
  "perpres",
] as const;

export type SiteJenis = (typeof SITE_JENIS)[number];

export const siteJenis = v.picklist(SITE_JENIS);

/** The kinds with no number: the UUD 1945's address is `/uud/1945/` (decision 0063). */
export const NUMBERLESS_JENIS = ["uud"] as const satisfies readonly SiteJenis[];

const numberless = v.picklist(NUMBERLESS_JENIS);

const numbered = v.picklist(
  SITE_JENIS.filter((jenis) => !v.is(numberless, jenis))
);

const JENIS_PATTERN = SITE_JENIS.join("|");
const NUMBERED_PATTERN = numbered.options.join("|");
const NUMBERLESS_PATTERN = NUMBERLESS_JENIS.join("|");
const LAW_PATH = String.raw`/(?:(?:${NUMBERED_PATTERN})/\d+|${NUMBERLESS_PATTERN})/\d{4}/`;
const SLUG = "[a-z0-9-]+";
const DRAFT_DOCUMENT_ID = "[a-z0-9_-]+";
const DRAFT_PAIR = `${DRAFT_DOCUMENT_ID}\\.\\.\\.${DRAFT_DOCUMENT_ID}`;
const VERSION_DATE = String.raw`\d{4}-\d{2}-\d{2}`;

/** The segment after a document's address where its versions are compared (decision 0055). It is not a `versi` (`asli` or a date), a Lampiran or a bill's document id (which starts `ruu_`), so no other address takes it. */
export const COMPARE_SEGMENT = "bandingkan";

/** The segment before a pasal's own in the address where it is read alone (decision 0093). */
export const PASAL_SEGMENT = "pasal";

const PASAL_KEY = "[A-Za-z0-9_.-]{1,80}";
const PASAL_PATH = `(?<text>(?<law>${LAW_PATH})(?:(?:asli|${VERSION_DATE})/)?)${PASAL_SEGMENT}/(?<pasal>${PASAL_KEY})/`;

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

const lawNumber = matching(String.raw`\d+`);

/** What the router asks of each segment of a law's address, `/<jenis>/<nomor>?/<tahun>/<versi>?`, so no
 * other page of the site is taken for a law. The number is left out only by a law that has none
 * (`/uud/1945/`, decision 0063): a year is four digits and no law's number is, so `/uu/4/2009/` cannot
 * be read as a year and a version. */
export const lawRouteFilters = {
  jenis: (jenis: string) => v.is(siteJenis, jenis),
  nomor: (nomor: string) => v.is(lawNumber, nomor),
  tahun: (tahun: string) => v.is(year, tahun),
  versi: (versi: string) => v.is(lawVersion, versi),
};

const pasalKeySegment = matching(PASAL_KEY);

/** As `lawRouteFilters`, for the address of one pasal of a law's text. */
export const pasalRouteFilters = {
  ...lawRouteFilters,
  pasal: (pasal: string) => v.is(pasalKeySegment, pasal),
};

/** The parts of a pasal's address, `<the text's address>pasal/<pasal>/`: groups `text`, `law` and `pasal`. */
export const PASAL_ADDRESS = new RegExp(`^${PASAL_PATH}$`, "u");

const VERSION_ID = "[a-z0-9_-]+";
const RELEASE_ID = "[a-z0-9][a-z0-9-]{0,63}";
const COMPARISON_FILE = `(?:index|${VERSION_ID}\\.\\.\\.${VERSION_ID})`;

export const releaseId = matching(RELEASE_ID);

/** A kept picture of a Lampiran (decision 0024), served from the corpus bucket's `pictures/`. */
export const picturePath = matching(
  String.raw`/gambar/(?:${JENIS_PATTERN})/\d{4}/[a-z0-9_-]+-[1-9]\d{0,3}\.webp`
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

/** An amending law, at the pasal of an omnibus law that makes the change (decision 0084). */
export const amendingLawLink = matching(
  "/[a-z-]+/[a-z0-9]+/\\d{4}/(?:#pasal-[a-z0-9]+)?",
  "iu"
);

export const webLink = v.pipe(v.string(), v.url(), v.regex(/^https?:\/\//u));

/** What an omnibus law changed in a law whose text here does not hold it: `pasal` of the omnibus law makes the change (decision 0083). */
export const unreadChange = v.object({
  label: v.string(),
  subject: v.string(),
  pasal: v.string(),
  enactedBy: v.optional(v.string()),
  href: v.optional(amendingLawLink),
});

/** An MK ruling that the whole of a law does not bind, read out on `date` (decision 0068): its PDF on BPK. */
export const mkRuling = v.object({
  putusan: v.string(),
  url: webLink,
  date: v.pipe(v.string(), v.isoDate()),
  dateLabel: v.string(),
});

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
  matching(
    "/(?:tentang/|tanya/|peraturan/|topik/|bantuan-hukum/|kantor-hukum/)?"
  ),
  matching(`/(?:ruu|topik|bantuan-hukum)/${SLUG}/`),
]);

/** A phone number a phone can dial. */
export const telLink = matching(String.raw`tel:\+?\d+`);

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
});

export const regulationJenis = v.picklist(["", ...SITE_JENIS, "ruu"]);

export const regulationStatus = v.picklist([
  "",
  "berlaku",
  "tidak_berlaku",
  "ruu",
]);

/** The `/peraturan/` search text, the text looked for in the number and title columns, the filters and the page; a value that does not parse falls back to its default. */
export const regulationsSearch = v.object({
  q: v.optional(searchText, ""),
  nomor: v.optional(searchText, ""),
  judul: v.optional(searchText, ""),
  jenis: v.fallback(regulationJenis, ""),
  tahun: v.fallback(year, ""),
  status: v.fallback(regulationStatus, ""),
  halaman: v.fallback(
    v.pipe(v.string(), v.regex(/^[1-9]\d*$/u), v.transform(Number)),
    1
  ),
});

/** The problem and the province of `/kantor-hukum/` (decision 0107); a value that does not parse means all. */
export const lawFirmsSearch = v.object({
  topik: v.fallback(v.picklist(["", ...lawyerTopic.options]), ""),
  provinsi: v.fallback(slug, ""),
});

export type LawFirmsSearch = v.InferOutput<typeof lawFirmsSearch>;

export type RegulationsSearch = v.InferOutput<typeof regulationsSearch>;
