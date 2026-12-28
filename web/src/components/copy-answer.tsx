import * as stylex from "@stylexjs/stylex";
import { createSignal, Show } from "solid-js";
import Check from "~icons/ph/check";
import Copy from "~icons/ph/copy";

import { answerText } from "../lib/answer-text.ts";
import type { ChatMessage } from "../lib/law-chat.ts";
import { chat } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { space } from "../styles/tokens.stylex.ts";

const COPY_LABELS = {
  idle: "Salin jawaban",
  copied: "Tersalin",
  failed: "Gagal menyalin",
};

const styles = stylex.create({
  copy: {
    justifySelf: "start",
    marginBlockStart: space.s2,
    marginInlineStart: `calc(-1 * ${space.s3})`,
  },
});

/** Copies an answer with its sources. */
export const CopyAnswer = (props: { message: ChatMessage }) => {
  const [state, setState] = createSignal<keyof typeof COPY_LABELS>("idle");

  const copy = async () => {
    const { content, citations } = props.message;

    try {
      await navigator.clipboard.writeText(
        answerText(content, citations, location.origin)
      );
      setState("copied");
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }

      setState("failed");
    }
  };

  return (
    <button
      type="button"
      class={css(chat.pressable, chat.quiet, styles.copy, chat.focus)}
      onClick={() => {
        void copy();
      }}
    >
      <Show
        when={state() === "copied"}
        fallback={<Copy class={css(chat.icon)} aria-hidden="true" />}
      >
        <Check class={css(chat.icon)} aria-hidden="true" />
      </Show>
      {COPY_LABELS[state()]}
    </button>
  );
};
