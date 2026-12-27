import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { preview } from "../lib/display.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { fold } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import { ArticleNotes } from "./article-notes.tsx";
import type { PasalNote } from "./article-notes.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";
import { PasalCopyButton } from "./pasal-copy.tsx";

const CLOSED = ":not([open])";

const styles = stylex.create({
  alias: { display: "block", scrollMarginBlockStart: space.s4 },
  article: { scrollMarginBlockStart: space.s4 },
  preview: {
    overflow: "hidden",
    color: color.textMuted,
    display: {
      default: "none",
      [stylex.when.ancestor(CLOSED, fold)]: "block",
    },
    fontFamily: font.ui,
    fontSize: size.sm,
    fontWeight: 400,
    letterSpacing: 0,
    textOverflow: "ellipsis",
    textTransform: "none",
    whiteSpace: "nowrap",
  },
  frame: { marginBlockStart: space.s5, position: "relative" },
  firstFrame: { marginBlockStart: space.s2 },
  hitArticle: { paddingBlock: space.s1, marginBlockStart: 0 },
  besideCopy: { paddingInlineEnd: space.s8 },
});

/** The first words of a fold's text, shown beside its heading while it is closed. */
export const FoldPreview = (props: { node: AknNode }) => (
  <span class={css(styles.preview)} aria-hidden="true">
    {preview(props.node)}
  </span>
);

/** A pasal of the body: a fold with its heading, its notes and its text. */
export const ArticleSection = (props: {
  node: AknNode;
  id?: string;
  alias?: string;
  notes?: PasalNote[];
  /** The path of the law the text belongs to, which its notes link a comparison under. */
  law?: string;
  first: boolean;
  top: boolean;
  explanation?: JSX.Element;
  children: JSX.Element;
}) => {
  const heading = () =>
    !isPresent(props.node.num) && isPresent(props.node.heading)
      ? props.node.heading
      : `Pasal ${props.node.num ?? ""}`.trim();

  const copyable = () => isPresent(props.alias) && isPresent(props.node.num);

  return (
    <div class={css(styles.frame, props.first && styles.firstFrame)}>
      <Show when={copyable()}>
        <PasalCopyButton
          num={props.node.num ?? ""}
          anchor={props.alias ?? ""}
        />
      </Show>
      <Fold
        id={props.id}
        top={props.top}
        num={props.node.num}
        class={css(styles.article)}
        head={
          <>
            {isPresent(props.alias) && (
              <span id={props.alias} class={css(styles.alias)} />
            )}
            <h3
              id={isPresent(props.id) ? `${props.id}-h` : undefined}
              class={css(
                lawText.articleHeading,
                styles.hitArticle,
                copyable() && styles.besideCopy
              )}
            >
              <FoldChevron />
              {heading()}
            </h3>
            <FoldPreview node={props.node} />
          </>
        }
      >
        <Show when={props.notes}>
          {(notes) => (
            <ArticleNotes
              notes={notes()}
              num={props.node.num ?? ""}
              law={props.law}
            />
          )}
        </Show>
        <div
          id={isPresent(props.id) ? `${props.id}-c` : undefined}
          class={css(lawText.measure)}
        >
          {props.children}
          {props.explanation}
        </div>
      </Fold>
    </div>
  );
};
