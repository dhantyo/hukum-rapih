import type { RouteProps } from "@solidjs/router";
import { createMemo, isPending, Show } from "solid-js";
import * as v from "valibot";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { billView } from "../lib/bill-view.ts";
import {
  useDraftComparison,
  useDraftUnchangedText,
  useNewestDraftText,
} from "../lib/draft-page.ts";
import { draftBillQuery } from "../lib/queries.ts";
import { compareSearch } from "../lib/schemas.ts";
import NotFound from "./not-found.tsx";

/** A bill's address (decision 0046): the text of its newest document, or the comparison `?v=` asks for. */
const DraftBillPage = (props: RouteProps<"/ruu/:slug">) => {
  const bill = createMemo(async () => await draftBillQuery(props.params.slug));

  const comparison = useDraftComparison(
    () => props.params.slug,
    () => v.parse(compareSearch, props.location.query)
  );

  const newest = useNewestDraftText(
    () => props.params.slug,
    () => bill()
  );

  const unchanged = useDraftUnchangedText(() => props.params.slug, comparison);
  const loading = () => isPending(() => comparison());

  return (
    <Show when={bill()} fallback={<NotFound />} keyed>
      {(draft) => {
        const view = createMemo(() =>
          billView(props.params.slug, {
            at: "bill",
            bill: draft,
            newest: newest() ?? undefined,
            comparison: comparison(),
            unchanged: unchanged(),
            loading: loading(),
          })
        );

        return (
          <>
            <PageTitle>
              {comparison() ? `${draft.name}: perbandingan` : draft.name}
            </PageTitle>
            <DocumentPage view={view()} />
          </>
        );
      }}
    </Show>
  );
};

export default DraftBillPage;
