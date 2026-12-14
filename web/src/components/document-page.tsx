import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Match, Show, Switch } from "solid-js";

import { ofKind } from "../lib/document-view.ts";
import type {
  DocumentView,
  PanelSection,
  StatusView,
} from "../lib/document-view.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { size, space } from "../styles/tokens.stylex.ts";
import { DocLayout } from "./doc-layout.tsx";
import { DocumentBody } from "./document-body.tsx";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";
import { Facts, PanelBlock } from "./law-panel.tsx";
import { Toc } from "./law-toc.tsx";
import { Provenance } from "./provenance.tsx";
import { Names, StatusRow } from "./status-row.tsx";
import { VersionStrip } from "./version-strip.tsx";

type TocPart = Extract<PanelSection, { kind: "toc" }>;

const styles = stylex.create({
  compare: { fontSize: size.sm, marginBlockStart: space.s3 },
});

const Status = (props: { status: StatusView }) => (
  <Switch>
    <Match when={ofKind(props.status, "status")}>
      {(status) => (
        <StatusRow
          status={status().state}
          label={status().label}
          revokedBy={status().revokedBy}
          changed={status().changed}
          generated={status().generated}
        >
          <For each={status().notes} keyed={false}>
            {(note) => (
              <>
                {` · ${note().text}`}
                <Show when={note().names}>
                  {(names) => (
                    <>
                      {" "}
                      <Names items={names()} />
                    </>
                  )}
                </Show>
              </>
            )}
          </For>
        </StatusRow>
      )}
    </Match>
    <Match when={ofKind(props.status, "provenance")}>
      {(status) => <Provenance provenance={status().provenance} />}
    </Match>
  </Switch>
);

// WARNING: Toc rebuilds its rows whenever a prop is written, and a view is built again for any change on the page, so each prop passes through a memo.
const TocSection = (props: { section: TocPart }) => {
  const text = createMemo(() => props.section.text);
  const comparison = createMemo(() => props.section.comparison);

  const lampiran = createMemo(() => props.section.lampiran, {
    equals: (a, b) =>
      a?.law === b?.law &&
      a?.names.length === b?.names.length &&
      (a?.names.every((name, index) => name === b?.names[index]) ?? true),
  });

  return <Toc text={text()} comparison={comparison()} lampiran={lampiran()} />;
};

const PanelSections = (props: {
  sections: DocumentView["panel"]["sections"];
}) => (
  <For each={props.sections} keyed={false}>
    {(section) => (
      <Switch>
        <Match when={ofKind(section(), "toc")}>
          {(toc) => <TocSection section={toc()} />}
        </Match>
        <Match when={ofKind(section(), "facts")}>
          {(block) => (
            <Facts title={block().title} facts={block().facts}>
              <For each={block().links} keyed={false}>
                {(link) => (
                  <p class={css(styles.compare)}>
                    <a class={linkClass} href={link().href}>
                      {link().label}
                    </a>
                  </p>
                )}
              </For>
            </Facts>
          )}
        </Match>
        <Match when={ofKind(section(), "stages")}>
          {(block) => (
            <PanelBlock title="Perjalanan">
              <DraftStages stages={block().stages} />
            </PanelBlock>
          )}
        </Match>
        <Match when={ofKind(section(), "documents")}>
          {(block) => (
            <PanelBlock title="Dokumen dan versi">
              <DraftDocuments
                slug={block().slug}
                documents={block().documents}
              />
            </PanelBlock>
          )}
        </Match>
      </Switch>
    )}
  </For>
);

/**
 * A document page, whatever its kind: a law's own text, a merged text or a bill's document. It
 * draws the `view` and branches on nothing of its jenis (decision 0046).
 */
export const DocumentPage = (props: { view: DocumentView }) => (
  <DocLayout
    crumbs={props.view.crumbs}
    eyebrow={props.view.eyebrow}
    title={props.view.title}
    subtitle={props.view.subtitle}
    headMeta={
      <>
        <Status status={props.view.status} />
        <Show when={props.view.versions}>
          {(strip) => (
            <VersionStrip
              versions={strip().versions}
              base={strip().base}
              merged={strip().merged}
              compareHref={strip().compareHref}
            />
          )}
        </Show>
      </>
    }
    text={props.view.text}
    panelLabel={props.view.panel.label}
    panel={<PanelSections sections={props.view.panel.sections} />}
    comparing={props.view.comparing}
    wideColumns={props.view.wideColumns}
  >
    <DocumentBody body={props.view.body} />
  </DocLayout>
);
