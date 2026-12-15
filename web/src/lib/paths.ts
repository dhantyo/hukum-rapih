import * as v from "valibot";

import { COMPARE_SEGMENT, SITE_JENIS, siteJenis } from "./schemas.ts";

export const slashed = (path: { toString: () => string }) => {
  const href = path.toString();

  return href.endsWith("/") ? href : `${href}/`;
};

export const lawUrl = (params: {
  jenis: string;
  nomor: string;
  tahun: string;
}) => `/${params.jenis}/${params.nomor}/${params.tahun}/`;

/** Whether `href` is an address of one of the kinds of law the site has pages for. */
export const isLawHref = (href: string) =>
  SITE_JENIS.some((jenis) => href.startsWith(`/${jenis}/`));

/** The kind of a law from its address (`/uu/11/2008/`), which `lawPath` has checked. */
export const jenisOf = (path: string) => v.parse(siteJenis, path.split("/")[1]);

/** The page of a law's Lampiran ``number`` (from 1), and of its ``page`` (from 1) when it is
 * long; ``law`` is the law's path. */
export const lampiranUrl = (law: string, number: number, page = 1) =>
  `${law}lampiran/${number}/${page > 1 ? `${page}/` : ""}`;

/** The path a bill's pages live under. */
export const DRAFT_PREFIX = "/ruu";

/** A bill's address, or the address of one of its documents. */
export const draftUrl = (draft: string, document?: string) =>
  `${DRAFT_PREFIX}/${draft}/${document === undefined ? "" : `${document}/`}`;

const compareQuery = (ids?: readonly string[]) =>
  ids === undefined ? "" : `?v=${ids.join(",")}`;

/** A law's comparison of two of its versions, left then right (decisions 0043 and 0055); with no `ids`, the first against the latest. `law` is the law's own path (`lawUrl`). */
export const lawCompareUrl = (law: string, ids?: readonly string[]) =>
  `${law}${COMPARE_SEGMENT}/${compareQuery(ids)}`;

/** A bill's comparison of two of its documents, left then right; with no `ids`, the first against the latest. */
export const draftCompareUrl = (draft: string, ids?: readonly string[]) =>
  `${draftUrl(draft)}${COMPARE_SEGMENT}/${compareQuery(ids)}`;

/** The version a law's address shows with no version segment: its newest text. */
export const LATEST = "latest";

/** The segment of a law's address that holds its original text when the address itself shows the merged text. */
export const ORIGINAL_TEXT = "asli";

const COLLECTION_PAGE =
  /^\/koleksi\/[a-z0-9-]+\/(?:(?<date>\d{4}-\d{2}-\d{2})\/)?$/u;

/**
 * Whether a version on a strip is the document's own: it has no address, or its address is under the
 * document's `base` or is a page of its collection. A version at another law's address is a law it
 * replaced (decision 0058), not a change of this one.
 */
export const isOwnVersion = (href: string | undefined, base: string) =>
  href === undefined || href.startsWith(base) || COLLECTION_PAGE.test(href);

/**
 * One address per law (decision 0038): a collection's page and its dated versions live under the
 * base law's path, and when that path shows the merged text the original moves to `asli/`. Any
 * other link is returned as it is.
 */
export const lawAddress = (href: string, base: string, merged: boolean) => {
  const collection = COLLECTION_PAGE.exec(href)?.groups;

  if (collection) {
    return collection.date === undefined ? base : `${base}${collection.date}/`;
  }

  return merged && href === base ? `${base}${ORIGINAL_TEXT}/` : href;
};

/** Whether a family's versions include a merged text, which moves the base law's own text to `asli/`. */
export const hasMergedVersion = (versions: { href?: string }[]) =>
  versions.some(
    (version) =>
      version.href !== undefined && COLLECTION_PAGE.test(version.href)
  );
