import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { TopicList } from "../components/topic-list.tsx";
import { topicsQuery } from "../lib/queries.ts";
import { groupByLetter } from "../lib/topic-index.ts";
import { css } from "../styles/css.ts";
import { linkClass, linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  lead: { color: color.textMuted, maxWidth: size.measure },
  letters: {
    borderBlockStyle: "solid",
    borderBlockColor: color.line,
    borderBlockWidth: 1,
    columnGap: space.s1,
    display: "flex",
    flexWrap: "wrap",
    marginBlockStart: space.s5,
  },
  letter: {
    placeItems: "center",
    textDecoration: { default: "none", ":hover": "underline" },
    color: color.text,
    display: "grid",
    fontWeight: 600,
    minBlockSize: size.tap,
    minInlineSize: size.tap,
  },
  group: {
    columnGap: space.s5,
    display: "grid",
    gridTemplateColumns: { default: "3rem 1fr", [media.phone]: "1fr" },
    marginBlockStart: space.s6,
    scrollMarginBlockStart: `calc(${size.header} + ${space.s4})`,
  },
  heading: { margin: 0, fontSize: size.xl },
});

const anchorOf = (letter: string) => `huruf-${letter.toLowerCase()}`;

/** The top topics (decision 0064) from A to Z: BPK's subjects and the topics of `data/topik/`. */
const Topics = () => {
  const index = createMemo(async () => await topicsQuery());
  const groups = createMemo(() => groupByLetter(index().topics));

  return (
    <main>
      <PageTitle>Topik</PageTitle>
      <Meta
        name="description"
        content="Undang-undang Indonesia menurut topik."
      />
      <Breadcrumbs crumbs={[{ label: "Topik" }]} />
      <h1>Topik</h1>
      <p class={css(styles.lead)}>
        Topik utama adalah subjek yang diberikan{" "}
        <a class={linkClass} href="https://peraturan.bpk.go.id">
          peraturan.bpk.go.id
        </a>{" "}
        untuk setiap undang-undang, ditulis seperti aslinya.
      </p>
      <nav class={css(styles.letters)} aria-label="Topik menurut huruf">
        <For each={groups()}>
          {({ letter }) => (
            <a
              class={css(linkStyles.base, styles.letter)}
              href={`#${anchorOf(letter)}`}
            >
              {letter}
            </a>
          )}
        </For>
      </nav>
      <For each={groups()}>
        {({ letter, topics }) => (
          <section class={css(styles.group)} id={anchorOf(letter)}>
            <h2 class={css(styles.heading)}>{letter}</h2>
            <TopicList topics={topics} />
          </section>
        )}
      </For>
    </main>
  );
};

export default Topics;
