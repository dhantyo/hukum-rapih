import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { pasalKey } from "../lib/display.ts";
import { isPenjelasanTitle } from "../lib/explanations.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { linkClass } from "../styles/link.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";

const NO_PENJELASAN = ':is([data-penjelasan="hide"])';

const styles = stylex.create({
  entry: {
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENJELASAN)]: "none",
    },
  },
  inline: {
    borderInlineStartColor: color.line,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    fontFamily: font.ui,
    fontSize: size.sm,
    paddingInlineStart: space.s4,
  },
});

/** A heading of the Penjelasan, which does not fold. */
export const ExplanationHeading = (props: {
  node: AknNode;
  label: string;
  id?: string;
  children: JSX.Element;
}) => {
  const heading = () => props.node.heading ?? "";

  const number = () =>
    props.node.tag === "part"
      ? props.node.num
      : `${props.label} ${props.node.num ?? ""}`.trim();

  return (
    <section id={props.id}>
      <Show when={!isPenjelasanTitle(props.node)}>
        <h2 class={css(lawText.chapter, lawText.part)}>
          {number()}
          {isPresent(heading()) && (
            <>
              {" "}
              <span class={css(lawText.headingSub)}>{heading()}</span>
            </>
          )}
        </h2>
      </Show>
      {props.children}
    </section>
  );
};

/** The Penjelasan of one pasal, shown under that pasal or in the Penjelasan block when unmatched. */
export const ExplanationEntry = (props: {
  node: AknNode;
  id?: string;
  inline?: boolean;
  children: JSX.Element;
}) => {
  const key = () =>
    isPresent(props.node.num) ? pasalKey(props.node.num) : undefined;

  const label = () => `Pasal ${props.node.num ?? ""}`.trim();

  return (
    <section
      id={props.id}
      class={css(styles.entry, props.inline === true && styles.inline)}
    >
      <h3
        id={isPresent(props.id) ? `${props.id}-h` : undefined}
        class={css(lawText.articleHeading)}
      >
        <Show
          when={props.inline === true}
          fallback={
            isPresent(key()) ? (
              <a class={linkClass} href={`#pasal-${key()}`} target="_self">
                {label()}
              </a>
            ) : (
              label()
            )
          }
        >
          Penjelasan
        </Show>
      </h3>
      {props.children}
    </section>
  );
};
