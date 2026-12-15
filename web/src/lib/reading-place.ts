import { createContext, createEffect, createSignal } from "solid-js";

/** Where the reader is: the BAB and the pasal under the top of the window, by element id. */
export interface Place {
  chapter?: string;
  pasal?: string;
}

/** The elements of a page that mark a place, in document order: its BAB, and its pasal with the
 * BAB each stands in. */
export interface PlaceTargets {
  chapters: readonly string[];
  pasal: readonly { id: string; chapter?: string }[];
}

const BAND = "0px 0px -70% 0px";

/**
 * Follows the reader down the page. The last target to enter the top of the window is the place;
 * a pasal also names its BAB, since a BAB's heading is too small to be sure to catch when the
 * reader jumps far. Targets are looked up by id each time `targets` changes, so rows that appear
 * later (a comparison read in the browser) are followed too. Nothing runs on the server.
 */
export const createReadingPlace = (targets: () => PlaceTargets) => {
  const [place, setPlace] = createSignal<Place>({});

  createEffect(targets, ({ chapters, pasal }) => {
    const chapterIds = new Set(chapters);
    const owner = new Map(pasal.map((one) => [one.id, one.chapter]));

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const { id } = entry.target;

          if (entry.isIntersecting) {
            if (chapterIds.has(id)) {
              setPlace((now) => ({ ...now, chapter: id }));
            }

            if (owner.has(id)) {
              setPlace((now) => ({
                chapter: owner.get(id) ?? now.chapter,
                pasal: id,
              }));
            }
          }
        }
      },
      { rootMargin: BAND }
    );

    for (const id of [...chapters, ...owner.keys()]) {
      const target = document.querySelector(`#${id}`);

      if (target !== null) {
        observer.observe(target);
      }
    }

    return () => {
      observer.disconnect();
    };
  });

  return place;
};

export const ReadingPlaceContext =
  createContext<ReturnType<typeof createReadingPlace>>();
