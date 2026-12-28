import * as stylex from "@stylexjs/stylex";
import { createSignal, For } from "solid-js";
import ArrowRight from "~icons/ph/arrow-right";
import ArrowsClockwise from "~icons/ph/arrows-clockwise";

import { chat } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const EXAMPLE_SETS = [
  [
    "Saya di-PHK tanpa pesangon. Apa hak saya?",
    "Ponsel yang baru saya beli rusak dan toko menolak menggantinya.",
    "Saya mau membuka usaha kecil. Apa saja aturannya?",
    "Berapa usia minimum untuk menikah?",
  ],
  [
    "Saya ditipu penjual online. Apa yang bisa saya lakukan?",
    "Penagih utang mengancam saya lewat WhatsApp. Apa hukumannya?",
    "Berapa lama cuti melahirkan?",
    "Setelah bercerai, siapa yang membiayai anak?",
  ],
  [
    "Orang masuk ke rumah saya tanpa izin. Apa hukumannya?",
    "Data pribadi saya disebar aplikasi pinjaman. Apa hak saya?",
    "Saya sakit lama. Apakah gaji saya tetap dibayar?",
    "Bisakah saya mendirikan PT sendirian?",
  ],
  [
    "Teman tidak mengembalikan motor yang saya pinjamkan.",
    "Kapan THR harus dibayar?",
    "Bolehkah toko menolak pengembalian barang?",
    "Apa isi Pasal 27 UU 11/2008?",
  ],
];

const styles = stylex.create({
  head: {
    alignItems: "center",
    color: color.textMuted,
    display: "flex",
    fontSize: size.sm,
    justifyContent: "space-between",
  },
  heading: { margin: 0, fontWeight: 500 },
  list: {
    margin: 0,
    padding: 0,
    gap: space.s2,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(18rem, 100%), 1fr))",
    listStyleType: "none",
    marginBlockStart: space.s1,
  },
  question: {
    borderColor: { default: color.line, ":hover": color.lineStrong },
    borderRadius: size.chatCard,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s3,
    paddingBlock: space.s2,
    paddingInline: space.s4,
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    blockSize: "100%",
    color: color.text,
    fontSize: size.sm,
    inlineSize: "100%",
    justifyContent: "space-between",
    lineHeight: 1.4,
    minBlockSize: "3.25rem",
    textAlign: "start",
  },
  arrow: { color: color.textMuted },
});

/** A few questions to start with; pressing one asks it, and "Contoh lain" shows the next few. */
export const ExampleQuestions = (props: {
  onAsk: (question: string) => void;
}) => {
  const [shown, setShown] = createSignal(0);

  return (
    <div>
      <div class={css(styles.head)}>
        <p class={css(styles.heading)}>Coba tanyakan</p>
        <button
          type="button"
          class={css(chat.pressable, chat.quiet, chat.focus)}
          onClick={() => {
            setShown((current) => (current + 1) % EXAMPLE_SETS.length);
          }}
        >
          <ArrowsClockwise class={css(chat.icon)} aria-hidden="true" />
          Contoh lain
        </button>
      </div>
      <ul class={css(styles.list)}>
        <For each={EXAMPLE_SETS[shown()]}>
          {(question) => (
            <li class={css(chat.enter)}>
              <button
                type="button"
                class={css(chat.pressable, styles.question, chat.focus)}
                onClick={() => {
                  props.onAsk(question);
                }}
              >
                {question}
                <ArrowRight
                  class={css(chat.icon, styles.arrow)}
                  aria-hidden="true"
                />
              </button>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
};
