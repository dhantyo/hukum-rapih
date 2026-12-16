import { createEffect, createSignal, onCleanup } from "solid-js";

/** Timings and curve of Nuxt's loading indicator (`useLoadingIndicator`), so the bar moves the
 * way readers know it. */
export const LOADING_THROTTLE_MS = 200;
export const LOADING_DURATION_MS = 2000;
export const LOADING_HIDE_DELAY_MS = 500;
export const LOADING_RESET_DELAY_MS = 400;

/** How often the fill is recomputed; the bar's own transition smooths the steps. */
export const LOADING_FRAME_MS = 16;

/** Percent done after `elapsed` ms: fast at first, then ever slower, never reaching 100. */
export const estimatedProgress = (duration: number, elapsed: number) =>
  (2 / Math.PI) * 100 * Math.atan(((elapsed / duration) * 100) / 50);

/**
 * The progress (0 to 100) and visibility of a loading bar for `active`. A wait shorter than
 * `LOADING_THROTTLE_MS` shows nothing. A longer one fills along `estimatedProgress` and, once it
 * ends, jumps to 100, stays for `LOADING_HIDE_DELAY_MS`, fades, and resets after
 * `LOADING_RESET_DELAY_MS`.
 */
export const useLoadingProgress = (active: () => boolean) => {
  const [progress, setProgress] = createSignal(0);
  const [visible, setVisible] = createSignal(false);

  let throttle: ReturnType<typeof setTimeout> | undefined;
  let hide: ReturnType<typeof setTimeout> | undefined;
  let reset: ReturnType<typeof setTimeout> | undefined;
  let frame: ReturnType<typeof setTimeout> | undefined;
  let shown = false;

  const stopFrames = () => {
    clearTimeout(throttle);
    clearTimeout(frame);
  };

  const stopTimers = () => {
    stopFrames();
    clearTimeout(hide);
    clearTimeout(reset);
  };

  const fill = () => {
    const startedAt = Date.now();

    const step = () => {
      setProgress(
        Math.min(
          100,
          Math.max(
            0,
            estimatedProgress(LOADING_DURATION_MS, Date.now() - startedAt)
          )
        )
      );
      frame = setTimeout(step, LOADING_FRAME_MS);
    };

    step();
  };

  const begin = () => {
    stopTimers();
    setProgress(0);
    throttle = setTimeout(() => {
      shown = true;
      setVisible(true);
      fill();
    }, LOADING_THROTTLE_MS);
  };

  const finish = () => {
    stopFrames();

    if (!shown) {
      return;
    }

    shown = false;
    setProgress(100);
    hide = setTimeout(() => {
      setVisible(false);
      reset = setTimeout(() => {
        setProgress(0);
      }, LOADING_RESET_DELAY_MS);
    }, LOADING_HIDE_DELAY_MS);
  };

  createEffect(active, (on) => {
    if (on) {
      begin();
    } else {
      finish();
    }
  });

  onCleanup(stopTimers);

  return { progress, visible };
};
