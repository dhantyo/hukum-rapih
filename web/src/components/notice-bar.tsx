import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import Warning from "~icons/ph/warning";

import type { NoticeView } from "../lib/document-view.ts";
import { css } from "../styles/css.ts";
import { inkLinkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  bar: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    color: color.text,
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
    paddingInlineStart: space.s4,
  },
  older: { borderInlineStartColor: color.text },
  message: { margin: 0 },
  which: { fontWeight: 600 },
  icon: {
    marginInlineEnd: space.s2,
    verticalAlign: "-0.15em",
  },
  note: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockStart: space.s1,
  },
});

const warns = (notice: NoticeView) =>
  notice.kind === "older-version" ||
  notice.kind === "unread-changes" ||
  notice.kind === "incomplete";

const madeOf = (notice: NoticeView) =>
  "made" in notice ? notice.made : undefined;

const noteOf = (notice: NoticeView) =>
  "note" in notice ? notice.note : undefined;

/**
 * Above a law's text, one inset line (decision 0060): which text this is and links to move to
 * another, then a muted note on how it was made. A merged text that is not the newest, and a text
 * that lacks some of the changes made to it, have a darker rule and a warning icon; the original and an amending law's page are neutral. The words are page
 * chrome; the law's text is never changed.
 */
export const NoticeBar = (props: {
  notice: NoticeView;
  /** The page has no version strip, so the bar says itself what made the newest text. */
  withoutStrip?: boolean;
}) => (
  <div role="note" class={css(styles.bar, warns(props.notice) && styles.older)}>
    <p class={css(styles.message)}>
      <Show when={warns(props.notice)}>
        <Warning class={css(styles.icon)} aria-hidden="true" />
      </Show>
      <span class={css(styles.which)}>
        {props.notice.text}
        <Show when={props.withoutStrip === true && madeOf(props.notice)}>
          {(made) => `, ${made()}`}
        </Show>
      </span>
      <For each={props.notice.links} keyed={false}>
        {(link) => (
          <>
            {" · "}
            <a class={inkLinkClass} href={link().href}>
              {link().label}
            </a>
          </>
        )}
      </For>
    </p>
    <Show when={noteOf(props.notice)}>
      {(note) => <p class={css(styles.note)}>{note()}</p>}
    </Show>
  </div>
);
