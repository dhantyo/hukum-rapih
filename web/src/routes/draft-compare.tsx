import type { RouteProps } from "@solidjs/router";
import { clientOnly } from "@solidjs/web";
import { createMemo, Loading, onCleanup, Show } from "solid-js";
import { useProgress } from "solid-route-progress";
import * as v from "valibot";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { billView } from "../lib/bill-view.ts";
import { queryOf } from "../lib/paths.ts";
import { draftBillQuery } from "../lib/queries.ts";
import { compareSearch } from "../lib/schemas.ts";
import NotFound from "./not-found.tsx";

// WARNING: the comparison is read from `?v`, which a prerendered page does not have, so it is a client-only component: the server and the first render of a page show the shell (`fallback`), and the browser mounts the comparison after.
const ComparedDraft = clientOnly(
  async () => await import("../components/compared-draft.tsx")
);

/** The comparison of two documents of a bill (decision 0055), at `/ruu/<slug>/bandingkan/?v=a,b`. */
const DraftCompare = (props: RouteProps<"/ruu/:slug/bandingkan">) => {
  const release = useProgress().start();

  onCleanup(release);

  const bill = createMemo(async () => await draftBillQuery(props.params.slug));

  return (
    <Show when={bill()} fallback={<NotFound />} keyed>
      {(draft) => {
        const shell = () => (
          <DocumentPage
            view={billView(props.params.slug, {
              at: "comparison",
              bill: draft,
              loading: false,
            })}
          />
        );

        return (
          <>
            <PageTitle>{`${draft.name}: perbandingan`}</PageTitle>
            <Loading fallback={shell()}>
              <ComparedDraft
                fallback={shell()}
                slug={props.params.slug}
                bill={draft}
                onReady={() => {
                  release();
                }}
                search={() =>
                  v.parse(compareSearch, queryOf(props.location.search))
                }
              />
            </Loading>
          </>
        );
      }}
    </Show>
  );
};

export default DraftCompare;
