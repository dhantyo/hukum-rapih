import { useLocation } from "@solidjs/router";
import { createMemo, For, Match, Show, Switch } from "solid-js";

import { createChapterReading } from "../lib/chapter-reading.ts";
import { ofKind } from "../lib/document-view.ts";
import type {
  DocumentView,
  StatusView,
  VersionStripView,
} from "../lib/document-view.ts";
import { isGone } from "../lib/labels.ts";
import { createPageNav } from "../lib/page-nav.ts";
import { chapterUrl, slashed } from "../lib/paths.ts";
import {
  createReadingPlace,
  ReadingPlaceContext,
} from "../lib/reading-place.ts";
import { BillJourney } from "./bill-journey.tsx";
import { DocLayout } from "./doc-layout.tsx";
import { DocumentBody } from "./document-body.tsx";
import { FactList, SourceButtons } from "./fact-list.tsx";
import { GoneBanner } from "./gone-banner.tsx";
import { Toc } from "./law-toc.tsx";
import { NoticeBar } from "./notice-bar.tsx";
import { Provenance } from "./provenance.tsx";
import { ReadingFilter } from "./reading-filter.tsx";
import { Names, StatusRow } from "./status-row.tsx";
import { StepPager } from "./step-pager.tsx";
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

const goneStatus = (view: DocumentView) => {
  const status = ofKind(view.status, "status");

  return status !== undefined && isGone(status.state) ? status : undefined;
};

/** Where the document stands, last in the title block: the banner of a law no longer in force, else the status line. */
export const HeadStatus = (props: { view: DocumentView }) => (
  <Show
    when={goneStatus(props.view)}
    fallback={<Status status={props.view.status} />}
  >
    {(status) => <GoneBanner status={status()} />}
  </Show>
);

const Versions = (props: { strip: VersionStripView }) => (
  <VersionStrip
    versions={props.strip.versions}
    base={props.strip.base}
    merged={props.strip.merged}
    compare={props.strip.compare}
    chosen={props.strip.chosen}
  />
);

const Known = (props: { view: DocumentView }) => (
  <For each={props.view.related} keyed={false}>
    {(section) => (
      <Switch>
        <Match when={ofKind(section(), "facts")}>
          {(block) => <FactList facts={block().facts} />}
        </Match>
        <Match when={ofKind(section(), "sources")}>
          {(block) => <SourceButtons links={block().links} />}
        </Match>
      </Switch>
    )}
  </For>
);

const journeyOf = (view: DocumentView) =>
  view.comparing
    ? undefined
    : view.related.flatMap((section) => ofKind(section, "journey") ?? [])[0];

const About = (props: { view: DocumentView }) => (
  <>
    <Show when={props.view.versions}>
      {(strip) => <Versions strip={strip()} />}
    </Show>
    <Show when={journeyOf(props.view)}>
      {(journey) => (
        <BillJourney
          slug={journey().slug}
          stages={journey().stages}
          documents={journey().documents}
        />
      )}
    </Show>
  </>
);

/**
 * A document page, whatever its kind: a law's own text, a merged text or a bill's document. It
 * draws the `view` and branches on nothing of its jenis (decision 0046).
 */
export const DocumentPage = (props: { view: DocumentView }) => {
  const nav = createPageNav(() => props.view);
  const reading = createReadingPlace(nav.chapterIds);

  const location = useLocation();
  const href = () => slashed(location.pathname);
  const chapter = createChapterReading(() => props.view.text);

  const chapterHere = createMemo(
    () =>
      nav.outline()?.chapters.find(({ id }) => id === reading.place())?.label
  );

  return (
    <ReadingPlaceContext value={reading}>
      <DocLayout
        crumbs={props.view.crumbs}
        eyebrow={props.view.eyebrow}
        title={props.view.title}
        subtitle={props.view.subtitle}
        status={
          <>
            <HeadStatus view={props.view} />
            <Show when={!props.view.comparing}>
              <Known view={props.view} />
            </Show>
          </>
        }
        hasAbout={
          props.view.versions !== undefined ||
          journeyOf(props.view) !== undefined
        }
        about={<About view={props.view} />}
        hasTools={!props.view.comparing && props.view.text !== undefined}
        tools={
          <Show when={!props.view.comparing && props.view.text}>
            {(text) => (
              <ReadingFilter
                text={text()}
                href={href()}
                chapter={chapter.shown()?.id}
                paged={props.view.body.kind !== "draft-text"}
              />
            )}
          </Show>
        }
        panelLabel="Yang berubah"
        panelPlace={chapterHere()}
        hasPanel={props.view.changes !== undefined}
        panel={
          <Show when={nav.outline()}>
            {(outline) => <Toc outline={outline()} />}
          </Show>
        }
        comparing={props.view.comparing}
      >
        <For each={props.view.warnings} keyed={false}>
          {(warning) => <NoticeBar notice={warning()} />}
        </For>
        <Show when={props.view.notice}>
          {(notice) => <NoticeBar notice={notice()} />}
        </Show>
        <DocumentBody body={props.view.body} chapter={chapter.shown()?.id} />
        <Show when={chapter.shown()}>
          <StepPager
            unit="BAB"
            stops={chapter.stops()}
            index={chapter.index() ?? 0}
            hrefOf={(stop) => chapterUrl(href(), stop.id)}
          />
        </Show>
      </DocLayout>
    </ReadingPlaceContext>
  );
};
