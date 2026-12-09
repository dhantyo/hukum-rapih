import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { CONCLUSIONS_ID, EXPLANATION_ID } from "../lib/anchors.ts";
import type { CompareIndex } from "../lib/compare-index.ts";
import { openingSummary } from "../lib/display.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import type { PasalNote } from "./article-notes.tsx";
import { DocumentNodes } from "./document-nodes.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";

const ASLI = ':is([data-format="asli"])';
const NO_PENJELASAN = ':is([data-penjelasan="sembunyi"])';
const NO_PEMBUKAAN = ':is([data-pembukaan="hide"])';
const NO_BATANG = ':is([data-batang="hide"])';
const NO_PENUTUP = ':is([data-penutup="hide"])';

const styles = stylex.create({
  prefaceBlock: {
    display: {
      default: "none",
      [stylex.when.ancestor(ASLI)]: "block",
      [stylex.when.ancestor(NO_PEMBUKAAN)]: "none",
    },
  },
  prefaceParagraph: {
    fontWeight: {
      default: null,
      [stylex.when.ancestor(ASLI)]: 600,
    },
    marginBlockEnd: {
      default: space.s2,
      [stylex.when.ancestor(ASLI)]: space.s5,
    },
    textAlign: {
      default: null,
      [stylex.when.ancestor(ASLI)]: "center",
    },
  },
  preamble: {
    borderBlockStyle: {
      default: "solid",
      [stylex.when.ancestor(ASLI)]: "none",
    },
    borderBlockColor: color.line,
    borderBlockWidth: 1,
    display: {
      default: null,
      [stylex.when.ancestor(NO_PEMBUKAAN)]: "none",
    },
    fontSize: {
      default: size.base,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    marginBlockEnd: {
      default: 0,
      [stylex.when.ancestor(ASLI)]: space.s6,
    },
  },
  preambleSummary: {
    gap: `${space.s1} ${space.s3}`,
    paddingBlock: space.s3,
    alignItems: "baseline",
    cursor: "pointer",
    display: {
      default: "flex",
      [stylex.when.ancestor(ASLI)]: "none",
    },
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
    fontFamily: {
      default: font.ui,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    fontSize: {
      default: size.sm,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    lineHeight: {
      default: 1.55,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    marginBlockStart: space.s7,
  },
  penjelasan: {
    borderBlockStartColor: color.line,
    borderBlockStartStyle: {
      default: "none",
      [stylex.when.ancestor(ASLI)]: "solid",
    },
    borderBlockStartWidth: 2,
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENJELASAN)]: "none",
    },
    marginBlockStart: 64,
    paddingBlockStart: {
      default: 0,
      [stylex.when.ancestor(ASLI)]: space.s6,
    },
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
}) => (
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
    <Show when={props.text.penjelasan.length > 0}>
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
        <DocumentNodes nodes={props.text.penjelasan} explanation />
      </Fold>
    </Show>
  </>
);
