import * as v from "valibot";

const listPlace = v.object({ address: v.string(), top: v.number() });
const listEntry = v.object({ list: listPlace });

/** Which list a history entry was left on, and how far it was scrolled. */
export type ListPlace = v.InferOutput<typeof listPlace>;

/** The scroll kept for the list at `address`; a place kept for another list is not its own. */
export const topAt = (kept: ListPlace | undefined, address: string) =>
  kept?.address === address ? kept.top : undefined;

/** How far the list at `address` was scrolled when the reader left this history entry, or undefined for a new entry. */
export const keptListTop = (address: string) => {
  const entry = v.safeParse(listEntry, window.history.state);

  return topAt(entry.success ? entry.output.list : undefined, address);
};

/**
 * Keeps how far `list` is scrolled in the history entry, for a return by back or a reload: the
 * browser and the router restore only the window's own scroll. It is written when the reader
 * clicks or leaves, not on every scroll, since browsers limit how often an entry may be written.
 * Returns what ends it.
 */
export const keepListPlace = (list: HTMLElement, address: () => string) => {
  const save = () => {
    if (list.scrollTop === keptListTop(address())) {
      return;
    }

    window.history.replaceState(
      {
        ...window.history.state,
        list: { address: address(), top: list.scrollTop },
      },
      ""
    );
  };

  document.addEventListener("click", save, { capture: true });
  window.addEventListener("pagehide", save);

  return () => {
    document.removeEventListener("click", save, { capture: true });
    window.removeEventListener("pagehide", save);
  };
};
