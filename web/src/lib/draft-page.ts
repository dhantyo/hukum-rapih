import { isServer } from "@solidjs/web";
import { createMemo } from "solid-js";
import type * as v from "valibot";

import type { DraftBill } from "../server/records/draft.ts";
import { noteShown } from "./browser-comparison.ts";
import { hasUnchanged } from "./compare-span.ts";
import { comparisonRequest, draftVersions } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import {
  draftBillComparisonQuery,
  draftBillQuery,
  draftReaderTextQuery,
  draftTextQuery,
} from "./queries.ts";
import type { compareSearch } from "./schemas.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

const newestDocumentId = (bill: DraftBill | null | undefined) =>
  draftVersions(bill?.documents ?? []).at(-1)?.id;

const preloadNewestText = async (slug: string) => {
  const id = newestDocumentId(await draftBillQuery(slug));

  if (id !== undefined) {
    await draftTextQuery(slug, id);
  }
};

/** The text of the bill's newest document with text, which its address shows; null when no
 * document has any. */
export const useNewestDraftText = (
  slug: () => string,
  bill: () => DraftBill | null | undefined
) => {
  const id = createMemo(() => newestDocumentId(bill()));

  return createMemo(async () => {
    const newest = id();

    return newest === undefined ? null : await draftTextQuery(slug(), newest);
  });
};

/** Reads what the bill's address will show: its record and the text of its newest document. */
export const preloadDraft = (slug: string) => {
  void preloadNewestText(slug);
};

/** Reads what the bill's comparison address will show: its record and, in the browser only, the comparison `search` asks for. */
export const preloadDraftComparison = (slug: string, search: CompareSearch) => {
  void draftBillQuery(slug);

  // WARNING: a comparison is built in the browser from the published pair files, never on the server (decision 0055).
  if (!isServer) {
    void draftBillComparisonQuery(slug, comparisonRequest(search));
  }
};

/** The comparison of the bill's documents that `search` asks for. */
export const useDraftComparison = (
  slug: () => string,
  search: () => CompareSearch
) =>
  createMemo(async () =>
    noteShown(
      "drafts",
      slug(),
      await draftBillComparisonQuery(slug(), comparisonRequest(search()))
    )
  );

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
