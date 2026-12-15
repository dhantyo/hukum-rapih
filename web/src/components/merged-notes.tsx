import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { OutlinedCollectionVersion } from "../lib/collections.ts";
import { pasalKey } from "../lib/display.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  incomplete: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.warn,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
    paddingInlineStart: space.s4,
  },
  head: { margin: 0, fontWeight: 600 },
  line: { margin: 0, marginBlockStart: space.s1 },
  list: { margin: 0, paddingInlineStart: space.s5 },
  item: { marginBlockStart: space.s1 },
  note: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
  },
});

type Citation = OutlinedCollectionVersion["amendments"][number];

const CitationLink = (props: { citation: Citation }) => (
  <Show when={props.citation.href} fallback={props.citation.label} keyed>
    {(href) => (
      <a class={linkClass} href={href}>
        {props.citation.label}
      </a>
    )}
  </Show>
);

const Completeness = (props: { version: OutlinedCollectionVersion }) => (
  <ul class={css(styles.list)}>
    {props.version.missing > 0 && (
      <li class={css(styles.item)}>
        {props.version.missing} perubahan sebelumnya belum tersedia di sini;
        pasal yang diubahnya mungkin belum sesuai.
      </li>
    )}
    {props.version.unreadable.length > 0 && (
      <li class={css(styles.item)}>
        Teks baru {props.version.unreadable.length} pasal belum terbaca, jadi
        yang ditampilkan teks sebelumnya:{" "}
        <For each={props.version.unreadable}>
          {(article, index) => (
            <>
              {index() > 0 && ", "}
              <a
                class={linkClass}
                href={`#pasal-${pasalKey(article)}`}
                target="_self"
              >
                Pasal {article}
              </a>
            </>
          )}
        </For>
        .
      </li>
    )}
    <For each={props.version.unapplied}>
      {(entry) => (
        <li class={css(styles.item)}>
          Ketentuan{" "}
          {entry.instruction === null ? "" : `angka ${entry.instruction} `}
          <CitationLink citation={entry.by} /> belum diterapkan: “{entry.header}
          ”
        </li>
      )}
    </For>
  </ul>
);

/**
 * The one warning of a comparison that spans amendments the collection lacks, in the words and
 * the look of the "Belum lengkap" note of a merged text.
 */
export const MissingAmendments = (props: { count: number }) => (
  <aside class={css(styles.incomplete)} aria-label="Belum lengkap">
    <p class={css(styles.head)}>Belum lengkap</p>
    <p class={css(styles.line)}>
      {props.count} perubahan di antara versi-versi ini belum tersedia di sini;
      pasal yang diubahnya mungkin belum sesuai.
    </p>
  </aside>
);

/** Under a merged text's head: "Belum lengkap" and what is missing when the merge is incomplete, and where its Penjelasan comes from. */
export const MergedNotes = (props: { version: OutlinedCollectionVersion }) => (
  <>
    <Show when={props.version.incomplete}>
      <aside class={css(styles.incomplete)} aria-label="Belum lengkap">
        <p class={css(styles.head)}>Belum lengkap</p>
        <Completeness version={props.version} />
      </aside>
    </Show>
    <Show when={props.version.text.explanation}>
      <p class={css(styles.note)}>
        Penjelasan menurut teks asli {props.version.base.label}.
      </p>
    </Show>
  </>
);
