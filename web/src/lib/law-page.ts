import { isServer } from "@solidjs/web";
import type * as v from "valibot";

import { preloadCollection } from "./collection-page.ts";
import { comparisonRequest } from "./compare.ts";
import { tanggal } from "./labels.ts";
import type { OutlinedLaw } from "./laws.ts";
import type { MergedPage } from "./merged-view.ts";
import { LATEST, ORIGINAL_TEXT } from "./paths.ts";
import { collectionComparisonQuery, lawQuery } from "./queries.ts";
import type { compareSearch } from "./schemas.ts";
import { isPresent } from "./text.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

/** The title of a law's page: its name and citation, and its subject. */
export const pageTitle = (law: OutlinedLaw) => {
  const name =
    law.shortName === undefined ? law.cite : `${law.shortName} (${law.cite})`;

  return isPresent(law.subject) ? `${name} tentang ${law.subject}` : name;
};

/** The title of the page of one of a law's texts: `latest`, `asli` or a date. */
export const versionTitle = (law: OutlinedLaw, version: string) => {
  if (version === LATEST) {
    return pageTitle(law);
  }

  return version === ORIGINAL_TEXT
    ? `${pageTitle(law)} (teks asli)`
    : `${pageTitle(law)} (versi ${tanggal(version)})`;
};

/** What the page of a merged text, `version` (`latest` or a date), takes from the record of the law it belongs to. */
export const mergedPage = (law: OutlinedLaw, version: string) =>
  ({
    at: "text",
    comparable: law.family?.comparable === true,
    dated: version === LATEST ? undefined : version,
    lampiran: { law: law.path, names: law.lampiran ?? [] },
    topics: law.topik,
  }) satisfies MergedPage;

/** The collection whose merged text a law's address shows: its own, when the law is the base of a collection with a merged text (decision 0038). */
export const mergedSlug = (law: OutlinedLaw) =>
  law.family?.isBase === true && isPresent(law.family.latestHref)
    ? law.family.slug
    : undefined;

/** What a law's address reads for `version` (`latest`, `asli` or a date): the collection's merged text, or the law's own. */
export const preloadLawAddress = (path: string, version: string) => {
  const preload = async () => {
    const law = await lawQuery(path);
    const slug = law === null ? undefined : mergedSlug(law);

    if (slug !== undefined && version !== ORIGINAL_TEXT) {
      preloadCollection(slug, version);
    }
  };

  void preload();
};

/** What a law's comparison address reads: the law, its collection and, in the browser only, the comparison `search` asks for. */
export const preloadLawComparison = (path: string, search: CompareSearch) => {
  const preload = async () => {
    const law = await lawQuery(path);
    const slug = law === null ? undefined : mergedSlug(law);

    if (slug === undefined) {
      return;
    }

    preloadCollection(slug, LATEST);

    // WARNING: a comparison is built in the browser from the published pair files, never on the server (decision 0055).
    if (!isServer) {
      void collectionComparisonQuery(slug, comparisonRequest(search));
    }
  };

  void preload();
};
