import { prerendered } from "@solidjs/prerender";
import { GET } from "@solidjs/web/server-functions";
import * as v from "valibot";

import { readDraftBillComparison } from "../server/draft-comparison.ts";
import { readDraftComparison } from "../server/records/draft-comparison.ts";
import type { DraftRecord } from "../server/records/draft.ts";
import { readDraftBill, readDraftText } from "../server/records/draft.ts";
import { readDraftListings } from "../server/records/listings.ts";
import type { CompareRequest } from "./compare.ts";
import { draftDocumentId, draftPair, slug } from "./schemas.ts";
import { outlineOf } from "./text-outline.ts";
import type { TextOutline } from "./text-outline.ts";

export const listDraftBills = prerendered(async () => {
  "use server";

  return await readDraftListings();
});

export const getDraftBill = prerendered(async (billSlug: string) => {
  "use server";

  return v.is(slug, billSlug) ? await readDraftBill(billSlug) : null;
});

/** A draft document's page without its text, which ships as the markup of `getDraftTextView`. */
export type OutlinedDraftText = Omit<DraftRecord, "text"> & {
  text: TextOutline;
};

export const getDraftText = prerendered(
  async (billSlug: string, id: string) => {
    "use server";

    if (!v.is(slug, billSlug) || !v.is(draftDocumentId, id)) {
      return null;
    }

    const record = await readDraftText(billSlug, id);

    return record === null
      ? null
      : ({
          ...record,
          text: outlineOf(record.text),
        } satisfies OutlinedDraftText);
  }
);

/** A draft document's whole text, for the pasal a comparison of the bill leaves unchanged. */
export const getDraftReaderText = prerendered(
  async (billSlug: string, id: string) => {
    "use server";

    const record =
      v.is(slug, billSlug) && v.is(draftDocumentId, id)
        ? await readDraftText(billSlug, id)
        : null;

    return record === null ? null : { text: record.text };
  }
);

export const getDraftBillComparison = GET(
  async (billSlug: string, request: CompareRequest) => {
    "use server";

    return v.is(slug, billSlug)
      ? await readDraftBillComparison(billSlug, request)
      : null;
  }
);

export const getDraftComparison = prerendered(
  async (billSlug: string, pair: string) => {
    "use server";

    if (!v.is(slug, billSlug) || !v.is(draftPair, pair)) {
      return null;
    }

    return await readDraftComparison(billSlug, pair);
  }
);
