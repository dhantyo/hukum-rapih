import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import Info from "~icons/ph/info";
import Warning from "~icons/ph/warning";

import type { NoticeView } from "../lib/document-view.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  bar: {
    paddingBlock: space.s3,
    paddingInline: space.s4,
    alignItems: "center",
    backgroundColor: color.backgroundSubtle,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: space.s1,
    color: color.text,
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    rowGap: space.s3,
  },
  older: {
    backgroundColor: color.modBackground,
    borderInlineStartColor: color.warn,
    color: color.modText,
  },
  message: {
    margin: 0,
    alignItems: "center",
    columnGap: space.s2,
    display: "flex",
    flexBasis: { default: "100%", [media.tablet]: "auto" },
    flexGrow: 1,
    fontWeight: 600,
  },
  icon: { flexShrink: 0 },
  note: {
    margin: 0,
    color: color.textMuted,
    flexBasis: "100%",
    fontSize: size.xs,
    fontWeight: 400,
  },
  links: {
    columnGap: space.s2,
    display: "flex",
    flexWrap: "wrap",
    rowGap: space.s2,
  },
});

const noteOf = (notice: NoticeView) =>
  "note" in notice ? notice.note : undefined;

/**
 * Above a law's text: which text this is and the buttons to move to another (decision 0060). A
 * merged text that is not the newest is amber; the original and an amending law's page are
 * neutral. The words are page chrome; the law's text is never changed.
 */
export const NoticeBar = (props: { notice: NoticeView }) => (
  <div
    role="note"
    class={css(
      styles.bar,
      props.notice.kind === "older-version" && styles.older
    )}
  >
    <p class={css(styles.message)}>
      {props.notice.kind === "older-version" ? (
        <Warning class={css(styles.icon)} aria-hidden="true" />
      ) : (
        <Info class={css(styles.icon)} aria-hidden="true" />
      )}
      {props.notice.text}
    </p>
    <Show when={props.notice.links.length > 0}>
      <div class={css(styles.links)}>
        <For each={props.notice.links} keyed={false}>
          {(link) => (
            <a class={css(button.base)} href={link().href}>
              {link().label}
            </a>
          )}
        </For>
      </div>
    </Show>
    <Show when={noteOf(props.notice)}>
      {(note) => <p class={css(styles.note)}>{note()}</p>}
    </Show>
  </div>
);
