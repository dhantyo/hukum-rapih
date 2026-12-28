import { HydrationScript } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { preloads } from "fontless/runtime";
import { For, NoHydration } from "solid-js";
import type { ParentProps } from "solid-js";

import { HASH_RESTORE_SCRIPT } from "./lib/hash-landing.ts";
import { css } from "./styles/css.ts";
import { color, font, media, size } from "./styles/tokens.stylex.ts";

const styles = stylex.create({
  html: {
    colorScheme: {
      default: "light dark",
      ":is([data-color-scheme=dark])": "dark",
      ":is([data-color-scheme=light])": "light",
    },
    fontSize: {
      default: null,
      [media.wide]: "112.5%",
      [media.ultrawide]: "125%",
    },
  },
  body: {
    margin: 0,
    backgroundColor: color.background,
    color: color.text,
    fontFamily: font.ui,
    fontSize: size.base,
    lineHeight: 1.6,
  },
});

// WARNING: keep all of `<head>` in `NoHydration`. Hydrating it counts on its nodes being the server's, one after the other: a browser extension that adds one there stops the whole app from starting (2026-12-28, Kiwi).
const Document = (props: ParentProps) => (
  <html lang="id" class={css(styles.html, stylex.defaultMarker())}>
    <head>
      <NoHydration>
        <meta charset="utf-8" />
        <meta property="csp-nonce" />
        <For each={preloads}>{(link) => <link {...link} />}</For>
        {/* oxlint-disable-next-line solid/no-innerhtml -- a constant of ours, no input */}
        <script innerHTML={HASH_RESTORE_SCRIPT} />
        <HydrationScript />
      </NoHydration>
    </head>
    <body class={css(styles.body)}>{props.children}</body>
  </html>
);

export default Document;
