import type { RouteProps } from "@solidjs/router";
import { createMemo, Match, Show, Switch } from "solid-js";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import type { TopicLink } from "../lib/document-view.ts";
import { tanggal } from "../lib/labels.ts";
import { mergedSlug, pageTitle } from "../lib/law-page.ts";
import { lawView } from "../lib/law-view.ts";
import type { OutlinedLaw } from "../lib/laws.ts";
import { mergedView } from "../lib/merged-view.ts";
import { LATEST, lawUrl, ORIGINAL_TEXT } from "../lib/paths.ts";
import { collectionQuery, lawQuery } from "../lib/queries.ts";
import NotFound from "./not-found.tsx";

const versionTitle = (law: OutlinedLaw, version: string) => {
  if (version === LATEST) {
    return pageTitle(law);
  }

  return version === ORIGINAL_TEXT
    ? `${pageTitle(law)} (teks asli)`
    : `${pageTitle(law)} (versi ${tanggal(version)})`;
};

const OriginalText = (props: { law: OutlinedLaw; title: string }) => {
  const view = createMemo(() => lawView(props.law));

  return (
    <>
      <PageTitle>{props.title}</PageTitle>
      <DocumentPage view={view()} />
    </>
  );
};

const MergedText = (props: {
  slug: string;
  version: string;
  title: string;
  comparable: boolean;
  lampiran: { law: string; names: readonly string[] };
  topics?: TopicLink[];
}) => {
  const collection = createMemo(
    async () => await collectionQuery(props.slug, props.version)
  );

  return (
    <Show when={collection()} fallback={<NotFound />} keyed>
      {(record) => {
        const view = createMemo(() =>
          mergedView(record, {
            at: "text",
            comparable: props.comparable,
            dated: props.version === LATEST ? undefined : props.version,
            lampiran: props.lampiran,
            topics: props.topics,
          })
        );

        return (
          <>
            <PageTitle>{props.title}</PageTitle>
            <DocumentPage view={view()} />
          </>
        );
      }}
    </Show>
  );
};

/** A law's one address (decision 0038): the merged text when the law has one, else its own text; `asli/` and a date pick another version. */
export const LawAddress = (props: { path: string; version: string }) => {
  const record = createMemo(async () => await lawQuery(props.path));

  return (
    <Show when={record()} fallback={<NotFound />} keyed>
      {(law) => (
        <Switch fallback={<NotFound />}>
          <Match when={mergedSlug(law)}>
            {(slug) => (
              <Show
                when={props.version !== ORIGINAL_TEXT}
                fallback={
                  <OriginalText
                    law={law}
                    title={versionTitle(law, props.version)}
                  />
                }
              >
                <MergedText
                  slug={slug()}
                  version={props.version}
                  title={versionTitle(law, props.version)}
                  comparable={law.family?.comparable === true}
                  lampiran={{
                    law: law.path,
                    names: law.lampiran ?? [],
                  }}
                  topics={law.topik}
                />
              </Show>
            )}
          </Match>
          <Match when={props.version === LATEST}>
            <OriginalText law={law} title={pageTitle(law)} />
          </Match>
        </Switch>
      )}
    </Show>
  );
};

const LawPage = (props: RouteProps<"/:jenis/:nomor?/:tahun/:versi?">) => (
  <LawAddress
    path={lawUrl(props.params)}
    version={props.params.versi ?? LATEST}
  />
);

export default LawPage;
