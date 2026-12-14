import type { CompareRequest, PublishedComparison } from "../lib/compare.ts";
import {
  compareDrafts,
  draftVersions,
  pairOf,
  selectColumns,
} from "../lib/compare.ts";
import { readActiveRelease } from "./corpus.ts";
import { readDraftComparison } from "./records/draft-comparison.ts";
import { readDraftBill } from "./records/draft.ts";

/**
 * The comparison of a bill's documents that `request` asks for, read from the published pair of
 * the two columns (stored older document first); null when the bill is not known. `request` comes
 * from the address, so it is checked here.
 */
export const readDraftBillComparison = async (
  slug: string,
  request: CompareRequest
) => {
  const release = await readActiveRelease();
  const bill = await readDraftBill(slug);

  if (bill === null) {
    return null;
  }

  const versions = draftVersions(bill.documents);
  const ids = versions.map((version) => version.id);
  const selection = selectColumns(ids, request);
  const named = pairOf(ids, selection);

  const pair =
    named === null ? null : await readDraftComparison(slug, named.join("..."));

  if (named !== null && pair === null) {
    throw new Error(
      `Published comparison is missing: ${slug} ${named.join("...")}`
    );
  }

  return {
    ...compareDrafts(versions, selection, pair),
    release,
  } satisfies PublishedComparison;
};
