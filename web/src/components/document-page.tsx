import { For, Match, Show, Switch } from "solid-js";

import { ofKind } from "../lib/document-view.ts";
import type {
  DocumentView,
  StatusView,
  StripVersion,
} from "../lib/document-view.ts";
import { isGone, tanggalSingkat, textLabel } from "../lib/labels.ts";
import { createPageNav } from "../lib/page-nav.ts";
import {
  createReadingPlace,
  ReadingPlaceContext,
} from "../lib/reading-place.ts";
import { isPresent } from "../lib/text.ts";
import { DocLayout } from "./doc-layout.tsx";
import { DocumentBody } from "./document-body.tsx";
import { GoneBanner } from "./gone-banner.tsx";
import { Toc } from "./law-toc.tsx";
import { NoticeBar } from "./notice-bar.tsx";
import { Provenance } from "./provenance.tsx";
import { RailBlock } from "./rail-block.tsx";
import { Related } from "./related.tsx";
import { Names, StatusRow } from "./status-row.tsx";
import { VersionStrip } from "./version-strip.tsx";

const Status = (props: { status: StatusView }) => (
  <Switch>
    <Match when={ofKind(props.status, "status")}>
      {(status) => (
        <StatusRow label={status().label}>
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

const readingNow = (versions: StripVersion[]) => {
  const here = versions.find((version) => version.here);

  return here === undefined
    ? undefined
    : [
        textLabel(here.label),
        isPresent(here.date) ? tanggalSingkat(here.date) : undefined,
      ]
        .filter(isPresent)
        .join(" · ");
};

const goneStatus = (view: DocumentView) => {
  const status = ofKind(view.status, "status");

  return status !== undefined && isGone(status.state) ? status : undefined;
};

// WARNING: Toc rebuilds its rows whenever a prop is written, and a view is built again for any change on the page, so each prop it gets comes from a memo of `createPageNav`.
const PanelSections = (props: {
  sections: DocumentView["panel"]["sections"];
  nav: ReturnType<typeof createPageNav>;
}) => (
  <For each={props.sections} keyed={false}>
    {(section) => (
      <Switch>
        <Match when={ofKind(section(), "toc") ?? ofKind(section(), "changes")}>
          <Show when={props.nav.outline()}>
            {(outline) => (
              <Toc
                outline={outline()}
                changes={props.nav.changes()}
                explanation={props.nav.explanation()}
                lampiran={props.nav.lampiran()}
              />
            )}
          </Show>
        </Match>
      </Switch>
    )}
  </For>
);

/**
 * A document page, whatever its kind: a law's own text, a merged text or a bill's document. It
 * draws the `view` and branches on nothing of its jenis (decision 0046).
 */
export const DocumentPage = (props: { view: DocumentView }) => {
  const nav = createPageNav(() => props.view);
  const reading = createReadingPlace(nav.chapterIds);

  return (
    <ReadingPlaceContext value={reading}>
      <DocLayout
        crumbs={props.view.crumbs}
        eyebrow={props.view.eyebrow}
        title={props.view.title}
        subtitle={props.view.subtitle}
        topics={props.view.topics}
        banner={
          <Show when={goneStatus(props.view)}>
            {(status) => <GoneBanner status={status()} />}
          </Show>
        }
        headMeta={
          <>
            <Show when={goneStatus(props.view) === undefined}>
              <Status status={props.view.status} />
            </Show>
            <Show when={props.view.versions}>
              {(strip) => {
                const shown = () => (
                  <VersionStrip
                    versions={strip().versions}
                    base={strip().base}
                    merged={strip().merged}
                    compare={strip().compare}
                    chosen={strip().chosen}
                  />
                );

                return (
                  <Show when={readingNow(strip().versions)} fallback={shown()}>
                    {(summary) => (
                      <RailBlock
                        title="Versi"
                        summary={summary()}
                        headed={false}
                      >
                        {shown()}
                      </RailBlock>
                    )}
                  </Show>
                );
              }}
            </Show>
            <Related sections={props.view.related} />
          </>
        }
        panelLabel={props.view.panel.label}
        hasPanel={props.view.panel.sections.length > 0}
        panel={<PanelSections sections={props.view.panel.sections} nav={nav} />}
        comparing={props.view.comparing}
      >
        <Show when={props.view.warning}>
          {(warning) => <NoticeBar notice={warning()} />}
        </Show>
        <Show when={props.view.notice}>
          {(notice) => <NoticeBar notice={notice()} />}
        </Show>
        <DocumentBody body={props.view.body} />
      </DocLayout>
    </ReadingPlaceContext>
  );
};
