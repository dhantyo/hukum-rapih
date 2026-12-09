import { createMemo } from "solid-js";
import type * as v from "valibot";

import type { LawRecord } from "../server/records/law.ts";
import { useHydratedSearch } from "./after-hydration.ts";
import { noteShown } from "./browser-comparison.ts";
import { preloadCollection } from "./collection-page.ts";
import { comparisonRequest, placeInText } from "./compare.ts";
import { ORIGINAL_TEXT } from "./paths.ts";
import { collectionComparisonQuery, lawQuery } from "./queries.ts";
import type { compareSearch } from "./schemas.ts";
import { isPresent } from "./text.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

const comparisonAsked = (law: LawRecord, search: CompareSearch) =>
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
 * text; undefined when it asks for none. */
export const useLawComparison = (
  record: () => LawRecord,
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
            asked.slug,
            await collectionComparisonQuery(asked.slug, asked.request)
          );

    return comparison === null || law.text === null
      ? undefined
      : placeInText(comparison, law.text);
  });
};

/** The collection whose merged text a law's address shows: its own, when the law is the base of a collection with a merged text (decision 0031). */
export const mergedSlug = (law: LawRecord) =>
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

    if (slug !== undefined && version !== ORIGINAL_TEXT) {
      preloadCollection(slug, version, search);
    } else {
      preloadLaw(path, search);
    }
  };

  void preload();
};
