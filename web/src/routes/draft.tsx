import type { RouteProps } from "@solidjs/router";
import { createMemo, Show } from "solid-js";

import { DocLayout } from "../components/doc-layout.tsx";
import { DraftDocuments } from "../components/draft-documents.tsx";
import { draftVersionName } from "../components/draft-provenance.tsx";
import { DraftStages } from "../components/draft-stages.tsx";
import { Facts } from "../components/law-panel.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { StatusRow } from "../components/status-row.tsx";
import { VersionStrip } from "../components/version-strip.tsx";
import { stageLabel, tanggal } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { draftBillQuery } from "../lib/queries.ts";
import { BILLS_URL } from "../lib/regulations.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftBill } from "../server/records/draft.ts";
import NotFound from "./not-found.tsx";

const comparedVersions = (draft: DraftBill) => {
  const versions = draft.documents
    .filter((document) => document.hasText)
    .toSorted((a, b) => a.date.localeCompare(b.date));

  const [oldest, newest] = [versions.at(0), versions.at(-1)];

  return oldest === undefined || newest === undefined || oldest === newest
    ? null
    : { oldest, newest };
};

const HeadMeta = (props: { draft: DraftBill; slug: string }) => {
  const documents = () =>
    props.draft.documents.toSorted((a, b) => a.date.localeCompare(b.date));

  const compareHref = () => {
    const compared = comparedVersions(props.draft);

    return compared === null
      ? undefined
      : slashed(
          Router.paths
            .ruu(props.slug)
            .beda(`${compared.oldest.id}...${compared.newest.id}`)
        );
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

  return (
    <Show when={bill()} fallback={<NotFound />} keyed>
      {(draft) => (
        <>
          <PageTitle>{draft.name}</PageTitle>
          <DocLayout
            crumbs={[
              { href: BILLS_URL, label: "Sedang dibahas" },
              { label: draft.name },
            ]}
            eyebrow="Rancangan Undang-Undang"
            title={draft.name}
            subtitle={draft.title}
            headMeta={<HeadMeta draft={draft} slug={props.params.slug} />}
            panelLabel="Keterangan"
            panel={<Facts title="Keterangan" facts={draftFacts(draft)} />}
          >
            <h2>Perjalanan</h2>
            <DraftStages stages={draft.stages} />
            <h2>Dokumen dan versi</h2>
            <DraftDocuments
              slug={props.params.slug}
              documents={draft.documents}
            />
          </DocLayout>
        </>
      )}
    </Show>
  );
};

export default DraftBillPage;
