import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { CONCLUSIONS_ID, EXPLANATION_ID } from "../lib/anchors.ts";
import type { CompareIndex } from "../lib/compare-index.ts";
import { openingSummary } from "../lib/display.ts";
import { splitExplanations } from "../lib/explanations.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import type { PasalNote } from "./article-notes.tsx";
import { DocumentNodes } from "./document-nodes.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";

const NO_PENJELASAN = ':is([data-penjelasan="hide"])';
const NO_PEMBUKAAN = ':is([data-pembukaan="hide"])';
const NO_BATANG = ':is([data-batang="hide"])';
const NO_PENUTUP = ':is([data-penutup="hide"])';

const styles = stylex.create({
  prefaceBlock: { display: "none" },
  prefaceParagraph: { marginBlockEnd: space.s2 },
  preamble: {
    borderBlockStyle: "solid",
    borderBlockColor: color.line,
    borderBlockWidth: 1,
    display: {
      default: null,
      [stylex.when.ancestor(NO_PEMBUKAAN)]: "none",
    },
    fontSize: size.base,
    marginBlockEnd: 0,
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
    position: "relative",
  },
  summaryTitle: { fontWeight: 600 },
  summaryMeta: { color: color.textMuted, fontSize: size.sm },
  body: {
    display: {
      default: null,
      [stylex.when.ancestor(NO_BATANG)]: "none",
    },
  },
  conclusions: {
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENUTUP)]: "none",
    },
    fontFamily: font.ui,
    fontSize: size.sm,
    lineHeight: 1.55,
    marginBlockStart: space.s7,
  },
  penjelasan: {
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "none",
    borderBlockStartWidth: 2,
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENJELASAN)]: "none",
    },
    marginBlockStart: 64,
    paddingBlockStart: 0,
  },
});

const PartFold = (props: {
  part: "pembukaan" | "batang" | "penutup";
  title: string;
  meta?: string;
  base: Parameters<typeof css>[0];
  children: JSX.Element;
}) => (
  <details
    open={props.part !== "pembukaan"}
    data-part={props.part}
    class={css(props.base, fold)}
  >
    <summary class={css(styles.preambleSummary, foldHead)}>
      <FoldChevron flexItem />
      <span class={css(styles.summaryTitle)}>{props.title}</span>
      <Show when={props.meta}>
        <span class={css(styles.summaryMeta)}>{props.meta}</span>
      </Show>
    </summary>
    {props.children}
  </details>
);

/** The parts of a law in reading order: preface, Pembukaan, Batang tubuh, Penutup and Penjelasan. */
export const LawBody = (props: {
  text: ReaderText;
  notes?: Record<string, PasalNote[]>;
  comparison?: CompareIndex;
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
          part="pembukaan"
          title="Pembukaan"
          meta={openingSummary(props.text.preamble).join(" · ")}
          base={[styles.preamble, lawText.measure]}
        >
          <DocumentNodes nodes={props.text.preamble} />
        </PartFold>
      </Show>
      <PartFold part="batang" title="Batang tubuh" base={styles.body}>
        <DocumentNodes
          nodes={props.text.body}
          top
          anchors={props.text.anchors}
          notes={props.notes}
          comparison={props.comparison}
          explanations={explanations().byPasal}
        />
      </PartFold>
      <Show when={props.text.conclusions.length > 0}>
        <PartFold
          part="penutup"
          title="Pengesahan dan pengundangan"
          base={[styles.conclusions, lawText.measure]}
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
          class={css(styles.penjelasan, lawText.measure)}
          head={
            <h2 class={css(lawText.chapter)}>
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
