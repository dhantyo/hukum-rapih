import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import Prohibit from "~icons/ph/prohibit";

import type { StatusView } from "../lib/document-view.ts";
import { isPresent } from "../lib/text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { Names } from "./status-row.tsx";

const styles = stylex.create({
  banner: {
    gap: `${space.s3} ${space.s5}`,
    paddingBlock: space.s3,
    paddingInline: space.s4,
    alignItems: "center",
    backgroundColor: color.goneBackground,
    borderInlineStartColor: color.goneLine,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 4,
    color: color.goneText,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.base,
    justifyContent: "space-between",
    marginBlockStart: { default: space.s5, [media.phone]: space.s4 },
  },
  message: { margin: 0, gap: space.s3, display: "flex" },
  icon: {
    blockSize: "1.5rem",
    flexShrink: 0,
    inlineSize: "1.5rem",
  },
  state: { fontWeight: 700 },
  name: { color: "inherit" },
  links: { gap: space.s2, display: "flex", flexWrap: "wrap" },
});

type LawStatus = Extract<StatusView, { kind: "status" }>;

/**
 * Under the title of a law that is no longer in force: its state, what ended it, and a button to
 * each law that repealed it. The one filled, coloured notice of the site (decision 0088).
 */
export const GoneBanner = (props: { status: LawStatus }) => {
  const revokers = () => props.status.revokedBy ?? [];

  return (
    <div role="note" class={css(styles.banner)}>
      <p class={css(styles.message)}>
        <Prohibit class={css(styles.icon)} aria-hidden="true" />
        <span>
          <strong class={css(styles.state)}>{props.status.label}</strong>
          <Show when={revokers().length > 0}>
            {" · dicabut oleh "}
            {revokers()
              .map(({ label }) => label)
              .join(", ")}
          </Show>
          <For each={props.status.notes} keyed={false}>
            {(note) => (
              <>
                {` · ${note().text} `}
                <Names items={note().names ?? []} class={css(styles.name)} />
              </>
            )}
          </For>
        </span>
      </p>
      <div class={css(styles.links)}>
        <For each={revokers().filter(({ href }) => isPresent(href))}>
          {(law) => (
            <a class={css(button.base)} href={law.href}>
              Buka {law.label}
            </a>
          )}
        </For>
      </div>
    </div>
  );
};
