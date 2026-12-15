import type { RouteProps } from "@solidjs/router";
import { createMemo, Show } from "solid-js";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { billView } from "../lib/bill-view.ts";
import { useNewestDraftText } from "../lib/draft-page.ts";
import { draftBillQuery } from "../lib/queries.ts";
import NotFound from "./not-found.tsx";

/** A bill's address (decision 0046): the text of its newest document, or its stages and documents when none has text. */
const DraftBillPage = (props: RouteProps<"/ruu/:slug">) => {
  const bill = createMemo(async () => await draftBillQuery(props.params.slug));

  const newest = useNewestDraftText(
    () => props.params.slug,
    () => bill()
  );

  return (
    <Show when={bill()} fallback={<NotFound />} keyed>
      {(draft) => {
        const view = createMemo(() =>
          billView(props.params.slug, {
            at: "bill",
            bill: draft,
            newest: newest() ?? undefined,
          })
        );

        return (
          <>
            <PageTitle>{draft.name}</PageTitle>
            <DocumentPage view={view()} />
          </>
        );
      }}
    </Show>
  );
};

export default DraftBillPage;
