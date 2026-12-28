import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { EverydayTopics } from "../components/everyday-topics.tsx";
import { LetterLinks } from "../components/letter-links.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { TopicList } from "../components/topic-list.tsx";
import { topicsQuery } from "../lib/queries.ts";
import { groupByLetter } from "../lib/topic-index.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  lead: { color: color.textMuted, maxWidth: size.measure },
  group: {
    columnGap: space.s5,
    display: "grid",
    gridTemplateColumns: { default: "3rem 1fr", [media.phone]: "1fr" },
    marginBlockStart: space.s6,
    scrollMarginBlockStart: `calc(${size.header} + ${size.tap} + ${space.s4})`,
  },
  section: { marginBlockStart: space.s7 },
  first: { marginBlockStart: space.s5 },
  title: { marginBlockEnd: space.s2, marginBlockStart: 0 },
  letterHead: { margin: 0, fontSize: size.xl },
});

const anchorOf = (letter: string) => `huruf-${letter.toLowerCase()}`;

/** The everyday topics (decision 0106), then the top topics (decision 0064) from A to Z: BPK's subjects and the topics of `data/topik/`. */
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
      <Show when={index().everyday.length > 0}>
        <section class={css(styles.first)}>
          <h2 class={css(styles.title)}>Topik sehari-hari</h2>
          <p class={css(styles.lead)}>
            Peraturan utama untuk urusan sehari-hari, dipilih oleh Hukum Rapih.
          </p>
          <EverydayTopics topics={index().everyday} />
        </section>
      </Show>
      <section class={css(styles.section)}>
        <h2 class={css(styles.title)}>Semua topik, A sampai Z</h2>
        <p class={css(styles.lead)}>
          Topik utama adalah subjek yang diberikan{" "}
          <a class={linkClass} href="https://peraturan.bpk.go.id">
            peraturan.bpk.go.id
          </a>{" "}
          untuk setiap undang-undang, ditulis seperti aslinya.
        </p>
        <LetterLinks
          label="Topik menurut huruf"
          letters={groups().map(({ letter }) => ({
            letter,
            id: anchorOf(letter),
          }))}
        />
        <For each={groups()}>
          {({ letter, topics }) => (
            <section class={css(styles.group)} id={anchorOf(letter)}>
              <h3 class={css(styles.letterHead)}>{letter}</h3>
              <TopicList topics={topics} />
            </section>
          )}
        </For>
      </section>
    </main>
  );
};

export default Topics;
