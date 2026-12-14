import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, isPending, Show } from "solid-js";
import * as v from "valibot";

import { DocLayout } from "../components/doc-layout.tsx";
import { DraftCompare } from "../components/draft-compare.tsx";
import { DraftDocuments } from "../components/draft-documents.tsx";
import { DraftStages } from "../components/draft-stages.tsx";
import { Facts } from "../components/law-panel.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { StatusRow } from "../components/status-row.tsx";
import { VersionStrip } from "../components/version-strip.tsx";
import { draftVersions } from "../lib/compare.ts";
import {
  useDraftComparison,
  useDraftUnchangedText,
} from "../lib/draft-page.ts";
import { draftVersionName, stageLabel, tanggal } from "../lib/labels.ts";
import { draftCompareUrl, slashed } from "../lib/paths.ts";
import { draftBillQuery } from "../lib/queries.ts";
import { BILLS_URL } from "../lib/regulations.ts";
import { compareSearch } from "../lib/schemas.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftBill } from "../server/records/draft.ts";
import { css } from "../styles/css.ts";
import { color, size } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const styles = stylex.create({
  loading: { color: color.textMuted, fontSize: size.sm },
});

const HeadMeta = (props: { draft: DraftBill; slug: string }) => {
  const documents = () =>
    props.draft.documents.toSorted((a, b) => a.date.localeCompare(b.date));

  const compareHref = () => {
    const versions = draftVersions(props.draft.documents);
    const [oldest, newest] = [versions.at(0), versions.at(-1)];

    return oldest === undefined || newest === undefined || oldest === newest
      ? undefined
      : draftCompareUrl(props.slug, [oldest.id, newest.id]);
  };

  return (
    <>
      <StatusRow
        status="ruu"
        label={
          isPresent(props.draft.enacted_as) ? "Disahkan" : "Dibahas di DPR"
        }
        changed={[]}
      >
        <Show when={props.draft.stages.at(-1)} keyed>
          {(last) => (
            <>
              {" · "}
              {stageLabel(last.stage)}, {tanggal(last.date)}
            </>
          )}
        </Show>
      </StatusRow>
      <VersionStrip
        versions={documents().map((document) => ({
          label: draftVersionName(document),
          date: document.date,
          href: document.hasText
            ? slashed(Router.paths.ruu(props.slug, document.id))
            : undefined,
          missing: !document.hasText,
          here: false,
        }))}
        base=""
        merged={false}
        compareHref={compareHref()}
      />
    </>
  );
};

const draftFacts = (draft: DraftBill) => [
  { label: "Pengusul", value: draft.initiator },
  { label: "Judul sebelumnya", value: draft.former_titles?.join("; ") },
  { label: "Disahkan sebagai", value: draft.enacted_as },
  {
    label: "Versi teks",
    value: `${draft.documents.filter((document) => document.hasText).length} dari ${draft.documents.length} dokumen yang diketahui`,
  },
  {
    label: "Halaman DPR",
    value: isPresent(draft.dpr_page) ? "dpr.go.id" : null,
    href: draft.dpr_page,
  },
];

const DraftBillPage = (props: RouteProps<"/ruu/:slug">) => {
  const bill = createMemo(async () => await draftBillQuery(props.params.slug));

  const comparison = useDraftComparison(
    () => props.params.slug,
    () => v.parse(compareSearch, props.location.query)
  );

  const text = useDraftUnchangedText(() => props.params.slug, comparison);
  const loading = () => isPending(() => comparison());

  return (
    <Show when={bill()} fallback={<NotFound />} keyed>
      {(draft) => (
        <>
          <PageTitle>
            {comparison() ? `${draft.name}: perbandingan` : draft.name}
          </PageTitle>
          <DocLayout
            crumbs={[
              { href: BILLS_URL, label: "Sedang dibahas" },
              { label: draft.name },
            ]}
            eyebrow="Rancangan Undang-Undang"
            title={draft.name}
            subtitle={draft.title}
            headMeta={<HeadMeta draft={draft} slug={props.params.slug} />}
            comparing={comparison()?.requested === true}
            wideColumns={(comparison()?.chosen.length ?? 0) > 0}
            panelLabel="Keterangan"
            panel={<Facts title="Keterangan" facts={draftFacts(draft)} />}
          >
            <Show when={loading()}>
              <output class={css(styles.loading)}>Memuat perbandingan…</output>
            </Show>
            <Show
              when={comparison()}
              keyed
              fallback={
                <>
                  <h2>Perjalanan</h2>
                  <DraftStages stages={draft.stages} />
                  <h2>Dokumen dan versi</h2>
                  <DraftDocuments
                    slug={props.params.slug}
                    documents={draft.documents}
                  />
                </>
              }
            >
              {(compared) => (
                <DraftCompare comparison={compared} text={text()} />
              )}
            </Show>
          </DocLayout>
        </>
      )}
    </Show>
  );
};

export default DraftBillPage;
