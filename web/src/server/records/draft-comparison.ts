import * as v from "valibot";

import { draftPairFile } from "../../lib/pair-records.ts";
import { parseRecord } from "../../lib/parse-record.ts";
import { readActiveReleaseText } from "../corpus.ts";
import { draftDocument } from "./draft.ts";

const comparison = v.object({
  name: v.string(),
  title: v.string(),
  older: draftDocument,
  newer: draftDocument,
  ...draftPairFile.entries,
});

export type DraftComparison = v.InferOutput<typeof comparison>;

export type DraftComparisonRow = DraftComparison["rows"][number];

export type DraftComparisonLine = DraftComparisonRow["lines"][number];

export const readDraftComparison = async (billSlug: string, pair: string) => {
  const text = await readActiveReleaseText(
    `drafts/${billSlug}/comparisons/${pair}.json`
  );

  if (text === null) {
    return null;
  }

  const record = parseRecord(
    comparison,
    text,
    `draft comparison ${billSlug}/${pair}`
  );

  if (`${record.older.id}...${record.newer.id}` !== pair) {
    throw new Error(`Published comparison does not match ${billSlug}/${pair}`);
  }

  return record;
};
