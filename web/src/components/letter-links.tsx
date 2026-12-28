import * as stylex from "@stylexjs/stylex";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
} from "solid-js";

import { centreCurrent } from "../lib/centre-current.ts";
import { followGroups, onReaderScroll } from "../lib/letter-place.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { stickyLinks } from "../styles/sticky-links.ts";
import { size } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  row: { columnGap: 0 },
  letter: {
    fontWeight: 600,
    justifyContent: "center",
    minInlineSize: size.tap,
  },
});

/**
 * The letters of an A-Z list in a row that stays under the header, the letter being read marked. A
 * letter just followed stays marked until the reader scrolls on, because the last groups are too
 * short to reach the top of the window, where the turns of `followGroups` are close together. Each letter says whether it is current, because the router
 * marks a link to the page it is on as `aria-current="page"` when it does not.
 */
export const LetterLinks = (props: {
  label: string;
  letters: readonly { letter: string; id: string }[];
}) => {
  let row!: HTMLElement;
  const [reading, setReading] = createSignal<string | undefined>();
  const [followed, setFollowed] = createSignal<string | undefined>();
  const current = createMemo(() => followed() ?? reading());

  createEffect(
    () => props.letters.map(({ id }) => id),
    (ids) =>
      followGroups(ids, (id) => {
        setReading(id);
      })
  );

  createEffect(
    () => current(),
    () => {
      centreCurrent(row);
    }
  );

  onSettled(() =>
    onReaderScroll(row, () => {
      setFollowed(undefined);
    })
  );

  return (
    <div class={css(stickyLinks.bar)}>
      <nav
        class={css(stickyLinks.row, styles.row)}
        aria-label={props.label}
        ref={(element: HTMLElement) => {
          row = element;
        }}
      >
        <For each={props.letters}>
          {({ letter, id }) => (
            <a
              class={css(
                linkStyles.base,
                stickyLinks.link,
                styles.letter,
                current() === id && stickyLinks.current
              )}
              href={`#${id}`}
              aria-current={current() === id ? "true" : "false"}
              onClick={() => {
                setFollowed(id);
              }}
            >
              {letter}
            </a>
          )}
        </For>
      </nav>
    </div>
  );
};
