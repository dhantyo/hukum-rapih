import * as v from "valibot";

import { draftPairFile } from "../../lib/pair-records.ts";
import { parseRecord } from "../../lib/parse-record.ts";
import { readActiveReleaseText } from "../corpus.ts";

const comparison = v.object({
  older: v.object({ id: v.string() }),
  newer: v.object({ id: v.string() }),
  ...draftPairFile.entries,
});

/** A bill's pair file, `pair` being `<older>...<newer>`; null when the bill has none. */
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
