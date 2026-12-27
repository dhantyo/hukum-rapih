import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { stageLabel } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftListing, LawRow } from "../server/records/listings.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const IN_FORCE = "berlaku";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderBlockStartColor: color.lineStrong,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
  },
  row: {
    paddingBlock: space.s3,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  title: {
    textDecoration: { default: "none", ":hover": "underline" },
    fontWeight: 600,
  },
  meta: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s1,
  },
  short: { color: color.text, fontWeight: 600 },
  effect: { color: color.text, fontWeight: 600 },
  flag: { color: color.accent },
});

/** Laws as rows: the title, then its citation, date, only a status that is not "in force", and what it changes and, when the row says, repeals. */
export const LawRows = (props: {
  laws: (LawRow & { revokes?: readonly string[] })[];
}) => (
  <ul class={css(styles.list)}>
    <For each={props.laws}>
      {(law) => (
        <li class={css(styles.row)}>
          <a class={css(linkStyles.base, styles.title)} href={law.u}>
            {law.title}
          </a>
          <div class={css(styles.meta)}>
            <Show when={isPresent(law.short)}>
              <span class={css(styles.short)}>{law.short}</span>
              {" · "}
            </Show>
            {law.cite}
            <Show when={isPresent(law.date)}>
              {" · ditetapkan "}
              {law.date}
            </Show>
            <Show when={law.status?.key !== IN_FORCE && law.status} keyed>
              {(status) => (
                <>
                  {" · "}
                  <span class={css(styles.flag)}>{status.label}</span>
                </>
              )}
            </Show>
            <Show when={law.amends.length > 0}>
              {" · "}
              <strong class={css(styles.effect)}>
                mengubah {law.amends.join(", ")}
              </strong>
            </Show>
            <Show when={law.revokes?.join(", ")}>
              {(revoked) => (
                <>
                  {" · "}
                  <strong class={css(styles.effect)}>
                    mencabut {revoked()}
                  </strong>
                </>
              )}
            </Show>
            <Show when={!law.hasText}>{" · belum ada teks"}</Show>
          </div>
        </li>
      )}
    </For>
  </ul>
);

/** Bills as rows in the same shape as laws: the name, then the last stage and its date. */
export const DraftRows = (props: { drafts: DraftListing[] }) => (
  <ul class={css(styles.list)}>
    <For each={props.drafts}>
      {(draft) => (
        <li class={css(styles.row)}>
          <a
            class={css(linkStyles.base, styles.title)}
            href={slashed(Router.paths.ruu(draft.slug))}
          >
            {draft.name}
          </a>
          <div class={css(styles.meta)}>
            <Show when={draft.last} keyed>
              {(last) => (
                <>
                  {last.note ?? stageLabel(last.stage)}
                  {" · "}
                  {last.date}
                </>
              )}
            </Show>
          </div>
        </li>
      )}
    </For>
  </ul>
);
