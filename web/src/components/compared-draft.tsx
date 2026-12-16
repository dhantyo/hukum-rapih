import { createEffect, createMemo, isPending } from "solid-js";
import type * as v from "valibot";

import { billView } from "../lib/bill-view.ts";
import {
  useDraftComparison,
  useDraftUnchangedText,
} from "../lib/draft-page.ts";
import { useLandOnHash } from "../lib/land-on-hash.ts";
import type { compareSearch } from "../lib/schemas.ts";
import type { DraftBill } from "../server/records/draft.ts";
import { DocumentPage } from "./document-page.tsx";

type CompareSearch = v.InferOutput<typeof compareSearch>;

/**
 * A bill's comparison page with its comparison read: it holds until the browser has built it (the
 * boundary above shows the page without), and a later choice of other documents keeps the one on
 * screen until the new one is ready. Loaded only in the browser (`clientOnly`).
 */
const ComparedDraft = (props: {
  slug: string;
  bill: DraftBill;
  search: () => CompareSearch;
  onReady: () => void;
}) => {
  useLandOnHash();

  const comparison = useDraftComparison(
    () => props.slug,
    () => props.search()
  );

  createEffect(comparison, () => {
    props.onReady();
  });

  const unchanged = useDraftUnchangedText(() => props.slug, comparison);
  const loading = () => isPending(() => comparison());

  const view = createMemo(() =>
    billView(props.slug, {
      at: "comparison",
      bill: props.bill,
      comparison: comparison() ?? undefined,
      unchanged: unchanged(),
      loading: loading(),
    })
  );

  return <DocumentPage view={view()} />;
};

export default ComparedDraft;
