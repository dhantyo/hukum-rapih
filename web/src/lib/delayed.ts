import { createEffect, createSignal } from "solid-js";

/** A navigation that finishes sooner than this shows no loading mark at all. */
export const LOADING_DELAY_MS = 150;

/** True once `active` has stayed true for `LOADING_DELAY_MS`; false again as soon as it is not. */
export const useAfterDelay = (active: () => boolean) => {
  const [shown, setShown] = createSignal(false);

  createEffect(active, (on) => {
    setShown(false);

    const timer = on
      ? setTimeout(() => {
          setShown(true);
        }, LOADING_DELAY_MS)
      : undefined;

    return () => {
      clearTimeout(timer);
    };
  });

  return shown;
};
