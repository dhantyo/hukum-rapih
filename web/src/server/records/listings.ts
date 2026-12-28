import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import { draftDocumentId, lawPath, slug } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";

export const lawRow = v.object({
  u: lawPath,
  title: v.string(),
  short: v.nullable(v.string()),
  cite: v.string(),
  status: v.nullable(v.object({ key: v.string(), label: v.string() })),
  date: v.nullable(v.string()),
  changed: v.number(),
  amends: v.array(v.string()),
  hasText: v.boolean(),
});

const latestRow = v.object({ ...lawRow.entries, revokes: v.array(v.string()) });

const overview = v.object({
  recent: v.array(lawRow),
  latest: v.array(latestRow),
});

const draftListing = v.object({
  slug,
  name: v.string(),
  title: v.string(),
  versions: v.number(),
  last: v.nullable(
    v.object({
      stage: v.string(),
      note: v.nullable(v.string()),
      date: v.string(),
    })
  ),
  changes: v.nullable(v.object({ from: draftDocumentId, to: draftDocumentId })),
});

export type LawRow = v.InferOutput<typeof lawRow>;

/** `recent` holds the laws of the highest year and number, which open the Peraturan list; `latest` the laws last enacted, newest first, with the laws each repeals as a whole. */
export type LawOverview = v.InferOutput<typeof overview>;

export type DraftListing = v.InferOutput<typeof draftListing>;

export const readLawOverview = async () => {
  const text = await readActiveReleaseText("listings/overview.json");

  if (text === null) {
    throw new Error("The active release has no law overview");
  }

  return parseRecord(overview, text, "law overview");
};

export const readDraftListings = async () => {
  const text = await readActiveReleaseText("listings/drafts.json");

  if (text === null) {
    throw new Error("The active release has no draft listing");
  }

  return parseRecord(v.array(draftListing), text, "draft listing");
};
