import { onSettled } from "solid-js";

import { holdHash } from "./hash-landing.ts";

/**
 * Brings to the middle of the window the pasal the address names once the comparison is on screen. The page the browser
 * first loaded is the shell, which has no such pasal, so the browser's own landing finds nothing
 * (decision 0055).
 */
export const useLandOnHash = () => {
  onSettled(() => {
    const id = decodeURIComponent(location.hash.slice(1));

    const target = id === "" ? null : document.querySelector(`#${id}`);

    if (target !== null) {
      holdHash(target);
    }
  });
};
