import { onCleanup } from "solid-js";

import { slide } from "../styles/column-shift.stylex.ts";

const SLIDING = "data-cmp-sliding";
const VAR_NAME = /^var\((?<name>--[^),\s]+)/u;
const GLIDE = "0.32s";
const NO_GLIDE = "0s";
const GLIDE_MS = 320;
const FULL = 1;
const CROSSING_LOSS = 0.8;
const HALF = 0.5;

const nameOf = (variable: string) =>
  VAR_NAME.exec(variable)?.groups?.name ?? "";

const names = Object.values(slide).map(nameOf);
const [text, pill, dim0, dim1, glide] = names;

const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const centreOf = (element: HTMLElement) => {
  const box = element.getBoundingClientRect();

  return box.left + box.width / 2;
};

const columnLeft = (place: 0 | 1) =>
  [...document.querySelectorAll<HTMLElement>(`[data-cmp-column="${place}"]`)]
    .find((element) => element.offsetParent !== null)
    ?.getBoundingClientRect().left;

/**
 * Makes the two text columns of a comparison trade places in step with their two version pills.
 * Dragging a pill moves it, the other pill and both text columns together, locked to the
 * sideways axis and held between the two places; the other column fades as they cross. Letting
 * go past the halfway point (or pressing the swap link, through `swap`) glides the pair to its
 * swapped places, then calls `onSwap` to load the new order; letting go before it glides back.
 * Call `reset` when the page has loaded the order.
 *
 * `chooser` is the element that holds the two pills (`data-pill`); the text columns are the
 * elements marked `data-cmp-column` 0 and 1, when they are side by side.
 */
export const createColumnSwap = (
  chooser: () => HTMLElement | undefined,
  onSwap: () => void
) => {
  let held: 0 | 1 | undefined;
  let startX = 0;
  let progress = 0;
  let travel = 1;
  let reach = 0;
  let busy = false;
  let timer = 0;

  const pills = () => [
    ...(chooser()?.querySelectorAll<HTMLElement>("[data-pill]") ?? []),
  ];

  const measure = () => {
    const [first, second] = pills();
    const left = columnLeft(0);
    const right = columnLeft(1);

    travel = centreOf(second) - centreOf(first) || 1;
    reach = left === undefined || right === undefined ? 0 : right - left;
  };

  const pose = (at: number, gliding: boolean) => {
    const { style } = document.documentElement;
    const faint = FULL - CROSSING_LOSS * Math.sin(Math.PI * at);

    document.documentElement.setAttribute(SLIDING, "");
    style.setProperty(text, `${at * reach}px`);
    style.setProperty(pill, `${at * travel}px`);
    style.setProperty(dim0, String(held === 1 ? faint : FULL));
    style.setProperty(dim1, String(held === 0 ? faint : FULL));
    style.setProperty(glide, gliding && !prefersStill() ? GLIDE : NO_GLIDE);
  };

  const letGo = () => {
    for (const element of pills()) {
      delete element.dataset.grabbed;
    }
  };

  const reset = () => {
    window.clearTimeout(timer);
    busy = false;
    held = undefined;
    progress = 0;
    document.documentElement.removeAttribute(SLIDING);

    for (const name of names) {
      document.documentElement.style.removeProperty(name);
    }

    letGo();
  };

  const settle = (to: 0 | 1) => {
    busy = true;
    pose(to, true);
    letGo();

    timer = window.setTimeout(
      to === 1 ? onSwap : reset,
      prefersStill() ? 0 : GLIDE_MS
    );
  };

  const swap = () => {
    if (!busy) {
      held = undefined;
      measure();
      settle(1);
    }
  };

  const grab = (event: PointerEvent, place: 0 | 1) => {
    const { currentTarget: handle } = event;

    if (busy || event.button !== 0 || !(handle instanceof HTMLElement)) {
      return;
    }

    held = place;
    startX = event.clientX;
    progress = 0;
    measure();
    handle.setPointerCapture(event.pointerId);

    const grabbed = handle.closest<HTMLElement>("[data-pill]");

    if (grabbed !== null) {
      grabbed.dataset.grabbed = "";
    }
  };

  const move = (event: PointerEvent) => {
    if (held === undefined || busy) {
      return;
    }

    const along = (event.clientX - startX) * (held === 0 ? 1 : -1);

    progress = Math.min(Math.max(along / travel, 0), 1);
    pose(progress, false);
  };

  const drop = () => {
    if (held !== undefined && !busy) {
      settle(progress > HALF ? 1 : 0);
    }
  };

  onCleanup(reset);

  return { swap, grab, move, drop, reset };
};
