import { createSignal, onSettled } from "solid-js";

/**
 * False on the server and until the component that calls it has hydrated, so its first render
 * matches the prerendered HTML; true after. Each caller waits for its own settle: the shell settles
 * before a route's code has loaded and hydrated, so a flag shared between them would be true too early.
 */
export const useHydrated = () => {
  const [ready, setReady] = createSignal(false);

  onSettled(() => {
    setReady(true);
  });

  return ready;
};
