import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";
import Check from "~icons/ph/check";
import Copy from "~icons/ph/copy";

import { createCopy } from "../lib/copy-text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { size } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const styles = stylex.create({
  copy: {
    paddingInline: 0,
    flexShrink: 0,
    inlineSize: size.tap,
    marginInlineStart: -1,
  },
  icon: { blockSize: size.chatIcon, inlineSize: size.chatIcon },
});

/** The small button beside a phone number or an email that copies it. */
export const CopyContact = (props: { text: string }) => {
  const { state, copy } = createCopy();

  const label = () =>
    ({
      idle: `Salin ${props.text}`,
      copied: "Tersalin",
      failed: "Gagal menyalin",
    })[state()];

  return (
    <button
      type="button"
      class={css(button.base, styles.copy)}
      title={label()}
      onClick={() => {
        void copy(props.text);
      }}
    >
      <Show
        when={state() === "copied"}
        fallback={<Copy class={css(styles.icon)} aria-hidden="true" />}
      >
        <Check class={css(styles.icon)} aria-hidden="true" />
      </Show>
      <span class={css(accessibility.visuallyHidden)}>{label()}</span>
    </button>
  );
};
