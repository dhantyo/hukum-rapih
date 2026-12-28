import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { CONCLUSIONS_ID, EXPLANATION_ID } from "../lib/anchors.ts";
import { hasPrintedOpening, openingSummary } from "../lib/display.ts";
import { splitExplanations } from "../lib/explanations.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { foldEnd } from "../styles/fold-end.ts";
import { lawText } from "../styles/law-text.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import type { PasalNote } from "./article-notes.tsx";
import { DocumentNodes } from "./document-nodes.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";

const CLOSED = ":not([open])";

const styles = stylex.create({
  prefaceBlock: { display: "none" },
  prefaceParagraph: { marginBlockEnd: space.s2 },
  preamble: {
    borderBlockStyle: "solid",
    borderBlockColor: color.line,
    borderBlockWidth: 1,
    fontSize: size.base,
    marginBlockEnd: 0,
    paddingBlockEnd: { [CLOSED]: 0, default: space.s4 },
  },
  preambleSummary: {
    gap: `${space.s1} ${space.s3}`,
    paddingBlock: space.s3,
    alignItems: "baseline",
    cursor: "pointer",
    display: "flex",
    flexWrap: "wrap",
    fontFamily: font.ui,
    minBlockSize: size.tap,
    paddingInlineEnd: space.s6,
    position: "relative",
  },
  summaryTitle: { fontWeight: 600 },
  summaryMeta: { color: color.textMuted, fontSize: size.sm },
  main: { marginBlockEnd: space.s7 },
  conclusions: {
    fontFamily: font.ui,
    fontSize: size.sm,
    lineHeight: 1.55,
  },
});

const PartFold = (props: {
  part: "pembukaan" | "pembukaan-uud" | "penutup";
  title: string;
  meta?: string;
  base?: Parameters<typeof css>[0];
  children: JSX.Element;
}) => (
  <details
    open={props.part !== "pembukaan"}
    data-part={props.part}
    class={css(props.base, fold)}
  >
    <summary class={css(styles.preambleSummary, foldHead)}>
      <FoldChevron />
      <span class={css(styles.summaryTitle)}>{props.title}</span>
      <Show when={props.meta}>
        <span class={css(styles.summaryMeta)}>{props.meta}</span>
      </Show>
    </summary>
    {props.children}
  </details>
);

/** The parts of a law in reading order: preface, Pembukaan, the BAB and pasal (with no heading of their own, decision 0107), Penutup and Penjelasan. */
export const LawBody = (props: {
  text: ReaderText;
  notes?: Record<string, PasalNote[]>;
  /** The path of the law the text belongs to, which the notes link a comparison under. */
  law?: string;
  /** Whether each pasal has a page of its own: a law's text, not a bill's. */
  paged?: boolean;
}) => {
  const explanations = () => splitExplanations(props.text);

  return (
    <>
      <Show when={props.text.preface.length > 0}>
        <div class={css(styles.prefaceBlock)}>
          <For each={props.text.preface}>
            {(node) => (
              <p class={css(styles.prefaceParagraph)} id={node.eId}>
                {node.text}
              </p>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.text.preamble.length > 0}>
        <PartFold
          part={
            hasPrintedOpening(props.text.preamble)
              ? "pembukaan-uud"
              : "pembukaan"
          }
          title="Pembukaan"
          meta={openingSummary(props.text.preamble).join(" · ")}
          base={[styles.preamble, lawText.measure]}
        >
          <DocumentNodes nodes={props.text.preamble} />
        </PartFold>
      </Show>
      <div data-part="batang" class={css(styles.main)}>
        <DocumentNodes
          nodes={props.text.body}
          top
          anchors={props.text.anchors}
          notes={props.notes}
          law={props.law}
          paged={props.paged}
          explanations={explanations().byPasal}
        />
      </div>
      <Show when={props.text.conclusions.length > 0}>
        <PartFold
          part="penutup"
          title="Pengesahan dan pengundangan"
          base={[styles.conclusions, lawText.measure, foldEnd.main]}
        >
          <div id={CONCLUSIONS_ID}>
            <DocumentNodes nodes={props.text.conclusions} spaced />
          </div>
        </PartFold>
      </Show>
      <Show when={explanations().general.length > 0}>
        <Fold
          id={EXPLANATION_ID}
          top
          class={css(lawText.measure, foldEnd.main)}
          head={
            <h2 class={css(lawText.chapter, lawText.chapterFoldHead)}>
              <FoldChevron />
              Penjelasan
            </h2>
          }
        >
          <DocumentNodes nodes={explanations().general} explanation />
        </Fold>
      </Show>
    </>
  );
};
