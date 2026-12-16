/** Timings of Nuxt's loading indicator (`useLoadingIndicator`), so the bar moves the way readers
 * know it. The fill itself is the keyframes in `components/loading-bar.tsx`. */
export const LOADING_THROTTLE_MS = 200;
export const LOADING_HIDE_DELAY_MS = 500;
export const LOADING_RESET_DELAY_MS = 400;

/** Where the bar is: nothing, filling, jumped to the end, or fading out. */
export type LoadingPhase = "idle" | "filling" | "finishing" | "fading";

/** Whether a wait that began at `startedAt` has been on screen yet: a shorter one never shows. */
export const wasShown = (startedAt: number, now: number) =>
  now - startedAt >= LOADING_THROTTLE_MS;

/** The horizontal scale in a CSS `transform` as the browser reports it: a `matrix(a, …)` gives `a`,
 * `none` gives 1. */
export const scaleOf = (transform: string) => {
  const found = /^matrix\((?<x>[^,]+),/u.exec(transform);

  return found?.groups === undefined ? 1 : Number(found.groups.x);
};
