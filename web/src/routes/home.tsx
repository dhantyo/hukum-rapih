import { Meta } from "@solidjs/meta";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Show } from "solid-js";
import ArrowRight from "~icons/ph/arrow-right";

import { EverydayTopics } from "../components/everyday-topics.tsx";
import { LawCards } from "../components/law-cards.tsx";
import { slashed } from "../lib/paths.ts";
import { overviewQuery, topicsQuery } from "../lib/queries.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  hero: {
    paddingBlockEnd: space.s6,
    maxWidth: "60rem",
  },
  title: {
    fontSize: `clamp(${size.xl}, 5vw, ${size.xxl})`,
    marginBlockEnd: space.s2,
  },
  lead: { margin: 0, color: color.textMuted, fontSize: size.lg },
  section: { paddingBlockEnd: `calc(${space.s6} + ${space.s5})` },
  head: {
    alignItems: "center",
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBlockEnd: space.s3,
  },
  heading: { margin: 0 },
  all: {
    marginBlock: `calc((${size.tap} - 1.5em) / -2)`,
    alignItems: "center",
    columnGap: space.s2,
    display: "inline-flex",
    fontSize: size.sm,
    minBlockSize: size.tap,
  },
});

const NEWEST_LAWS = 4;

const Section = (props: {
  title: string;
  all?: { href: string; label: string };
  children: JSX.Element;
}) => (
  <section class={css(styles.section)}>
    <div class={css(styles.head)}>
      <h2 class={css(styles.heading)}>{props.title}</h2>
      <Show when={props.all}>
        {(all) => (
          <a class={css(linkStyles.base, styles.all)} href={all().href}>
            {all().label}
            <ArrowRight width="16" height="16" aria-hidden="true" />
          </a>
        )}
      </Show>
    </div>
    {props.children}
  </section>
);

const Home = () => {
  const overview = createMemo(async () => await overviewQuery());
  const topics = createMemo(async () => await topicsQuery());

  return (
    <main>
      <Meta
        name="description"
        content="Teks hukum Indonesia yang bersih dan mudah dibaca, serta rancangan undang-undang yang sedang dibahas."
      />
      <section class={css(styles.hero)}>
        <h1 class={css(styles.title)}>Hukum Indonesia, mudah dibaca.</h1>
        <p class={css(styles.lead)}>
          Cari peraturan dari topik sehari-hari, atau temukan UU dan pasal yang
          Anda butuhkan.
        </p>
      </section>

      <Show when={topics().everyday.length > 0}>
        <Section
          title="Topik sehari-hari"
          all={{ href: slashed(Router.paths.topik), label: "Semua topik" }}
        >
          <EverydayTopics topics={topics().everyday} />
        </Section>
      </Show>
      <Section
        title="Peraturan terbaru"
        all={{
          href: slashed(Router.paths.peraturan),
          label: "Semua peraturan",
        }}
      >
        <LawCards laws={overview().latest.slice(0, NEWEST_LAWS)} />
      </Section>
    </main>
  );
};

export default Home;
