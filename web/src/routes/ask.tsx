import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createSignal, For, Match, Show, Switch } from "solid-js";

import { PageTitle } from "../components/page-title.tsx";
import { PasalQuote } from "../components/pasal-quote.tsx";
import { loadPagefind } from "../lib/pagefind.ts";
import { findPasal } from "../lib/pasal-answers.ts";
import type { PasalAnswer } from "../lib/pasal-answers.ts";
import { regulationsUrl } from "../lib/regulations.ts";
import { corpusRelease } from "../lib/search-data.ts";
import { searchFormText } from "../lib/search-form.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const EXAMPLES = [
  "Berapa lama cuti melahirkan untuk pekerja?",
  "Berapa umur minimal untuk menikah?",
  "Apa hukuman kalau naik motor tidak pakai helm?",
];

const styles = stylex.create({
  page: { maxInlineSize: size.measure },
  lead: { color: color.textMuted, fontSize: size.lg },
  examples: {
    gap: space.s2,
    alignItems: "flex-start",
    display: "flex",
    flexDirection: "column",
  },
  example: { textAlign: "start" },
  list: { margin: 0, padding: 0, listStyle: "none" },
  exchange: {
    marginBlockStart: space.s6,
    scrollMarginBlockStart: size.header,
  },
  asked: { margin: 0, color: color.textMuted, fontSize: size.sm },
  question: { margin: 0, fontSize: size.lg, overflowWrap: "anywhere" },
  answer: { marginBlockStart: space.s3 },
  composer: {
    paddingBlock: space.s3,
    backgroundColor: color.background,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    insetBlockEnd: 0,
    marginBlockStart: space.s6,
    position: "sticky",
    zIndex: 11,
  },
  row: { gap: space.s2, display: "flex" },
  field: { flexGrow: 1, fontSize: size.base, minWidth: 0 },
  limits: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockStart: space.s2,
  },
});

interface Exchange {
  id: number;
  question: string;
  outcome: "searching" | "failed" | PasalAnswer[];
}

const Nothing = (props: { question: string }) => (
  <>
    <p>
      Tidak ada pasal yang cukup cocok dengan pertanyaan ini. Coba kata lain,
      atau{" "}
      <a class={linkClass} href={regulationsUrl({ q: props.question })}>
        cari di semua peraturan
      </a>
      .
    </p>
    <p>
      Peraturan daerah, peraturan menteri, dan KUH Perdata belum ada di sini.
    </p>
  </>
);

const Found = (props: { answers: PasalAnswer[] }) => (
  <>
    <p>
      Pasal yang paling cocok dengan kata-kata Anda. Baca dulu: belum tentu
      menjawab pertanyaannya.
    </p>
    <ol class={css(styles.list)}>
      <For each={props.answers}>
        {(answer) => <PasalQuote answer={answer} />}
      </For>
    </ol>
  </>
);

const ExchangeView = (props: { exchange: Exchange }) => {
  const answers = () =>
    Array.isArray(props.exchange.outcome) ? props.exchange.outcome : [];

  return (
    <li class={css(styles.exchange)} id={`tanya-${props.exchange.id}`}>
      <p class={css(styles.asked)}>Anda bertanya</p>
      <h2 class={css(styles.question)}>{props.exchange.question}</h2>
      <div class={css(styles.answer)}>
        <Switch fallback={<Found answers={answers()} />}>
          <Match when={props.exchange.outcome === "searching"}>
            <p>Mencari pasal…</p>
          </Match>
          <Match when={props.exchange.outcome === "failed"}>
            <p>Pencarian gagal. Kirim pertanyaannya sekali lagi.</p>
          </Match>
          <Match when={answers().length === 0}>
            <Nothing question={props.exchange.question} />
          </Match>
        </Switch>
      </div>
    </li>
  );
};

const Ask = () => {
  const [exchanges, setExchanges] = createSignal<Exchange[]>([]);
  let asked = 0;

  const settle = (id: number, outcome: Exchange["outcome"]) => {
    setExchanges((all) =>
      all.map((exchange) =>
        exchange.id === id ? { ...exchange, outcome } : exchange
      )
    );
  };

  const ask = async (question: string) => {
    if (question === "") {
      return;
    }

    asked += 1;
    const id = asked;
    setExchanges((all) => [...all, { id, question, outcome: "searching" }]);

    try {
      const index = await loadPagefind(corpusRelease(), "ask-index");
      settle(id, await findPasal(index, question));
    } catch (error) {
      console.error("Question search failed", error);
      settle(id, "failed");
    }

    requestAnimationFrame(() => {
      document
        .querySelector(`#tanya-${id}`)
        ?.scrollIntoView({ block: "start" });
    });
  };

  return (
    <main class={css(styles.page)}>
      <PageTitle>Tanya</PageTitle>
      <Meta
        name="description"
        content="Tulis pertanyaan hukum dengan bahasa sehari-hari dan baca pasal yang paling cocok, dikutip dari teks peraturan yang berlaku."
      />
      <h1>Tanya hukum</h1>
      <p class={css(styles.lead)}>
        Tulis pertanyaan dengan bahasa sehari-hari. Anda mendapat kutipan pasal
        beserta sumbernya.
      </p>
      <Show when={exchanges().length === 0}>
        <div class={css(styles.examples)}>
          <For each={EXAMPLES}>
            {(example) => (
              <button
                class={css(button.base, styles.example)}
                type="button"
                onClick={() => {
                  void ask(example);
                }}
              >
                {example}
              </button>
            )}
          </For>
        </div>
      </Show>
      <ol class={css(styles.list)} aria-live="polite" aria-label="Percakapan">
        <For each={exchanges()} keyed={(exchange) => exchange.id}>
          {(exchange) => <ExchangeView exchange={exchange()} />}
        </For>
      </ol>
      <form
        class={css(styles.composer)}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          void ask(searchFormText(new FormData(form)));
          form.reset();
        }}
      >
        <label class={css(accessibility.visuallyHidden)} for="ask-question">
          Pertanyaan Anda
        </label>
        <div class={css(styles.row)}>
          <input
            class={css(field.base, styles.field)}
            id="ask-question"
            name="q"
            type="text"
            maxlength={200}
            autocomplete="off"
            placeholder="Tulis pertanyaan Anda…"
          />
          <button class={css(button.base)} type="submit">
            Tanya
          </button>
        </div>
        <p class={css(styles.limits)}>
          Uji coba. Mencari berdasarkan kata, bukan nasihat hukum.
        </p>
      </form>
    </main>
  );
};

export default Ask;
