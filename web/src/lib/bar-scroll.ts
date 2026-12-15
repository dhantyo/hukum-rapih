/**
 * Where the site header is while the page scrolls. At the top of the page it sits in its place
 * (`free`) and scrolls away with the page. Further down, scrolling down slides it away (`hidden`)
 * and scrolling up past a threshold slides it back in (`pinned`) at once, so small bounces never
 * flicker it.
 */
export type HeaderMode = "free" | "pinned" | "hidden";

export interface HeaderScrollState {
  mode: HeaderMode;
  last: number;
  anchor: number;
}

const REVEAL_DISTANCE = 48;
const HIDE_DISTANCE = 16;

/** The state after a scroll to `top` (px), for a header `height` px tall. */
export const step = (state: HeaderScrollState, top: number, height: number) => {
  const next = (mode: HeaderMode, anchor: number) =>
    ({
      mode,
      last: top,
      anchor,
    }) satisfies HeaderScrollState;

  if (top <= 0) {
    return next("free", top);
  }

  if (state.mode === "free") {
    if (top < height) {
      return next("free", top);
    }

    return next(top < state.last ? "pinned" : "hidden", top);
  }

  if (state.mode === "hidden") {
    if (top > state.anchor) {
      return next("hidden", top);
    }

    return state.anchor - top >= REVEAL_DISTANCE
      ? next("pinned", top)
      : next("hidden", state.anchor);
  }

  if (top < state.anchor) {
    return next("pinned", top);
  }

  return top - state.anchor >= HIDE_DISTANCE
    ? next("hidden", top)
    : next("pinned", state.anchor);
};
