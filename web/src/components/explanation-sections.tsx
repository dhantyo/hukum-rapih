import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { isPenjelasanTitle } from "../lib/explanations.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { foldEnd } from "../styles/fold-end.ts";
import { lawText } from "../styles/law-text.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import { FoldPreview } from "./article-section.tsx";
import { HeadingSection } from "./heading-section.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";

const styles = stylex.create({
  inline: {
    borderInlineStartColor: color.line,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockStart: space.s5,
    paddingInlineStart: space.s4,
  },
});

/** A part of the Penjelasan (Umum, Pasal demi Pasal): a fold under its heading, as a BAB of the body. The printed title has no heading of its own. */
export const ExplanationHeading = (props: {
  node: AknNode;
  label: string;
  id?: string;
  children: JSX.Element;
}) => (
  <Show
    when={!isPenjelasanTitle(props.node)}
    fallback={<section id={props.id}>{props.children}</section>}
  >
    <HeadingSection
      node={props.node}
      label={props.node.tag === "part" ? undefined : props.label}
      id={props.id}
      first={false}
      top={false}
    >
      {props.children}
    </HeadingSection>
  </Show>
);

/** The Penjelasan of one pasal: under that pasal, or a fold in the Penjelasan block when no pasal of the body has its number (so its heading links nowhere). */
export const ExplanationEntry = (props: {
  node: AknNode;
  id?: string;
  inline?: boolean;
  children: JSX.Element;
}) => {
  const label = () => `Pasal ${props.node.num ?? ""}`.trim();

  const headingId = () => (isPresent(props.id) ? `${props.id}-h` : undefined);

  return (
    <Show
      when={props.inline !== true}
      fallback={
        <section id={props.id} class={css(styles.inline)}>
          <h3 id={headingId()} class={css(lawText.articleHeading)}>
            Penjelasan
          </h3>
          {props.children}
        </section>
      }
    >
      <Fold
        id={props.id}
        class={css(foldEnd.article)}
        head={
          <>
            <h3 id={headingId()} class={css(lawText.articleHeading)}>
              <FoldChevron />
              {label()}
            </h3>
            <FoldPreview node={props.node} />
          </>
        }
      >
        {props.children}
      </Fold>
    </Show>
  );
};
