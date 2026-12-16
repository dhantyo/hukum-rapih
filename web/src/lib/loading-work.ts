import {
  createContext,
  createEffect,
  createSignal,
  onCleanup,
  useContext,
} from "solid-js";

export const LoadingWorkContext = createContext<
  ((by: number) => void) | undefined
>(undefined);

/** The count of waits in progress, and the function that changes it (give it to
 * `LoadingWorkContext`). One bar for the whole page reads `waiting`, so it starts with the first
 * wait and carries on through the next, instead of each wait starting a bar of its own. */
export const createLoadingWork = () => {
  const [count, setCount] = createSignal(0);

  return {
    waiting: () => count() > 0,
    change: (by: number) => {
      setCount((now) => now + by);
    },
  };
};

/** Tells the page's loading bar that this part is waiting while `active` is true. */
export const useLoadingWork = (active: () => boolean) => {
  const change = useContext(LoadingWorkContext);
  let held = false;

  createEffect(active, (on) => {
    if (on !== held) {
      held = on;
      change?.(on ? 1 : -1);
    }
  });

  onCleanup(() => {
    if (held) {
      held = false;
      queueMicrotask(() => {
        change?.(-1);
      });
    }
  });
};
