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

const styles = stylex.create({
  lead: { color: color.textMuted, fontSize: size.sm },
  years: {
    gap: space.s5,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(9rem, 1fr))",
  },
  decadeTitle: {
    marginBlock: `0 ${space.s2}`,
    color: color.textMuted,
    fontSize: size.sm,
  },
  yearList: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    fontSize: size.sm,
  },
  yearItem: {
    display: "flex",
    justifyContent: "space-between",
    maxWidth: "7rem",
  },
  count: { color: color.textMuted },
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
});

const LawOverview = () => {
  const overview = createMemo(async () => await overviewQuery());

  const collections = createMemo(async () => await collectionsQuery());
  const named = () => collections().filter((collection) => collection.named);

  return (
    <main>
      <PageTitle>Peraturan</PageTitle>
      <Meta
        name="description"
        content="Semua undang-undang Republik Indonesia sebagai teks yang bersih dan mudah dibaca."
      />
      <h1>Peraturan</h1>
      <p class={css(styles.lead)}>
        {overview().total.toLocaleString("id-ID")} undang-undang · sumber{" "}
        <For each={overview().sources}>
          {(source, index) => (
            <>
              <Show when={index() > 0}>{" dan "}</Show>
              <a class={linkClass} href={`https://${source.host}`}>
                {source.name}
              </a>
            </>
          )}
        </For>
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
      <h2>Menurut tahun</h2>
      <div class={css(styles.years)}>
        <For each={overview().decades}>
          {(decade) => (
            <div>
              <h3 class={css(styles.decadeTitle)}>{decade.decade}-an</h3>
              <ul class={css(styles.yearList)}>
                <For each={decade.years}>
                  {({ year, count }) => (
                    <li class={css(styles.yearItem)}>
                      <a
                        class={linkClass}
                        href={slashed(Router.paths.uu.tahun(year))}
                      >
                        {year}
                      </a>{" "}
                      <span class={css(styles.count)}>{count}</span>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          )}
        </For>
      </div>
      <h2>Terbaru</h2>
      <LawRows laws={overview().recent} />
    </main>
  );
};

export default LawOverview;
