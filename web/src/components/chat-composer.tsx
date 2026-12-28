import * as stylex from "@stylexjs/stylex";
import { Textarea } from "@ui-sdk/solid/textarea";
import { createUniqueId, Show, useContext } from "solid-js";
import ArrowUp from "~icons/ph/arrow-up";
import Stop from "~icons/ph/stop-fill";

import {
  QUESTION_MAX_CHARS,
  QUESTION_MIN_CHARS,
} from "../lib/law-chat-schema.ts";
import { LawChatContext } from "../lib/law-chat.ts";
import { chat as look } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const styles = stylex.create({
  form: {
    padding: space.s1,
    borderColor: {
      default: color.lineStrong,
      ":focus-within": color.text,
    },
    borderRadius: size.chatBubble,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s1,
    alignItems: "end",
    backgroundColor: color.surface,
    boxShadow: {
      default: `0 0.25rem 1.25rem ${color.shadow}`,
      ":focus-within": `0 0 0 1px ${color.text}, 0 0.25rem 1.25rem ${color.shadow}`,
    },
    display: "flex",
  },
  input: {
    font: "inherit",
    borderWidth: 0,
    paddingBlock: space.s2,
    paddingInline: space.s3,
    backgroundColor: "transparent",
    boxSizing: "border-box",
    color: color.text,
    flexGrow: 1,
    lineHeight: 1.5,
    maxBlockSize: "10rem",
    minBlockSize: size.tap,
    minInlineSize: 0,
    outlineStyle: "none",
    resize: "none",
    "::placeholder": { color: color.textMuted },
  },
  send: {
    padding: 0,
    borderRadius: size.chatPill,
    backgroundColor: color.text,
    blockSize: size.chatRound,
    color: color.background,
    cursor: { default: "pointer", ":disabled": "default" },
    flexShrink: 0,
    inlineSize: size.chatRound,
    justifyContent: "center",
    marginBlockEnd: space.s1,
    marginInlineEnd: space.s1,
    opacity: { default: 1, ":disabled": 0.3, ":hover": 0.85 },
  },
  error: {
    color: color.text,
    display: "block",
    fontSize: size.sm,
    marginBlockEnd: { default: space.s2, ":empty": 0 },
  },
  note: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    paddingBlockStart: space.s2,
    textAlign: "center",
  },
});

/** The question field of the law chat; its round button sends, and stops a question that is under way. */
export const ChatComposer = () => {
  const chat = useContext(LawChatContext);
  const inputId = createUniqueId();

  return (
    <div>
      <output class={css(styles.error)}>{chat.error()}</output>
      <form
        class={css(styles.form)}
        onSubmit={(event) => {
          event.preventDefault();
          void chat.ask(chat.draft());
        }}
      >
        <label class={css(accessibility.visuallyHidden)} for={inputId}>
          Pertanyaan
        </label>
        <Textarea
          autoResize
          class={css(styles.input)}
          id={inputId}
          rows={1}
          placeholder="Tulis pertanyaan…"
          minlength={QUESTION_MIN_CHARS}
          maxlength={QUESTION_MAX_CHARS}
          required
          value={chat.draft()}
          onValueChange={(next) => {
            chat.setDraft(next);
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <Show
          when={chat.pending()}
          fallback={
            <button
              class={css(look.pressable, styles.send, look.focus)}
              type="submit"
              aria-label="Kirim"
              title="Kirim"
              disabled={chat.draft().trim() === ""}
            >
              <ArrowUp class={css(look.icon)} aria-hidden="true" />
            </button>
          }
        >
          <button
            class={css(look.pressable, styles.send, look.focus)}
            type="button"
            aria-label="Batalkan"
            title="Batalkan"
            onClick={chat.cancel}
          >
            <Stop class={css(look.icon)} aria-hidden="true" />
          </button>
        </Show>
      </form>
      <p class={css(styles.note)}>
        Dibuat oleh AI dan bisa keliru. Periksa pasalnya; ini bukan nasihat
        hukum.
      </p>
    </div>
  );
};
