import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, Show } from "solid-js";
import BookOpen from "~icons/ph/book-open";

import { pasalSequence } from "../lib/pasal-sequence.ts";
import { pasalUrl, slashed } from "../lib/paths.ts";
import { READING_LINE } from "../lib/reading-place.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { media, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  link: { gap: space.s2 },
  panel: { inlineSize: "100%", marginBlockEnd: space.s4 },
  text: {
    display: { default: "none", [media.tablet]: "inline-flex" },
    marginBlockEnd: space.s4,
  },
});

const pasalBeingRead = () => {
  const line = innerHeight * READING_LINE;

  return [
    ...document.querySelectorAll<HTMLElement>("[data-part=batang] [data-num]"),
  ].findLast(
    (fold) =>
      fold.getClientRects().length > 0 &&
      fold.getBoundingClientRect().top <= line
  )?.id;
};

/**
 * The way from a whole text to its pasal one at a time (decision 0093). It leads to the pasal the
 * reader is at: the address is worked out when they reach for the link, so a click, a new tab and
 * a copied address all agree.
 */
export const ReadByPasal = (props: {
  text: TextOutline;
  /** In the contents, where it fills the panel; else above the text, where the contents are in the drawer. */
  inPanel?: boolean;
}) => {
  const location = useLocation();
  const stops = createMemo(() => pasalSequence(props.text));
  const [at, setAt] = createSignal<string | undefined>();
  const stop = () => stops().find((one) => one.eId === at()) ?? stops()[0];

  const aim = () => {
    setAt(pasalBeingRead());
  };

  return (
    <Show when={stops().length > 1}>
      <a
        class={css(
          button.base,
          styles.link,
          props.inPanel === true ? styles.panel : styles.text
        )}
        href={pasalUrl(slashed(location.pathname), stop().key)}
        onPointerEnter={aim}
        onPointerDown={aim}
        onFocus={aim}
      >
        <BookOpen width="16" height="16" aria-hidden="true" />
        Baca per pasal
      </a>
    </Show>
  );
};
