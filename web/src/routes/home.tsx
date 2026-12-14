import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo } from "solid-js";

import { DraftRows, LawRows } from "../components/law-rows.tsx";
import { slashed } from "../lib/paths.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
import { BILLS_URL, PERATURAN_PATH } from "../lib/regulations.ts";
import { prefetchSearch } from "../lib/search-data.ts";
import { useSearchSubmit } from "../lib/search-form.ts";
import { Router } from "../router.tsx";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const LATEST_LAWS = 6;

const styles = stylex.create({
  hero: {
    paddingBlockEnd: space.s6,
    paddingBlockStart: { [media.tablet]: space.s6, default: space.s8 },
    maxWidth: "46rem",
  },
  title: {
    fontSize: `clamp(${size.xl}, 5vw, ${size.xxl})`,
    marginBlockEnd: space.s4,
  },
  search: {
    gap: space.s2,
    marginBlock: `${space.s5} ${space.s3}`,
    display: "flex",
  },
  field: {
    font: "inherit",
    borderColor: color.text,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 2,
    paddingBlock: space.s3,
    paddingInline: space.s4,
    backgroundColor: color.background,
    color: color.text,
    flexGrow: 1,
    fontSize: size.lg,
    minWidth: 0,
  },
  columns: {
    gap: { [media.tablet]: 0, default: space.s7 },
    display: "grid",
    gridTemplateColumns: { [media.tablet]: "1fr", default: "1fr 1fr" },
  },
  small: { fontSize: size.sm },
});

const Home = () => {
  const submitSearch = useSearchSubmit();
  const overview = createMemo(async () => await overviewQuery());
  const drafts = createMemo(async () => await draftBillsQuery());

  return (
    <main>
      <Meta
        name="description"
        content="Teks hukum Indonesia yang bersih dan mudah dibaca, serta rancangan undang-undang yang sedang dibahas."
      />
      <section class={css(styles.hero)}>
        <h1 class={css(styles.title)}>Hukum Indonesia, mudah dibaca.</h1>
        <search>
          <form
            class={css(styles.search)}
            action={PERATURAN_PATH}
            method="get"
            onSubmit={submitSearch}
          >
            <label class={css(accessibility.visuallyHidden)} for="hero-q">
              Cari
            </label>
            <input
              class={css(styles.field)}
              id="hero-q"
              name="q"
              type="search"
              placeholder="UU ITE, pasal 27, perkawinan…"
              onFocus={prefetchSearch}
            />
            <button class={css(button.base)} type="submit">
              Cari
            </button>
          </form>
        </search>
      </section>

      <div class={css(styles.columns)}>
        <section>
          <h2>Sedang dibahas</h2>
          <DraftRows drafts={drafts()} />
          <p class={css(styles.small)}>
            <a class={linkClass} href={BILLS_URL}>
              Semua yang sedang dibahas
            </a>
          </p>
        </section>
        <section>
          <h2>Terbaru</h2>
          <LawRows laws={overview().recent.slice(0, LATEST_LAWS)} />
          <p class={css(styles.small)}>
            <a class={linkClass} href={slashed(Router.paths.peraturan)}>
              Semua peraturan
            </a>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Home;
