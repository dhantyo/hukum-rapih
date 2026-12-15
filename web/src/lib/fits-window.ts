import { createEffect, createSignal } from "solid-js";

const HEADER_AND_GAP_REM = 5;

/**
 * Whether `element` is no taller than the window under the header, so that it can stick there
 * without its bottom being cut off. A sticky element taller than the window cannot be scrolled
 * to its end; it then has to scroll with the page. True until measured. Nothing runs on the server.
 */
export const createFitsWindow = (element: () => HTMLElement | undefined) => {
  const [fits, setFits] = createSignal(true);

  createEffect(element, (rail) => {
    const measure = () => {
      if (rail === undefined) {
        return;
      }

      const rem = Number(
        getComputedStyle(document.documentElement).fontSize.replace("px", "")
      );

      setFits(
        rail.offsetHeight + HEADER_AND_GAP_REM * rem <= window.innerHeight
      );
    };

    const observer = new ResizeObserver(measure);

    if (rail !== undefined) {
      observer.observe(rail);
    }

    window.addEventListener("resize", measure);
    measure();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  });

  return fits;
};
