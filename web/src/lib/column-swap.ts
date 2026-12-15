import { onCleanup } from "solid-js";

import { slide } from "../styles/column-shift.stylex.ts";

const SLIDING = "data-cmp-sliding";
const VAR_NAME = /^var\((?<name>--[^),\s]+)/u;
const GLIDE = "0.32s";
const NO_GLIDE = "0s";
const GLIDE_MS = 320;

const nameOf = (variable: string) =>
  VAR_NAME.exec(variable)?.groups?.name ?? "";

const names = Object.values(slide).map(nameOf);
const [text, glide] = names;

const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const columnLeft = (place: 0 | 1) =>
  [...document.querySelectorAll<HTMLElement>(`[data-cmp-column="${place}"]`)]
    .find((element) => element.offsetParent !== null)
    ?.getBoundingClientRect().left;

/**
 * Makes the two text columns of a comparison trade places. `swap` glides them to each other's
 * place (the left one right, the right one left, by the distance between their left edges), then
 * calls `onSwap` to load the new order. Call `reset` when the page has loaded the order. The
 * columns are the elements marked `data-cmp-column` 0 and 1, when they are side by side; with
 * reduced motion they swap at once.
 */
export const createColumnSwap = (onSwap: () => void) => {
  let busy = false;
  let timer = 0;

  const reset = () => {
    window.clearTimeout(timer);
    busy = false;
    document.documentElement.removeAttribute(SLIDING);

    for (const name of names) {
      document.documentElement.style.removeProperty(name);
    }
  };

  const swap = () => {
    if (busy) {
      return;
    }

    const left = columnLeft(0);
    const right = columnLeft(1);
    const { style } = document.documentElement;

    busy = true;
    document.documentElement.setAttribute(SLIDING, "");
    style.setProperty(
      text,
      `${left === undefined || right === undefined ? 0 : right - left}px`
    );
    style.setProperty(glide, prefersStill() ? NO_GLIDE : GLIDE);
    timer = window.setTimeout(onSwap, prefersStill() ? 0 : GLIDE_MS);
  };

  onCleanup(reset);

  return { swap, reset };
};
