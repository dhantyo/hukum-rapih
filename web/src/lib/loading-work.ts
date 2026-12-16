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
 * wait and carries on through the next, instead of each wait starting a bar of its own. The count
 * is a plain number so a wait that starts while the page renders (also on the server) is counted
 * at once; a signal only tells the bar, from a microtask, that the number changed. */
export const createLoadingWork = () => {
  let held = 0;
  const [changed, setChanged] = createSignal(0);

  return {
    waiting: () => {
      changed();

      return held > 0;
    },
    change: (by: number) => {
      held += by;
      queueMicrotask(() => {
        setChanged((count) => count + 1);
      });
    },
  };
};

/** Tells the page's loading bar that this part is waiting while `active` is true. A part that
 * waits from the first byte (`fromRender`: the shell of a comparison, which freezes the page while
 * it starts) is counted while it renders, so the server's HTML already has the bar; the others
 * count once the browser runs them, because a part the server renders and drops would never be
 * released. */
export const useLoadingWork = (active: () => boolean, fromRender = false) => {
  const change = useContext(LoadingWorkContext);
  let held = fromRender && active();

  if (held) {
    change?.(1);
  }

  createEffect(active, (on) => {
    if (on !== held) {
      held = on;
      change?.(on ? 1 : -1);
    }
  });

  onCleanup(() => {
    if (held) {
      held = false;
      change?.(-1);
    }
  });
};
