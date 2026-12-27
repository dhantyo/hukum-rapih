import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { markedParts } from "../lib/search-marks.ts";
import { css } from "../styles/css.ts";
import { color } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  mark: {
    backgroundColor: color.line,
    boxShadow: `inset 0 -2px 0 ${color.lineStrong}`,
    color: color.text,
  },
});

/** Text with the parts a search found marked, the one look of a match on the site. */
export const MarkedText = (props: {
  parts: readonly { text: string; marked: boolean }[];
}) => (
  <For each={props.parts} keyed={false}>
    {(part) => (
      <Show when={part().marked} fallback={part().text}>
        <mark class={css(styles.mark)}>{part().text}</mark>
      </Show>
    )}
  </For>
);

/** `text` with the starts of words that match `query` marked. */
export const MatchedText = (props: { text: string; query: string }) => (
  <MarkedText parts={markedParts(props.text, props.query)} />
);
