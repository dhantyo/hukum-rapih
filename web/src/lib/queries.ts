import { query } from "@solidjs/router";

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
  getDraftReaderText,
  getDraftText,
  listDraftBills,
} from "./drafts";
import { getLawFirms } from "./law-firms.ts";
import { getLampiran, getLaw, getLawOverview, getLawText } from "./laws";
import { getLegalAidIndex, getProvinceLegalAid } from "./legal-aid.ts";
import { getTopic, listTopics } from "./topics.ts";

export const lawQuery = query(getLaw, "law");
export const lawTextQuery = query(getLawText, "law-text");
export const lampiranQuery = query(getLampiran, "lampiran");
export const overviewQuery = query(getLawOverview, "overview");
export const topicsQuery = query(listTopics, "topics");
export const topicQuery = query(getTopic, "topic");
export const legalAidIndexQuery = query(getLegalAidIndex, "legal-aid");

export const provinceLegalAidQuery = query(
  getProvinceLegalAid,
  "province-legal-aid"
);

export const lawFirmsQuery = query(getLawFirms, "law-firms");

export const collectionQuery = query(getCollection, "collection");
export const collectionTextQuery = query(getCollectionText, "collection-text");

const fetchComparison = async (slug: string, request: CompareRequest) =>
  await compareInBrowser(
    slug,
    request,
    async () => await getCollectionComparison(slug, request)
  );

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
