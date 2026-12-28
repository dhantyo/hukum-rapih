import * as stylex from "@stylexjs/stylex";
import { For, Match, Show, Switch } from "solid-js";

import { aliasOf, elementId } from "../lib/anchors.ts";
import { pasalKey } from "../lib/display.ts";
import { pasalKeyOf } from "../lib/pasal-sequence.ts";
import { pasalUrl } from "../lib/paths.ts";
import { linkedParts } from "../lib/text-links.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";
import type { PasalNote } from "./article-notes.tsx";
import { ArticleNotes } from "./article-notes.tsx";
import { ArticleSection } from "./article-section.tsx";
import {
  ExplanationEntry,
  ExplanationHeading,
} from "./explanation-sections.tsx";
import { HeadingSection } from "./heading-section.tsx";
import {
  DecisionPoint,
  PREAMBLE_PARTS,
  PreamblePart,
} from "./preamble-part.tsx";

const styles = stylex.create({
  numbered: {
    columnGap: space.s1,
    display: "grid",
    gridTemplateColumns: {
      default: `${size.hang} minmax(0, 1fr)`,
      [media.phone]: `${size.hangSm} minmax(0, 1fr)`,
    },
  },
  numberedExplanation: {
    columnGap: space.s2,
    gridTemplateColumns: {
      default: `minmax(${size.hang}, max-content) minmax(0, 1fr)`,
      [media.phone]: `minmax(${size.hangSm}, max-content) minmax(0, 1fr)`,
    },
  },
  paragraph: { margin: 0, marginBlockEnd: space.s2 },
  spacedParagraph: { marginBlockEnd: space.s3 },
  quote: {
    margin: 0,
    borderInlineStartColor: color.line,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    marginBlockEnd: space.s2,
    paddingInlineStart: space.s4,
  },
  tableScroll: {
    marginBlockEnd: space.s4,
    overflowX: "auto",
  },
  table: {
    borderCollapse: "collapse",
    fontSize: size.sm,
    inlineSize: "100%",
    lineHeight: 1.5,
    minInlineSize: "36rem",
  },
  cell: {
    borderColor: color.line,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s2,
    textAlign: "start",
    verticalAlign: "top",
  },
  headCell: {
    backgroundColor: color.backgroundSubtle,
    fontFamily: font.ui,
    fontWeight: 600,
  },
});

/** The word printed before the number of each kind of heading. */
export const headingLabels = new Map([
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
  /** The path of the law the text belongs to, which the notes link a comparison under. */
  law?: string;
  explanations?: ReadonlyMap<string, AknNode>;
  /** Each pasal has a page of its own under the text's address, which its heading links to (decision 0093). */
  paged?: boolean;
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

const headingNotes = (node: AknNode, notes: DocumentNodesProps["notes"]) => {
  const name = isPresent(node.num) ? `BAB ${node.num}` : (node.heading ?? "");

  return node.tag === "chapter" &&
    notes !== undefined &&
    Object.hasOwn(notes, name)
    ? notes[name]
    : undefined;
};

const TableCell = (props: { cell: AknNode }) => (
  <Show
    when={props.cell.tag === "th"}
    fallback={
      <td
        class={css(styles.cell)}
        colspan={props.cell.colspan}
        rowspan={props.cell.rowspan}
      >
        <DocumentNodes nodes={props.cell.children} />
      </td>
    }
  >
    <th
      class={css(styles.cell, styles.headCell)}
      colspan={props.cell.colspan}
      rowspan={props.cell.rowspan}
      scope={props.cell.colspan === undefined ? "col" : "colgroup"}
    >
      <DocumentNodes nodes={props.cell.children} />
    </th>
  </Show>
);

const LawTable = (props: { node: AknNode }) => (
  <div class={css(styles.tableScroll)}>
    <table class={css(styles.table)}>
      <tbody>
        <For each={props.node.children}>
          {(row) => (
            <tr>
              <For each={row.children}>
                {(cell) => <TableCell cell={cell} />}
              </For>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  </div>
);

const DocumentNode = (
  props: Omit<DocumentNodesProps, "nodes"> & {
    node: AknNode;
    first: boolean;
    afterChapter: boolean;
  }
) => {
  const explanation = () => props.explanation === true;
  const id = () => elementId(props.node, explanation());
  const alias = () => aliasOf(id(), props.anchors);
  const label = () => headingLabels.get(props.node.tag);

  const pageHref = () =>
    props.paged === true && isPresent(props.node.eId)
      ? pasalUrl("", pasalKeyOf(props.node.eId, props.anchors ?? {}))
      : undefined;

  const pasalExplanation = () =>
    !explanation() && alias() !== undefined && isPresent(props.node.num)
      ? props.explanations?.get(pasalKey(props.node.num))
      : undefined;

  const children = () => (
    <DocumentNodes
      nodes={props.node.children}
      anchors={props.anchors}
      explanation={props.explanation}
      spaced={props.spaced}
      notes={props.notes}
      law={props.law}
      explanations={props.explanations}
      paged={props.paged}
    />
  );

  return (
    <Switch
      fallback={
        <div
          id={id()}
          class={css(
            isPresent(props.node.num) && styles.numbered,
            isPresent(props.node.num) &&
              explanation() &&
              styles.numberedExplanation
          )}
        >
          {props.node.num}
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
          <For each={linkedParts(props.node.text ?? "", props.node.links)}>
            {(part) =>
              part.href === undefined ? (
                part.text
              ) : (
                <a class={linkClass} href={part.href}>
                  {part.text}
                </a>
              )
            }
          </For>
        </p>
      </Match>
      <Match
        when={
          PREAMBLE_PARTS.has(props.node.tag) && isPresent(props.node.heading)
        }
      >
        <PreamblePart node={props.node} id={id()}>
          {children()}
        </PreamblePart>
      </Match>
      <Match when={props.node.tag === "block" && isPresent(props.node.heading)}>
        <DecisionPoint node={props.node}>{children()}</DecisionPoint>
      </Match>
      <Match when={props.node.tag === "table"}>
        <LawTable node={props.node} />
      </Match>
      <Match when={props.node.tag === "quote"}>
        <blockquote class={css(styles.quote)}>{children()}</blockquote>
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
          top={props.top === true}
          href={pageHref()}
          notes={noteOf(alias(), props.node, props.notes)}
          law={props.law}
          explanation={
            <Show when={pasalExplanation()}>
              {(entry) => (
                <ExplanationEntry
                  node={entry()}
                  id={elementId(entry(), true)}
                  inline
                >
                  <DocumentNodes nodes={entry().children} explanation />
                </ExplanationEntry>
              )}
            </Show>
          }
        >
          {children()}
        </ArticleSection>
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
          afterChapter={props.node.tag === "chapter" && props.afterChapter}
          top={props.top === true}
        >
          <Show when={headingNotes(props.node, props.notes)}>
            {(notes) => <ArticleNotes notes={notes()} num="" />}
          </Show>
          {children()}
        </HeadingSection>
      </Match>
    </Switch>
  );
};

/** Law text nodes in order, each drawn by its tag: a paragraph, a pasal, a heading or a numbered item. */
export const DocumentNodes = (props: DocumentNodesProps) => (
  <For each={props.nodes}>
    {(node, index) => (
      <DocumentNode
        node={node}
        first={node === props.nodes[0]}
        afterChapter={props.nodes[index() - 1]?.tag === "chapter"}
        top={props.top}
        anchors={props.anchors}
        explanation={props.explanation}
        spaced={props.spaced}
        notes={props.notes}
        law={props.law}
        explanations={props.explanations}
        paged={props.paged}
      />
    )}
  </For>
);
