import type { RouteProps } from "@solidjs/router";
import { clientOnly } from "@solidjs/web";
import { createMemo, Loading, onCleanup, Show } from "solid-js";
import { useProgress } from "solid-route-progress";
import * as v from "valibot";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { mergedSlug, pageTitle } from "../lib/law-page.ts";
import { mergedView } from "../lib/merged-view.ts";
import { LATEST, lawUrl, queryOf } from "../lib/paths.ts";
import { collectionQuery, lawQuery } from "../lib/queries.ts";
import { compareSearch } from "../lib/schemas.ts";
import NotFound from "./not-found.tsx";

// WARNING: the comparison is read from `?v`, which a prerendered page does not have, so it is a client-only component: the server and the first render of a page show the shell (`fallback`), and the browser mounts the comparison after.
const ComparedCollection = clientOnly(
  async () => await import("../components/compared-collection.tsx")
);

/** The comparison of the versions of a law with a merged text (decision 0055), at `<the law's address>/bandingkan/?v=a,b`. */
const LawCompare = (props: RouteProps<"/:jenis/:nomor?/:tahun/bandingkan">) => {
  const release = useProgress().start();

  onCleanup(release);

  const law = createMemo(async () => await lawQuery(lawUrl(props.params)));

  return (
    <Show when={law()} fallback={<NotFound />} keyed>
      {(record) => (
        <Show when={mergedSlug(record)} fallback={<NotFound />} keyed>
          {(slug) => {
            const collection = createMemo(
              async () => await collectionQuery(slug, LATEST)
            );

            return (
              <Show when={collection()} fallback={<NotFound />} keyed>
                {(merged) => {
                  const shell = () => (
                    <DocumentPage
                      view={mergedView(merged, { at: "comparison" })}
                    />
                  );

                  return (
                    <>
                      <PageTitle>{`${pageTitle(record)}: perbandingan`}</PageTitle>
                      <Loading fallback={shell()}>
                        <ComparedCollection
                          fallback={shell()}
                          collection={merged}
                          onReady={() => {
                            release();
                          }}
                          search={() =>
                            v.parse(
                              compareSearch,
                              queryOf(props.location.search)
                            )
                          }
                        />
                      </Loading>
                    </>
                  );
                }}
              </Show>
            );
          }}
        </Show>
      )}
    </Show>
  );
};

export default LawCompare;
