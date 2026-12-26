import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { PasalAnswer } from "../lib/pasal-answers.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { reading } from "../styles/reading.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  item: {
    paddingBlock: space.s4,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  name: { fontSize: size.md, fontWeight: 600 },
  title: { margin: 0, color: color.textMuted, fontSize: size.sm },
  quote: { margin: 0, marginBlockStart: space.s3 },
  part: { margin: 0, marginBlockEnd: space.s2 },
  note: { margin: 0, color: color.textMuted, fontSize: size.sm },
  caution: {
    margin: 0,
    borderInlineStartColor: color.text,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    fontSize: size.sm,
    marginBlockStart: space.s2,
    paddingInlineStart: space.s3,
  },
});

const CAUTIONS = {
  incomplete:
    "Teks ini belum memuat semua perubahan. Isinya bisa sudah berbeda; periksa halaman peraturannya.",
  untracked:
    "Perubahan atas peraturan jenis ini belum dilacak di sini. Isinya bisa sudah berbeda.",
} as const satisfies Record<NonNullable<PasalAnswer["caution"]>, string>;

/** One pasal found for a question: where it stands, its words as published, and why they may be out of date. */
export const PasalQuote = (props: { answer: PasalAnswer }) => (
  <li class={css(styles.item)}>
    <a class={css(linkStyles.base, styles.name)} href={props.answer.url}>
      {props.answer.cite} {props.answer.label}
    </a>
    <p class={css(styles.title)}>{props.answer.title}</p>
    <Show when={props.answer.caution}>
      {(caution) => <p class={css(styles.caution)}>{CAUTIONS[caution()]}</p>}
    </Show>
    <blockquote class={css(reading.law, styles.quote)}>
      <For each={props.answer.quote.parts}>
        {(part) => <p class={css(styles.part)}>{part}</p>}
      </For>
    </blockquote>
    <Show when={props.answer.quote.shortened}>
      <p class={css(styles.note)}>
        Hanya sebagian pasal yang dikutip. Buka pasalnya untuk teks lengkap.
      </p>
    </Show>
  </li>
);
