import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { StatusView } from "../lib/document-view.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { Names } from "./status-row.tsx";

const styles = stylex.create({
  banner: {
    paddingBlock: space.s3,
    paddingInline: space.s4,
    backgroundColor: color.goneBackground,
    borderInlineStartColor: color.goneLine,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 4,
    color: color.goneText,
    fontSize: size.base,
    marginBlockEnd: space.s3,
    marginBlockStart: { default: space.s5, [media.phone]: space.s4 },
  },
  state: { fontWeight: 700 },
});

type LawStatus = Extract<StatusView, { kind: "status" }>;

/**
 * Under the title of a law that is no longer in force: its state and what ended it, each law that
 * repealed it a link. The one filled, coloured notice of the site (decision 0094).
 */
export const GoneBanner = (props: { status: LawStatus }) => {
  const revokers = () => props.status.revokedBy ?? [];

  return (
    <p role="note" class={css(styles.banner)}>
      <strong class={css(styles.state)}>{props.status.label}</strong>
      <Show when={revokers().length > 0}>
        {" · dicabut oleh "}
        <Names items={revokers()} />
      </Show>
      <For each={props.status.notes} keyed={false}>
        {(note) => (
          <>
            {` · ${note().text} `}
            <Names items={note().names ?? []} />
          </>
        )}
      </For>
    </p>
  );
};
