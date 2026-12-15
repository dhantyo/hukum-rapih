import type { RouteProps } from "@solidjs/router";
import { createMemo, Match, Show, Switch } from "solid-js";
import * as v from "valibot";

import { DocumentPage } from "../components/document-page.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { useCollection } from "../lib/collection-page.ts";
import { tanggal } from "../lib/labels.ts";
import { mergedSlug, useLawComparison } from "../lib/law-page.ts";
import { lawView } from "../lib/law-view.ts";
import type { OutlinedLaw } from "../lib/laws.ts";
import { mergedView } from "../lib/merged-view.ts";
import { LATEST, lawUrl, ORIGINAL_TEXT } from "../lib/paths.ts";
import { lawQuery } from "../lib/queries.ts";
import { compareSearch } from "../lib/schemas.ts";
import { isPresent } from "../lib/text.ts";
import NotFound from "./not-found.tsx";

type CompareSearch = v.InferOutput<typeof compareSearch>;

const pageTitle = (law: OutlinedLaw) => {
  const name =
    law.shortName === undefined ? law.cite : `${law.shortName} (${law.cite})`;

  return isPresent(law.subject) ? `${name} tentang ${law.subject}` : name;
};

const versionTitle = (law: OutlinedLaw, version: string) => {
  if (version === LATEST) {
    return pageTitle(law);
  }

  return version === ORIGINAL_TEXT
    ? `${pageTitle(law)} (teks asli)`
    : `${pageTitle(law)} (versi ${tanggal(version)})`;
};

const OriginalText = (props: {
  law: OutlinedLaw;
  title: string;
  search: () => CompareSearch;
}) => {
  const comparison = useLawComparison(
    () => props.law,
    () => props.search()
  );

  const view = createMemo(() => lawView(props.law, comparison()));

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
  search: () => CompareSearch;
  lampiran?: { law: string; names: readonly string[] };
}) => {
  const page = useCollection(
    () => props.slug,
    () => props.version,
    () => props.search()
  );

  return (
    <Show when={page.collection()} fallback={<NotFound />} keyed>
      {(record) => {
        const view = createMemo(() =>
          mergedView(record, page.comparison() ?? null, props.lampiran)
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
export const LawAddress = (props: {
  path: string;
  version: string;
  search: () => CompareSearch;
}) => {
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
                    search={props.search}
                  />
                }
              >
                <MergedText
                  slug={slug()}
                  version={props.version}
                  title={versionTitle(law, props.version)}
                  search={props.search}
                  lampiran={{
                    law: law.path,
                    names: law.lampiran ?? [],
                  }}
                />
              </Show>
            )}
          </Match>
          <Match when={props.version === LATEST}>
            <OriginalText
              law={law}
              title={pageTitle(law)}
              search={props.search}
            />
          </Match>
        </Switch>
      )}
    </Show>
  );
};

const LawPage = (props: RouteProps<"/:jenis/:nomor/:tahun/:versi?">) => (
  <LawAddress
    path={lawUrl(props.params)}
    version={props.params.versi ?? LATEST}
    search={() => v.parse(compareSearch, props.location.query)}
  />
);

export default LawPage;
