import * as v from "valibot";

import { citeLaw } from "./labels.ts";
import {
  COMPARE_SEGMENT,
  PASAL_ADDRESS,
  PASAL_SEGMENT,
  publicDocumentPath,
  SITE_JENIS,
  siteJenis,
} from "./schemas.ts";
import type { LawFirmsSearch } from "./schemas.ts";

/**
 * The fields of an address's query string (`location.search`), the last value of a repeated key.
 * The router's own `location.query` makes a memo for each key the first time it is read, under the
 * router's owner, which Solid warns of (`RUN_WITH_ANCESTOR_OWNER`) and which can shift hydration ids.
 */
export const queryOf = (search: string) =>
  Object.fromEntries(new URLSearchParams(search));

export const slashed = (path: { toString: () => string }) => {
  const href = path.toString();

  return href.endsWith("/") ? href : `${href}/`;
};

/** A law's address from its route's segments; a law with no number (the UUD) has none. */
export const lawUrl = (params: {
  jenis: string;
  nomor?: string;
  tahun: string;
}) =>
  `/${params.jenis}/${params.nomor === undefined ? "" : `${params.nomor}/`}${params.tahun}/`;

/** Whether `href` is an address of one of the kinds of law the site has pages for. */
export const isLawHref = (href: string) =>
  SITE_JENIS.some((jenis) => href.startsWith(`/${jenis}/`));

const LAW_URL = new RegExp(
  `^/(?<jenis>${SITE_JENIS.join("|")})/(?:(?<number>\\d+)/)?(?<year>\\d{4})/`,
  "u"
);

/** A law's citation from its address: "/uu/3/2011/" -> "UU 3/2011", "/uud/1945/" -> "UUD 1945"; none for any other address. */
export const lawCite = (href: string) => {
  const found = LAW_URL.exec(href)?.groups;

  return found === undefined
    ? undefined
    : citeLaw(v.parse(siteJenis, found.jenis), found.number, found.year);
};

/** The address of the law a link leads into, whatever page or pasal of it: "/uu/3/2011/asli/#pasal-5" -> "/uu/3/2011/". */
export const lawOf = (href: string) => LAW_URL.exec(href)?.[0];

/** The kind of a law from its address (`/uu/11/2008/`), which `lawPath` has checked. */
export const jenisOf = (path: string) => v.parse(siteJenis, path.split("/")[1]);

/** The page of a law's Lampiran ``number`` (from 1), and of its ``page`` (from 1) when it is
 * long; ``law`` is the law's path. */
export const lampiranUrl = (law: string, number: number, page = 1) =>
  `${law}lampiran/${number}/${page > 1 ? `${page}/` : ""}`;

/** The page of one province's legal aid organisations. */
export const legalAidUrl = (province: string) => `/bantuan-hukum/${province}/`;

/** The law firms, with the filters that are set. */
export const lawFirmsUrl = (search: LawFirmsSearch) => {
  const query = new URLSearchParams(
    Object.entries(search).filter(([, value]) => value !== "")
  ).toString();

  return `/kantor-hukum/${query === "" ? "" : `?${query}`}`;
};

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

/** The address of the text `version` (`latest`, `asli` or a date) of the law at `path`. */
export const lawTextUrl = (path: string, version: string) =>
  version === LATEST ? path : `${path}${version}/`;

/** The address of one pasal, read alone, of the text at `text` (decision 0093); `key` is its `PasalStop.key`. With an empty `text` it is relative to the whole text's page, whichever version that shows. */
export const pasalUrl = (text: string, key: string) =>
  `${text}${PASAL_SEGMENT}/${key}/`;

/** A pasal's address taken apart: the text it is in, that text's law and the pasal's key; none for any other address. */
export const pasalAddress = (pathname: string) => {
  const found = PASAL_ADDRESS.exec(slashed(pathname))?.groups;

  return found === undefined
    ? undefined
    : { text: found.text, law: found.law, key: found.pasal };
};

const PLAIN_NUMBER = /^[0-9a-z]{1,8}$/iu;

/** What a pasal's address says of the page before the law is read: "Pasal 27 UU 11/2008". */
export const pasalPageName = (address: { law: string; key: string }) => {
  const cite = lawCite(address.law) ?? "";

  return PLAIN_NUMBER.test(address.key)
    ? `Pasal ${address.key.toUpperCase()} ${cite}`
    : cite;
};

/** Whether a family's versions include a merged text, which moves the base law's own text to `asli/`. */
export const hasMergedVersion = (versions: { href?: string }[]) =>
  versions.some(
    (version) =>
      version.href !== undefined && COLLECTION_PAGE.test(version.href)
  );

/** Whether a page shows the text of a law or a bill document, whole, compared or one pasal of it: the
 * pages the font and size settings change. */
export const showsText = (pathname: string) =>
  v.is(publicDocumentPath, slashed(pathname)) ||
  pasalAddress(pathname) !== undefined;
