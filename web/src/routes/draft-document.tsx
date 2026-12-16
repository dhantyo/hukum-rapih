import type { RouteProps } from "@solidjs/router";
import { createMemo, Show } from "solid-js";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { billView } from "../lib/bill-view.ts";
import { draftVersionName } from "../lib/labels.ts";
import { draftTextQuery } from "../lib/queries.ts";
import NotFound from "./not-found.tsx";

/** One document of a bill, the analogue of a law's dated version. */
const DraftDocument = (props: RouteProps<"/ruu/:slug/:doc">) => {
  const draft = createMemo(
    async () => await draftTextQuery(props.params.slug, props.params.doc)
  );

  return (
    <Show when={draft()} fallback={<NotFound />} keyed>
      {(record) => {
        const view = createMemo(() =>
          billView(props.params.slug, { at: "document", shown: record })
        );

        return (
          <>
            <PageTitle>{`${record.name}: ${draftVersionName(record.document)}`}</PageTitle>
            <DocumentPage view={view()} />
          </>
        );
      }}
    </Show>
  );
};

export default DraftDocument;
