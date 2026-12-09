import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Match, NoHydration, Show, Switch } from "solid-js";

import {
  aliasOf,
  CONCLUSIONS_ID,
  elementId,
  EXPLANATION_ID,
} from "../lib/anchors.ts";
import { indexComparison } from "../lib/compare-index.ts";
import type { CompareIndex } from "../lib/compare-index.ts";
import type { LawComparison } from "../lib/compare.ts";
import { modernLabel, openingSummary } from "../lib/display.ts";
import { useLawTextPreferences } from "../lib/law-text-preferences.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { reading } from "../styles/reading.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";
import type { PasalNote } from "./article-notes.tsx";
import { ArticleSection } from "./article-section.tsx";
import { AddedPasal } from "./compare-block.tsx";
import {
  ExplanationEntry,
  ExplanationHeading,
} from "./explanation-sections.tsx";
import { HeadingSection } from "./heading-section.tsx";
import { Fold, FoldChevron, useFolds } from "./law-fold.tsx";
import { ReadingLabel } from "./reading-label.tsx";

const ASLI = ':is([data-format="asli"])';
const NO_PENJELASAN = ':is([data-penjelasan="sembunyi"])';
const NO_PEMBUKAAN = ':is([data-pembukaan="hide"])';
const NO_BATANG = ':is([data-batang="hide"])';
const NO_PENUTUP = ':is([data-penutup="hide"])';

const styles = stylex.create({
  numbered: {
    columnGap: space.s1,
    display: "grid",
    gridTemplateColumns: {
      default: `${size.hang} minmax(0, 1fr)`,
      [media.phone]: `${size.hangSm} minmax(0, 1fr)`,
    },
  },
  paragraph: { margin: 0, marginBlockEnd: space.s2 },
  served: {
    display: "contents",
  },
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
  spacedParagraph: {
    marginBlockEnd: {
      default: space.s3,
      [stylex.when.ancestor(ASLI)]: space.s2,
    },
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

const headingLabels = new Map([
  ["article", "Pasal"],
  ["chapter", "BAB"],
  ["part", "Bagian"],
  ["subpart", "Paragraf"],
]);

interface DocumentNodesProps {
  nodes: readonly AknNode[];
  top?: boolean;
  anchors?: Readonly<Record<string, string>>;
  explanation?: boolean;
  spaced?: boolean;
  notes?: Record<string, PasalNote[]>;
  comparison?: CompareIndex;
}

const noteOf = (
  alias: string | undefined,
  node: AknNode,
  notes: DocumentNodesProps["notes"]
) =>
  alias !== undefined &&
  isPresent(node.num) &&
  notes !== undefined &&
  Object.hasOwn(notes, node.num)
    ? notes[node.num]
    : undefined;

const DocumentNode = (
  props: Omit<DocumentNodesProps, "nodes"> & { node: AknNode; first: boolean }
) => {
  const explanation = () => props.explanation === true;
  const id = () => elementId(props.node, explanation());
  const alias = () => aliasOf(id(), props.anchors);
  const label = () => headingLabels.get(props.node.tag);
  const labels = () => props.comparison?.labels ?? [];

  const compare = () =>
    alias() !== undefined && isPresent(props.node.num)
      ? props.comparison?.blocks.get(props.node.num)
      : undefined;

  const same = () =>
    props.comparison?.ownChosen === true &&
    alias() !== undefined &&
    compare() === undefined;

  const added = () =>
    (isPresent(props.node.eId)
      ? props.comparison?.after[props.node.eId]
      : undefined) ?? [];

  const children = () => (
    <DocumentNodes
      nodes={props.node.children}
      anchors={props.anchors}
      explanation={props.explanation}
      spaced={props.spaced}
      notes={props.notes}
      comparison={props.comparison}
    />
  );

  return (
    <Switch
      fallback={
        <div
          id={id()}
          class={css(isPresent(props.node.num) && styles.numbered)}
        >
          <Show when={props.node.num}>
            {(num) => (
              <ReadingLabel
                original={num()}
                modern={explanation() ? modernLabel(num()) : num()}
              />
            )}
          </Show>
          <div>{children()}</div>
        </div>
      }
    >
      <Match when={props.node.tag === "p"}>
        <p
          id={id()}
          class={css(
            styles.paragraph,
            props.spaced === true && styles.spacedParagraph
          )}
        >
          {props.node.text}
        </p>
      </Match>
      <Match when={props.node.tag === "article" && explanation()}>
        <ExplanationEntry node={props.node} id={id()}>
          {children()}
        </ExplanationEntry>
      </Match>
      <Match when={props.node.tag === "article"}>
        <ArticleSection
          node={props.node}
          id={id()}
          alias={alias()}
          compare={compare()}
          same={same()}
          labels={labels()}
          first={props.first}
          top={props.top === true}
          notes={noteOf(alias(), props.node, props.notes)}
        >
          {children()}
        </ArticleSection>
        <For each={added()}>
          {(row) => <AddedPasal row={row} labels={labels()} />}
        </For>
      </Match>
      <Match when={label() !== undefined && explanation()}>
        <ExplanationHeading node={props.node} label={label() ?? ""} id={id()}>
          {children()}
        </ExplanationHeading>
      </Match>
      <Match when={label() !== undefined}>
        <HeadingSection
          node={props.node}
          label={label() ?? ""}
          id={id()}
          first={props.first}
          top={props.top === true}
        >
          {children()}
        </HeadingSection>
      </Match>
    </Switch>
  );
};

const DocumentNodes = (props: DocumentNodesProps) => (
  <For each={props.nodes}>
    {(node) => (
      <DocumentNode
        node={node}
        first={node === props.nodes[0]}
        top={props.top}
        anchors={props.anchors}
        explanation={props.explanation}
        spaced={props.spaced}
        notes={props.notes}
        comparison={props.comparison}
      />
    )}
  </For>
);

/** The body of one pasal as the reader shows it, without the heading or the fold. */
export const PasalText = (props: { node: AknNode }) => (
  <DocumentNodes nodes={props.node.children} />
);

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

const LawBody = (props: {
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

export const LawText = (props: {
  text: ReaderText;
  notes?: Record<string, PasalNote[]>;
  comparison?: LawComparison;
}) => {
  useFolds();

  let law: HTMLElement | undefined;

  const compareIndex = createMemo(
    () => props.comparison && indexComparison(props.comparison)
  );

  const plain = () => (compareIndex() === undefined ? props.text : undefined);

  // WARNING: the plain text sits under NoHydration, so only an effect out here can change its parts.
  useLawTextPreferences(
    () => law,
    () => ({ text: props.text, comparison: compareIndex() })
  );

  return (
    <article
      class={css(
        reading.law,
        props.comparison === undefined && lawText.measure
      )}
      data-law
      ref={(element: HTMLElement) => {
        law = element;
      }}
    >
      <Show
        when={plain()}
        keyed
        fallback={
          <LawBody
            text={props.text}
            notes={props.notes}
            comparison={compareIndex()}
          />
        }
      >
        {(text) => (
          <div class={css(styles.served)}>
            <NoHydration>
              <LawBody text={text} notes={props.notes} />
            </NoHydration>
          </div>
        )}
      </Show>
    </article>
  );
};
