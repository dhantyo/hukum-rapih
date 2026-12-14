import { query } from "@solidjs/router";
import { isServer } from "@solidjs/web";

import {
  compareDraftInBrowser,
  compareInBrowser,
} from "./browser-comparison.ts";
import {
  getCollection,
  getCollectionComparison,
  getCollectionText,
} from "./collections";
import { draftVersions } from "./compare.ts";
import type { CompareRequest } from "./compare.ts";
import {
  getDraftBill,
  getDraftBillComparison,
  getDraftComparison,
  getDraftReaderText,
  getDraftText,
  listDraftBills,
} from "./drafts";
import { getLampiran, getLaw, getLawOverview, getLawText } from "./laws";

export const lawQuery = query(getLaw, "law");
export const lawTextQuery = query(getLawText, "law-text");
export const lampiranQuery = query(getLampiran, "lampiran");
export const overviewQuery = query(getLawOverview, "overview");
export const collectionQuery = query(getCollection, "collection");
export const collectionTextQuery = query(getCollectionText, "collection-text");

const fetchComparison = async (slug: string, request: CompareRequest) => {
  if (isServer) {
    return await getCollectionComparison(slug, request);
  }

  return await compareInBrowser(
    slug,
    request,
    async () => await getCollectionComparison(slug, request)
  );
};

export const collectionComparisonQuery = query(
  fetchComparison,
  "collection-comparison"
);

export const draftBillsQuery = query(listDraftBills, "drafts");
export const draftBillQuery = query(getDraftBill, "draft");
export const draftTextQuery = query(getDraftText, "draft-text");

export const draftReaderTextQuery = query(
  getDraftReaderText,
  "draft-reader-text"
);

const fetchDraftComparison = async (slug: string, request: CompareRequest) => {
  if (isServer) {
    return await getDraftBillComparison(slug, request);
  }

  const bill = await draftBillQuery(slug);

  return bill === null
    ? null
    : await compareDraftInBrowser(
        slug,
        request,
        draftVersions(bill.documents),
        async () => await getDraftBillComparison(slug, request)
      );
};

export const draftBillComparisonQuery = query(
  fetchDraftComparison,
  "draft-bill-comparison"
);

export const draftComparisonQuery = query(
  getDraftComparison,
  "draft-comparison"
);
