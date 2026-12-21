import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { LawLampiran } from "../lib/document-view.ts";
import { lampiranUrl } from "../lib/paths.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { foldHead } from "../styles/markers.stylex.ts";
import { color, space } from "../styles/tokens.stylex.ts";
import { LeadChevron } from "./law-fold.tsx";

const styles = stylex.create({
  list: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    marginBlockStart: 64,
  },
  head: { marginBlock: 0, paddingBlockStart: 0 },
  link: {
    paddingBlock: space.s4,
    color: "inherit",
    display: "block",
    paddingInlineEnd: space.s6,
    position: "relative",
    textDecorationLine: { default: "none", ":hover": "underline" },
  },
});

/**
 * A heading for each of a law's Lampiran after its text, the last parts after the Penjelasan.
 * A Lampiran has a page of its own (a budget law's runs to megabytes), so each heading links there
 * and its arrow points on, where a fold's turns.
 */
export const LampiranHeads = (props: { lampiran: LawLampiran }) => (
  <Show when={props.lampiran.names.length > 0}>
    <nav aria-label="Lampiran" class={css(styles.list, lawText.measure)}>
      <For each={props.lampiran.names}>
        {(name, index) => (
          <h2 class={css(lawText.chapter, styles.head)}>
            <a
              href={lampiranUrl(props.lampiran.law, index() + 1)}
              class={css(styles.link, foldHead)}
            >
              <LeadChevron />
              {name}
            </a>
          </h2>
        )}
      </For>
    </nav>
  </Show>
);
