import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";
import type { ParentProps } from "solid-js";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  badge: {
    borderColor: "currentColor",
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingInline: space.s2,
    alignItems: "center",
    columnGap: space.s1,
    display: "inline-flex",
    fontSize: size.xs,
    fontWeight: 600,
    lineHeight: 1.6,
    verticalAlign: "0.1em",
    whiteSpace: "nowrap",
  },
  ok: { color: color.ok },
  warn: { color: color.warn },
  gone: { color: color.gone },
  revoked: { color: color.goneText },
  onInk: {
    borderColor: color.background,
    backgroundColor: color.background,
    color: color.text,
  },
});

const tones = new Map([
  ["berlaku", styles.ok],
  ["diubah", styles.warn],
  ["dicabut", styles.revoked],
  ["tidak_berlaku", styles.revoked],
  ["official", styles.ok],
  ["archive", styles.warn],
  ["media", styles.warn],
  ["leak", styles.gone],
  ["new", styles.onInk],
]);

/**
 * A status or provenance pill: coloured text and border, no fill, but for "new", which is filled to stand out on the strip of the home page. A tone not listed gets the quiet
 * tone; with an `href` the pill is a link.
 */
export const Badge = (props: ParentProps<{ tone: string; href?: string }>) => {
  const classes = () => [styles.badge, tones.get(props.tone) ?? styles.gone];

  return (
    <Show
      when={props.href}
      fallback={<span class={css(classes())}>{props.children}</span>}
    >
      {(href) => (
        <a class={css(linkStyles.base, classes())} href={href()}>
          {props.children}
        </a>
      )}
    </Show>
  );
};
