import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import type { ChatCitation } from "../lib/law-chat-schema.ts";
import { pasalLines } from "../lib/pasal-lines.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  root: {
    gap: space.s3,
    display: "flex",
    flexDirection: "column",
    fontSize: size.sm,
  },
  text: { margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-line" },
});

/** The passages of a pasal that an answer was written from, as the law's page prints them, and the way to that page. */
export const SourceExcerpt = (props: { source: ChatCitation }) => (
  <div class={css(styles.root)}>
    <For each={props.source.excerpts}>
      {(excerpt) => <p class={css(styles.text)}>{pasalLines(excerpt)}</p>}
    </For>
    <p class={css(styles.text)}>
      <a class={linkClass} href={props.source.href}>
        Buka di {props.source.citation}
      </a>
    </p>
  </div>
);
