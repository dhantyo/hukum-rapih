import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { LawRows } from "../components/law-rows.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { slashed } from "../lib/paths.ts";
import { collectionsQuery, overviewQuery } from "../lib/queries.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const LATEST_LAWS = 10;

const styles = stylex.create({
  lead: { color: color.textMuted, fontSize: size.sm },
  popular: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    columnGap: space.s5,
    display: "flex",
    flexWrap: "wrap",
    fontWeight: 600,
    rowGap: space.s2,
  },
  decades: { margin: 0, padding: 0, listStyle: "none" },
  decade: {
    paddingBlock: space.s2,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    columnGap: space.s4,
    display: "grid",
    gridTemplateColumns: "5rem 1fr",
  },
  decadeName: { color: color.textMuted, fontSize: size.sm },
  years: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    rowGap: space.s1,
  },
  more: { fontSize: size.sm, marginBlockStart: space.s3 },
});

const LawOverview = () => {
  const overview = createMemo(async () => await overviewQuery());
  const collections = createMemo(async () => await collectionsQuery());
  const named = () => collections().filter((collection) => collection.named);
  const latestYear = () => overview().decades.at(0)?.years.at(0)?.year;

  return (
    <main>
      <PageTitle>Peraturan</PageTitle>
      <Meta
        name="description"
        content="Semua undang-undang Republik Indonesia sebagai teks yang bersih dan mudah dibaca."
      />
      <h1>Peraturan</h1>
      <p class={css(styles.lead)}>
        {overview().total.toLocaleString("id-ID")} undang-undang
      </p>
      <h2>Dikenal sebagai</h2>
      <ul class={css(styles.popular)}>
        <For each={named()}>
          {(collection) => (
            <li>
              <a class={linkClass} href={collection.u}>
                {collection.name}
              </a>
            </li>
          )}
        </For>
      </ul>
      <h2>Terbaru</h2>
      <LawRows laws={overview().recent.slice(0, LATEST_LAWS)} />
      <Show when={latestYear()} keyed>
        {(year) => (
          <p class={css(styles.more)}>
            <a class={linkClass} href={slashed(Router.paths.uu.tahun(year))}>
              Semua tahun {year} →
            </a>
          </p>
        )}
      </Show>
      <h2>Menurut tahun</h2>
      <ul class={css(styles.decades)}>
        <For each={overview().decades}>
          {(decade) => (
            <li class={css(styles.decade)}>
              <span class={css(styles.decadeName)}>{decade.decade}-an</span>
              <ul class={css(styles.years)}>
                <For each={decade.years}>
                  {({ year }) => (
                    <li>
                      <a
                        class={linkClass}
                        href={slashed(Router.paths.uu.tahun(year))}
                      >
                        {year}
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </li>
          )}
        </For>
      </ul>
    </main>
  );
};

export default LawOverview;
