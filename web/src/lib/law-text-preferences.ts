import { usePreference } from "@ui-sdk/solid/preferences";
import { createEffect } from "solid-js";

import type { ReaderText } from "../server/records/reader-text.ts";
import type { CompareIndex } from "./compare-index.ts";
import { penjelasan } from "./reading-preferences.ts";

const placeExplanations = (law: HTMLElement, under: boolean) => {
  const homes = new Map<string, Element>();

  for (const marker of law.querySelectorAll<HTMLElement>("[data-pj-home]")) {
    homes.set(marker.dataset.pjHome ?? "", marker);
  }

  for (const entry of law.querySelectorAll<HTMLElement>("[data-pj-for]")) {
    const home = homes.get(entry.id) ?? null;

    if (under && home === null) {
      const anchor = document.querySelector(
        `#pasal-${CSS.escape(entry.dataset.pjFor ?? "")}`
      );

      const target = anchor
        ?.closest("details")
        ?.querySelector(":scope > [id$='-c']");

      if (target) {
        const marker = document.createElement("span");

        marker.hidden = true;
        marker.dataset.pjHome = entry.id;
        entry.before(marker);
        target.append(entry);
      }
    } else if (!under && home !== null) {
      home.replaceWith(entry);
    }
  }
};

/**
 * Applies the reader's Penjelasan placement to the law text under `law`, again each
 * time the text or comparison it shows changes. Call it outside the text, which is server markup or under `NoHydration`, where effects run.
 */
export const useLawTextPreferences = (
  law: () => HTMLElement | undefined,
  shown: () => { text?: ReaderText; comparison?: CompareIndex }
) => {
  const placement = usePreference(penjelasan);

  createEffect(
    () => ({ value: placement().value, shown: shown() }),
    ({ value }) => {
      const element = law();

      if (element) {
        placeExplanations(element, value === "pasal");
      }
    }
  );

  createEffect(
    () => shown(),
    () => {
      for (const element of law()?.querySelectorAll<HTMLDetailsElement>(
        "details[data-part]"
      ) ?? []) {
        element.open = element.dataset.part !== "pembukaan";
      }
    }
  );
};
