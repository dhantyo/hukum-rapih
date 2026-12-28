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
  linkMark: { backgroundColor: color.backgroundSubtle, color: "inherit" },
});

/** Text with the parts a search found marked, the one look of a match on the site. */
export const MarkedText = (props: {
  parts: readonly { text: string; marked: boolean }[];
  /** Inside a link, whose colour the marked words must keep. */
  inLink?: boolean;
}) => (
  <For each={props.parts} keyed={false}>
    {(part) => (
      <Show when={part().marked} fallback={part().text}>
        <mark
          class={css(styles.mark, props.inLink === true && styles.linkMark)}
        >
          {part().text}
        </mark>
      </Show>
    )}
  </For>
);

/** `text` with the starts of words that match `query` marked. */
export const MatchedText = (props: {
  text: string;
  query: string;
  inLink?: boolean;
}) => (
  <MarkedText
    parts={markedParts(props.text, props.query)}
    inLink={props.inLink}
  />
);
