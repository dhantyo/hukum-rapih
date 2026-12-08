import { Show } from "solid-js";

import type { SearchMatches } from "../lib/search-matches.ts";
import { css } from "../styles/css.ts";
import {
  ArticleResults,
  CollectionResults,
  LawList,
  SearchGroup,
  searchStyles,
} from "./search-results.tsx";

/**
 * The groups of a search for a reader without JavaScript: every law the search returned, with no
 * "show more" button, and no event handler anywhere, because the server writes this as plain HTML.
 */
export const PlainSearchResults = (props: {
  query: string;
  matches: SearchMatches;
}) => (
  <div class={css(searchStyles.results)}>
    <Show when={props.matches.articles.length > 0}>
      <ArticleResults articles={props.matches.articles} />
    </Show>
    <Show when={props.matches.collections.length > 0}>
      <CollectionResults collections={props.matches.collections} />
    </Show>
    <Show when={props.matches.laws.length > 0}>
      <SearchGroup title="Nomor dan judul">
        <LawList laws={props.matches.laws} />
      </SearchGroup>
    </Show>
    <Show
      when={
        props.matches.articles.length === 0 &&
        props.matches.collections.length === 0 &&
        props.matches.laws.length === 0
      }
    >
      <p>
        Tidak ada hasil untuk &quot;{props.query}&quot;. Periksa ejaannya, coba
        kata lain, atau cari dengan nomor (mis. 4/2009).
      </p>
    </Show>
    <p class={css(searchStyles.hint)}>
      Pencarian isi peraturan membutuhkan JavaScript.
    </p>
  </div>
);
