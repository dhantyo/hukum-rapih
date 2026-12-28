import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import type { ChatFollowUp } from "../lib/law-chat-schema.ts";
import { chat } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  asked: {
    padding: space.s4,
    borderRadius: size.chatCard,
    gap: space.s3,
    backgroundColor: color.backgroundSubtle,
    display: "grid",
    marginBlockStart: space.s4,
  },
  question: { margin: 0, fontWeight: 600 },
  choices: {
    margin: 0,
    padding: 0,
    gap: space.s2,
    display: "flex",
    flexWrap: "wrap",
    listStyleType: "none",
  },
  choice: {
    borderColor: { default: color.lineStrong, ":hover": color.text },
    borderRadius: size.chatPill,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s4,
    backgroundColor: { default: color.surface, ":hover": color.background },
    color: color.text,
    fontSize: size.sm,
    minBlockSize: size.tap,
    textAlign: "start",
  },
});

/** What the assistant asks back, with replies to press. A reply is sent with its question, so the message can be read on its own. */
export const AskedBack = (props: {
  followUp: ChatFollowUp;
  onAsk: (question: string) => void;
}) => (
  <div class={css(styles.asked)}>
    <p class={css(styles.question)}>{props.followUp.question}</p>
    <ul class={css(styles.choices)} aria-label="Pilih jawaban">
      <For each={props.followUp.choices}>
        {(choice) => (
          <li>
            <button
              type="button"
              class={css(chat.pressable, styles.choice, chat.focus)}
              onClick={() => {
                props.onAsk(`${props.followUp.question} ${choice}`);
              }}
            >
              {choice}
            </button>
          </li>
        )}
      </For>
    </ul>
  </div>
);
