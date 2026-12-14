import type { RouteProps } from "@solidjs/router";
import { dynamic } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { Badge } from "../components/badge.tsx";
import { DocLayout } from "../components/doc-layout.tsx";
import { Facts } from "../components/law-panel.tsx";
import { LawText } from "../components/law-text.tsx";
import { Toc } from "../components/law-toc.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { draftVersions } from "../lib/compare.ts";
import { getDraftTextView } from "../lib/draft-text-view.tsx";
import {
  docTypeLabel,
  draftVersionName,
  PROVENANCE,
  provenanceKey,
  tanggal,
} from "../lib/labels.ts";
import { draftCompareUrl, slashed } from "../lib/paths.ts";
import { draftTextQuery } from "../lib/queries.ts";
import { BILLS_URL } from "../lib/regulations.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftDocument as DraftDocumentRecord } from "../server/records/draft.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const styles = stylex.create({
  meta: {
    gap: `${space.s2} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  muted: { color: color.textMuted, fontSize: size.sm },
  notice: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    boxSizing: "border-box",
    fontSize: size.sm,
    maxInlineSize: size.measure,
    paddingInlineStart: space.s4,
  },
  compare: { fontSize: size.sm, marginBlockStart: space.s3 },
});

const Provenance = (props: { document: DraftDocumentRecord }) => {
  const provenance = () => PROVENANCE[provenanceKey(props.document.provenance)];

  return (
    <div class={css(styles.meta)}>
      <Badge tone={provenanceKey(props.document.provenance)}>
        {provenance().label}
      </Badge>
      <span class={css(styles.muted)}>{provenance().hint}</span>
    </div>
  );
};

type DraftDocumentView = NonNullable<
  Awaited<ReturnType<typeof draftTextQuery>>
>;

const documentFacts = (document: DraftDocumentRecord) => [
  { label: "Keterangan", value: document.label },
  { label: "Catatan", value: document.note },
  { label: "Diperoleh dari", value: document.obtained_by },
  {
    label: "Sumber",
    value: isPresent(document.source_url)
      ? new URL(document.source_url).hostname
      : null,
    href: document.source_url,
  },
  {
    label: "Salinan arsip",
    value: isPresent(document.archive_url) ? "PDF di archive.org" : null,
    href: document.archive_url,
  },
];

interface Dated {
  id: string;
  type: string;
  date: string;
}

const chronological = (self: Dated, other: Dated) =>
  draftVersions(
    [self, other].map((document) => ({ ...document, hasText: true }))
  ).map((version) => version.id);

const CompareLinks = (props: {
  slug: string;
  document: Dated;
  others: DraftDocumentView["comparable"];
}) => (
  <For each={props.others}>
    {(other) => (
      <p class={css(styles.compare)}>
        <a
          class={linkClass}
          href={draftCompareUrl(
            props.slug,
            chronological(props.document, other)
          )}
        >
          Bandingkan dengan {docTypeLabel(other.type)} ({tanggal(other.date)})
        </a>
      </p>
    )}
  </For>
);

const DraftDocument = (props: RouteProps<"/ruu/:slug/:doc">) => {
  const draft = createMemo(
    async () => await draftTextQuery(props.params.slug, props.params.doc)
  );

  const Served = dynamic(
    async () => await getDraftTextView(props.params.slug, props.params.doc)
  );

  return (
    <Show when={draft()} fallback={<NotFound />} keyed>
      {(record) => (
        <>
          <PageTitle>{`${record.name}: ${draftVersionName(record.document)}`}</PageTitle>
          <DocLayout
            crumbs={[
              { href: BILLS_URL, label: "RUU" },
              {
                href: slashed(Router.paths.ruu(props.params.slug)),
                label: record.name,
              },
              { label: draftVersionName(record.document) },
            ]}
            eyebrow={record.name}
            title={`${docTypeLabel(record.document.type)}, ${tanggal(record.document.date)}`}
            subtitle={record.document.ruu_title ?? record.title}
            headMeta={<Provenance document={record.document} />}
            text={record.text}
            panelLabel="Keterangan"
            panel={
              <>
                <Facts title="Dokumen" facts={documentFacts(record.document)}>
                  <CompareLinks
                    slug={props.params.slug}
                    document={record.document}
                    others={record.comparable}
                  />
                </Facts>
                <Toc text={record.text} />
              </>
            }
          >
            <p class={css(styles.notice)}>
              Teks diambil otomatis dari PDF dan bisa memuat kesalahan baca;
              PDF-nya yang berlaku.
            </p>
            <LawText served={Served} />
          </DocLayout>
        </>
      )}
    </Show>
  );
};

export default DraftDocument;
