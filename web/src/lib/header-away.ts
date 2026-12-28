/**
 * Mirrors on `bar` whether the site `header` is away (`data-hidden`, `header-follow.ts`), as
 * `data-header-away`, and returns what ends that. The bar can then move up in its place. A `:has()`
 * on the page would say the same, but costs a style pass over a long law at each turn of the scroll.
 */
export const mirrorHeader = (header: HTMLElement, bar: HTMLElement) => {
  const mirror = () => {
    bar.toggleAttribute(
      "data-header-away",
      Object.hasOwn(header.dataset, "hidden")
    );
  };

  const watch = new MutationObserver(mirror);
  mirror();
  watch.observe(header, { attributeFilter: ["data-hidden"] });

  return () => {
    watch.disconnect();
  };
};
