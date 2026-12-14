import type { RouteProps } from "@solidjs/router";
import { createMemo, createSignal, For, Show } from "solid-js";

import { Badge } from "../components/badge.tsx";
import { Breadcrumbs } from "../components/doc-layout.tsx";
import { draftVersionName } from "../components/draft-provenance.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { SameRowsToggle } from "../components/same-rows-toggle.tsx";
import { SynopsisRow } from "../components/synopsis-row.tsx";
import { PROVENANCE, provenanceKey } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { draftComparisonQuery } from "../lib/queries.ts";
import { BILLS_URL } from "../lib/regulations.ts";
import { Router } from "../router.tsx";
import type { DraftDocument } from "../server/records/draft.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { showSame } from "../styles/markers.stylex.ts";
import { synopsisStyles as styles } from "../styles/synopsis.ts";
import { underHeader } from "../styles/under-header.ts";
import NotFound from "./not-found.tsx";

const yearOf = (document: DraftDocument) => document.date.slice(0, 4);

const VersionCard = (props: {
  slug: string;
  heading: string;
  document: DraftDocument;
}) => (
  <div class={css(styles.card, styles.versionCard)}>
    <div class={css(styles.muted)}>{props.heading}</div>
    <a
      class={linkClass}
      href={slashed(Router.paths.ruu(props.slug, props.document.id))}
    >
      <strong>{draftVersionName(props.document)}</strong>
    </a>
    <Badge tone={provenanceKey(props.document.provenance)}>
      {PROVENANCE[provenanceKey(props.document.provenance)].label}
    </Badge>
  </div>
);

const DraftComparisonPage = (props: RouteProps<"/ruu/:slug/beda/:pair">) => {
  const comparison = createMemo(
    async () => await draftComparisonQuery(props.params.slug, props.params.pair)
  );

  const pairKey = () => `${props.params.slug}/${props.params.pair}`;

  const [showSameRows, setShowSameRows] = createSignal(() => {
    pairKey();

    return false;
  });

  return (
    <Show when={comparison()} fallback={<NotFound />} keyed>
      {(record) => {
        const { counts } = record;

        return (
          <>
            <PageTitle>{`${record.name}: perbandingan`}</PageTitle>
            <main>
              <Breadcrumbs
                flush
                crumbs={[
                  { href: BILLS_URL, label: "RUU" },
                  {
                    href: slashed(Router.paths.ruu(props.params.slug)),
                    label: record.name,
                  },
                  { label: "Perbandingan" },
                ]}
              />
              <h1>Apa yang berubah?</h1>
              <div class={css(styles.versions)}>
                <VersionCard
                  slug={props.params.slug}
                  heading="Dari"
                  document={record.older}
                />
                <VersionCard
                  slug={props.params.slug}
                  heading="Menjadi"
                  document={record.newer}
                />
              </div>
              <div class={css(styles.card)}>
                <span class={css(styles.summaryCount)}>
                  <strong>{counts.mod}</strong> pasal berubah
                </span>
                <span class={css(styles.summaryCount)}>
                  <strong>{counts.ins}</strong> pasal baru
                </span>
                <span class={css(styles.summaryCount)}>
                  <strong>{counts.del}</strong> pasal dihapus
                </span>
                <span class={css(styles.summaryCount)}>
                  <strong>{counts.same}</strong> tidak berubah
                </span>
                <div class={css(styles.muted, styles.note)}>
                  Nomor pasal bergeser antarversi, jadi pasal dicocokkan
                  berdasarkan isinya, bukan nomornya.
                  {counts.renumbered > 0 &&
                    ` ${counts.renumbered} pasal berganti nomor.`}{" "}
                  Pencocokan dilakukan otomatis; periksa teks lengkapnya untuk
                  kepastian.
                </div>
                <SameRowsToggle
                  label="Tampilkan juga pasal yang isi dan nomornya tidak berubah"
                  checked={showSameRows()}
                  onChange={(next) => {
                    setShowSameRows(next);
                  }}
                />
              </div>
              <section
                class={css(styles.synopsis, showSame)}
                data-show-same-on={showSameRows() ? "" : undefined}
              >
                <div class={css(styles.head, underHeader.offset)}>
                  <div>{draftVersionName(record.older)}</div>
                  <div>{draftVersionName(record.newer)}</div>
                </div>
                <For each={record.rows}>
                  {(row) => (
                    <>
                      <Show when={row.chapter} keyed>
                        {(chapter) => (
                          <div class={css(styles.chapter)}>{chapter}</div>
                        )}
                      </Show>
                      <SynopsisRow
                        row={row}
                        versions={{
                          a: yearOf(record.older),
                          b: yearOf(record.newer),
                        }}
                      />
                    </>
                  )}
                </For>
              </section>
            </main>
          </>
        );
      }}
    </Show>
  );
};

export default DraftComparisonPage;
