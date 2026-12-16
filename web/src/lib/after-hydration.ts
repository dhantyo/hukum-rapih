import { createSignal, onSettled } from "solid-js";

// WARNING: prerendered pages have no query string, so `?q=` stays hidden until the page has hydrated, or hydration would not match the HTML.
let hydrated = false;

/** False on the server and until the page has hydrated, so the first render matches the prerendered HTML; true after. */
export const useHydrated = () => {
  const [ready, setReady] = createSignal(hydrated);

  onSettled(() => {
    hydrated = true;
    setReady(true);
  });

  return ready;
};
