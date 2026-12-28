import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { pasalKey } from "../lib/display.ts";
import type { Crumb, NoticeView } from "../lib/document-view.ts";
import type { PasalText } from "../lib/pasal-page.ts";
import { stopIndex } from "../lib/pasal-sequence.ts";
import type { PasalStop } from "../lib/pasal-sequence.ts";
import { pasalUrl } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { inkLinkClass } from "../styles/link.ts";
import { reading } from "../styles/reading.ts";
import { space } from "../styles/tokens.stylex.ts";
import { ArticleNotes } from "./article-notes.tsx";
import { DocLayout } from "./doc-layout.tsx";
import { DocumentNodes, headingLabels } from "./document-nodes.tsx";
import { HeadStatus } from "./document-page.tsx";
import { ExplanationEntry } from "./explanation-sections.tsx";
import { NoticeBar } from "./notice-bar.tsx";
import { PageTitle } from "./page-title.tsx";
import { ReadingFilter } from "./reading-filter.tsx";
import { StepPager } from "./step-pager.tsx";

const styles = stylex.create({
  column: {
    display: "flex",
    flexDirection: "column",
    minBlockSize: `calc(100dvh - ${space.s8} * 2)`,
  },
  after: { marginBlock: space.s5 },
});

const nameOf = (node: AknNode) =>
  [headingLabels.get(node.tag), node.num, node.heading]
    .filter(isPresent)
    .join(" ");

const placeOf = (stop: PasalStop) => stop.under.map(nameOf).join(" › ");

const crumbsTo = (text: PasalText, label: string) =>
  [
    ...text.view.crumbs.slice(0, -1),
    { label: text.view.crumbs.at(-1)?.label ?? text.title, href: text.href },
    { label },
  ] satisfies Crumb[];

const canWait = (notice: NoticeView) => notice.kind === "latest-version";

const PasalBody = (props: { text: PasalText; stop: PasalStop }) => {
  const node = () => props.text.articles.get(props.stop.eId);
  const key = () => (isPresent(node()?.num) ? pasalKey(node()?.num ?? "") : "");

  const explanation = () =>
    props.stop.key === key() ? props.text.explanations.get(key()) : undefined;

  const notes = () =>
    props.stop.key === key() ? props.text.notes[node()?.num ?? ""] : undefined;

  return (
    <article class={css(reading.law, lawText.measure)} data-law>
      <Show when={notes()}>
        {(shown) => (
          <ArticleNotes
            notes={shown()}
            num={node()?.num ?? ""}
            law={props.text.law}
          />
        )}
      </Show>
      <DocumentNodes nodes={node()?.children ?? []} />
      <Show when={explanation()}>
        {(entry) => (
          <ExplanationEntry node={entry()} inline>
            <DocumentNodes nodes={entry().children} explanation />
          </ExplanationEntry>
        )}
      </Show>
    </article>
  );
};

/**
 * One pasal of a law's text on a page of its own, with the ones beside it a step away (decision
 * 0093). A notice that warns about the text stands above the pasal, as on the whole text's page; the
 * one that only names the newest text comes after it, so the pasal is what the page opens with.
 */
export const PasalReader = (props: { text: PasalText; pasal: string }) => {
  const index = createMemo(() => stopIndex(props.text.stops, props.pasal));

  const stop = createMemo(() =>
    index() === -1 ? undefined : props.text.stops.at(index())
  );

  const label = () => stop()?.label ?? `Pasal ${props.pasal}`;
  const hrefOf = (one: PasalStop) => pasalUrl(props.text.href, one.key);

  const place = () => {
    const shown = stop();

    return shown === undefined ? undefined : placeOf(shown);
  };

  const chapter = createMemo(
    () => stop()?.under.find((node) => node.tag === "chapter")?.eId
  );

  const notices = createMemo(() =>
    [...(props.text.view.warnings ?? []), props.text.view.notice].flatMap(
      (notice) => notice ?? []
    )
  );

  return (
    <>
      <PageTitle>{`${label()} ${props.text.title}`}</PageTitle>
      <DocLayout
        crumbs={crumbsTo(props.text, label())}
        eyebrow={props.text.view.title}
        title={label()}
        subtitle={place()}
        status={<HeadStatus view={props.text.view} />}
        hasTools={props.text.view.text !== undefined}
        tools={
          <Show when={props.text.view.text}>
            {(text) => (
              <ReadingFilter
                text={text()}
                href={props.text.href}
                chapter={chapter()}
                pasal={stop()?.eId}
                paged
              />
            )}
          </Show>
        }
      >
        <div class={css(styles.column)}>
          <For each={notices().filter((notice) => !canWait(notice))}>
            {(notice) => <NoticeBar notice={notice} withoutStrip />}
          </For>
          <Show
            when={stop()}
            fallback={
              <p>
                {label()} tidak ada dalam teks ini. Pilih pasal lain di atas
                atau{" "}
                <a class={inkLinkClass} href={props.text.href}>
                  buka seluruh teks
                </a>
                .
              </p>
            }
          >
            {(shown) => (
              <>
                <PasalBody text={props.text} stop={shown()} />
                <div class={css(styles.after)}>
                  <For each={notices().filter(canWait)}>
                    {(notice) => <NoticeBar notice={notice} withoutStrip />}
                  </For>
                </div>
                <StepPager
                  unit="Pasal"
                  stops={props.text.stops}
                  index={index()}
                  hrefOf={hrefOf}
                />
              </>
            )}
          </Show>
        </div>
      </DocLayout>
    </>
  );
};
