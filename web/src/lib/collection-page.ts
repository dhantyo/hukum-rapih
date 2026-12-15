import { createMemo } from "solid-js";
import type * as v from "valibot";

import { noteShown } from "./browser-comparison.ts";
import { comparisonRequest } from "./compare.ts";
import { collectionComparisonQuery, collectionQuery } from "./queries.ts";
import type { compareSearch } from "./schemas.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

export const preloadCollection = (slug: string, version: string) => {
  void collectionQuery(slug, version);
};

/** The comparison of the collection's versions that `search` asks for. Only the browser asks (it reads the published pair files): the server never renders a comparison (decision 0055). */
export const useCollectionComparison = (
  slug: () => string,
  search: () => CompareSearch
) =>
  createMemo(async () => {
    const name = slug();

    return noteShown(
      "collections",
      name,
      await collectionComparisonQuery(name, comparisonRequest(search()))
    );
  });
