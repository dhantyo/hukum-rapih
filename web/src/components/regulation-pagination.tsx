import * as stylex from "@stylexjs/stylex";
import {
  Pagination,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationList,
  PaginationNext,
  PaginationPrevious,
} from "@ui-sdk/solid/pagination";
import { For, Show } from "solid-js";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    gap: space.s1,
    listStyle: "none",
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  step: {
    borderColor: {
      default: color.lineStrong,
      ":is([data-current])": color.accent,
      ":is([data-disabled])": color.line,
    },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s1,
    paddingInline: space.s2,
    textDecoration: "none",
    alignItems: "center",
    color: {
      default: color.accent,
      ":is([data-disabled])": color.textMuted,
    },
    cursor: { default: "pointer", ":is([data-disabled])": "default" },
    display: "inline-flex",
    fontSize: size.base,
    fontWeight: { default: 400, ":is([data-current])": 600 },
    justifyContent: "center",
    minBlockSize: space.s7,
    minInlineSize: space.s7,
  },
  ellipsis: {
    paddingInline: space.s2,
    color: color.textMuted,
  },
});

const Chevron = (props: { d: string }) => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path
      d={props.d}
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
);

/** Page links of the Peraturan list. They are real links, so they work before scripts load. */
export const RegulationPagination = (props: {
  page: number;
  pageCount: number;
  getHref: (page: number) => string;
}) => (
  <Show when={props.pageCount > 1}>
    <Pagination
      aria-label="Halaman daftar peraturan"
      page={props.page}
      pageCount={props.pageCount}
      getHref={props.getHref}
    >
      <PaginationList class={css(styles.list)}>
        {({ items }) => (
          <>
            <PaginationItem>
              <PaginationPrevious class={css(linkStyles.base, styles.step)}>
                <Chevron d="m10 4-4 4 4 4" />
                Sebelumnya
              </PaginationPrevious>
            </PaginationItem>
            <For each={items}>
              {(item) => (
                <PaginationItem>
                  <Show
                    when={
                      item === "ellipsis-start" || item === "ellipsis-end"
                        ? null
                        : item
                    }
                    fallback={
                      <PaginationEllipsis class={css(styles.ellipsis)} />
                    }
                  >
                    {(page) => (
                      <PaginationLink
                        class={css(linkStyles.base, styles.step)}
                        page={page()}
                      />
                    )}
                  </Show>
                </PaginationItem>
              )}
            </For>
            <PaginationItem>
              <PaginationNext class={css(linkStyles.base, styles.step)}>
                Berikutnya
                <Chevron d="m6 4 4 4-4 4" />
              </PaginationNext>
            </PaginationItem>
          </>
        )}
      </PaginationList>
    </Pagination>
  </Show>
);
