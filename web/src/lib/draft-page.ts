import { isServer } from "@solidjs/web";
import { createMemo } from "solid-js";
import type * as v from "valibot";

import { useHydratedSearch, withoutVersions } from "./after-hydration.ts";
import { noteShown } from "./browser-comparison.ts";
import { hasUnchanged } from "./compare-span.ts";
import { comparisonRequest } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import {
  draftBillComparisonQuery,
  draftBillQuery,
  draftReaderTextQuery,
} from "./queries.ts";
import type { compareSearch } from "./schemas.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

/** Reads what the bill page will show: the bill and, in the browser, the comparison `search` asks
 * for. The server answers the address without `v`, as the page renders it. */
export const preloadDraft = (slug: string, search: CompareSearch) => {
  void draftBillQuery(slug);

  const asked = isServer ? withoutVersions(search) : search;

  if (asked.v !== undefined) {
    void draftBillComparisonQuery(slug, comparisonRequest(asked));
  }
};

/** The comparison of the bill's documents that `search` asks for; null when it asks for none,
 * which is all the server and the first render of a page ever see. */
export const useDraftComparison = (
  slug: () => string,
  search: () => CompareSearch
) => {
  const hydratedSearch = useHydratedSearch(search);

  return createMemo(async () => {
    const asked = hydratedSearch();

    return asked.v === undefined
      ? null
      : noteShown(
          "drafts",
          slug(),
          await draftBillComparisonQuery(slug(), comparisonRequest(asked))
        );
  });
};

const newestChosen = (comparison: Comparison) =>
  comparison.versions.findLast((version) =>
    comparison.chosen.includes(version.id)
  )?.id;

/** The text of the newer of the two compared documents, which holds the pasal the comparison
 * leaves unchanged; read only when there are some, and undefined until it is. */
export const useDraftUnchangedText = (
  slug: () => string,
  comparison: () => Comparison | null | undefined
) =>
  createMemo(async () => {
    const compared = comparison();
    const id = compared ? newestChosen(compared) : undefined;

    const record =
      compared && id !== undefined && hasUnchanged(compared.rows)
        ? await draftReaderTextQuery(slug(), id)
        : null;

    return record?.text;
  });
