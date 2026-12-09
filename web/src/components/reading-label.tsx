import { Show } from "solid-js";

import { css } from "../styles/css.ts";
import { reading } from "../styles/reading.ts";

/** A label as printed and in modern spelling; the reader's format shows one of them. */
export const ReadingLabel = (props: { original: string; modern: string }) => (
  <Show when={props.original !== props.modern} fallback={props.original}>
    <span class={css(reading.originalLabel)}>{props.original}</span>
    <span class={css(reading.modernLabel)}>{props.modern}</span>
  </Show>
);
