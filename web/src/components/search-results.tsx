import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import type { ParentProps } from "solid-js";

import type { SearchArticle, SearchLaw } from "../lib/search-matches.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { LawRowItem } from "./law-row.tsx";
import { MatchedText } from "./marked-text.tsx";
import { StatusLabel } from "./status-label.tsx";

export const searchStyles = stylex.create({
  group: { transition: "opacity 0.15s ease", marginBlockStart: space.s6 },
  stale: { opacity: 0.6 },
  heading: {
    margin: `0 0 ${space.s2}`,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    color: color.textMuted,
    fontSize: size.xs,
    fontWeight: 600,
    letterSpacing: "0.06em",
    paddingBlockEnd: space.s2,
    textTransform: "uppercase",
  },
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: {
    paddingBlock: space.s3,
    paddingInline: { default: space.s3, [media.phone]: 0 },
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  name: {
    textDecoration: { default: "none", ":hover": "underline" },
    color: color.text,
    fontSize: size.base,
    fontWeight: 600,
  },
  more: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s3,
    backgroundColor: "transparent",
    color: color.text,
    cursor: "pointer",
    fontSize: size.sm,
    marginBlockStart: space.s3,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
});

/** A titled group of search results; `busy` while it still shows the results of the search before. */
export const SearchGroup = (
  props: ParentProps<{ title: string; busy?: boolean }>
) => (
  <section
    class={css(searchStyles.group, props.busy === true && searchStyles.stale)}
    aria-busy={props.busy === true ? "true" : undefined}
  >
    <h2 class={css(searchStyles.heading)}>{props.title}</h2>
    {props.children}
  </section>
);

export const SearchMore = (props: { onClick: () => void }) => (
  <button
    class={css(searchStyles.more)}
    type="button"
    onClick={() => {
      props.onClick();
    }}
  >
    Tampilkan lebih banyak
  </button>
);

const factsOf = (law: SearchLaw) => {
  const title = law.title ?? law.name;

  return [
    ...(title === law.cite ? [] : [title]),
    ...(law.changed > 0 ? [`diubah ${law.changed}×`] : []),
  ];
};

/** The pasal a query names, in the rows of the Peraturan list. */
export const ArticleResults = (props: {
  articles: SearchArticle[];
  query: string;
}) => (
  <SearchGroup title="Pasal">
    <ul class={css(searchStyles.list)}>
      <For each={props.articles}>
        {({ label, url, law }) => (
          <LawRowItem
            href={url}
            cite={<MatchedText text={law.cite} query={props.query} />}
            title={<MatchedText text={label} query={props.query} />}
            short={null}
            facts={factsOf(law)}
            status={
              <Show when={law.status} keyed>
                {(status) => (
                  <StatusLabel statusKey={status.key} label={status.label} />
                )}
              </Show>
            }
          />
        )}
      </For>
    </ul>
  </SearchGroup>
);
