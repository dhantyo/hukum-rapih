import { isServer } from "@solidjs/web";
import { createMemo } from "solid-js";
import type * as v from "valibot";

import type { PasalNote } from "../server/records/law.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { useHydratedSearch, withoutVersions } from "./after-hydration.ts";
import { noteShown } from "./browser-comparison.ts";
import { preloadCollection } from "./collection-page.ts";
import { comparisonRequest, placeInText } from "./compare.ts";
import type { LawComparison } from "./compare.ts";
import type { OutlinedLaw } from "./laws.ts";
import { ORIGINAL_TEXT } from "./paths.ts";
import {
  collectionComparisonQuery,
  lawQuery,
  lawTextQuery,
} from "./queries.ts";
import type { compareSearch } from "./schemas.ts";
import { isPresent } from "./text.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

/** A comparison placed in a law's own text, with that text and its notes. */
export interface ComparedLaw {
  comparison: LawComparison;
  text: ReaderText;
  notes: Record<string, PasalNote[]>;
}

const comparisonAsked = (law: OutlinedLaw, search: CompareSearch) =>
  search.v !== undefined && law.family?.comparable === true && law.text !== null
    ? { slug: law.family.slug, request: comparisonRequest(search) }
    : undefined;

const preloadComparison = async (path: string, search: CompareSearch) => {
  const law = await lawQuery(path);
  const asked = law === null ? undefined : comparisonAsked(law, search);

  if (asked !== undefined) {
    await collectionComparisonQuery(asked.slug, asked.request);
  }
};

export const preloadLaw = (path: string, search: CompareSearch) => {
  void Promise.allSettled([preloadComparison(path, search)]);
};

/** The comparison of the law's collection that the address asks for, placed in the law's own
 * text, with that text and its notes; undefined when it asks for none. */
export const useLawComparison = (
  record: () => OutlinedLaw,
  search: () => CompareSearch
) => {
  const hydratedSearch = useHydratedSearch(search);

  return createMemo(async () => {
    const law = record();
    const asked = comparisonAsked(law, hydratedSearch());

    const comparison =
      asked === undefined
        ? null
        : noteShown(
            "collections",
            asked.slug,
            await collectionComparisonQuery(asked.slug, asked.request)
          );

    const full = comparison === null ? null : await lawTextQuery(law.path);

    return comparison === null || full === null
      ? undefined
      : ({
          ...full,
          comparison: placeInText(comparison, full.text),
        } satisfies ComparedLaw);
  });
};

/** The collection whose merged text a law's address shows: its own, when the law is the base of a collection with a merged text (decision 0038). */
export const mergedSlug = (law: OutlinedLaw) =>
  law.family?.isBase === true && isPresent(law.family.latestHref)
    ? law.family.slug
    : undefined;

/** What a law's address reads for `version` (`latest`, `asli` or a date): the collection's merged text, or the law's own. */
export const preloadLawAddress = (
  path: string,
  version: string,
  search: CompareSearch
) => {
  const preload = async () => {
    const law = await lawQuery(path);
    const slug = law === null ? undefined : mergedSlug(law);
    // WARNING: the server answers the address without `v`, as the page renders it; the browser adds `v` after hydration.
    const asked = isServer ? withoutVersions(search) : search;

    if (slug !== undefined && version !== ORIGINAL_TEXT) {
      preloadCollection(slug, version, asked);
    } else {
      preloadLaw(path, asked);
    }
  };

  void preload();
};
