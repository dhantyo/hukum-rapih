import { TABLET_QUERY } from "./header-follow.ts";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Whether the scroll-to-top button shows at `top` px of scroll in a window `viewport` px high: it
 * appears once the reader is more than a viewport down, and goes again only when back within half a
 * viewport of the top, so it does not flicker at the threshold. A page that does not scroll has
 * `top` 0 and never shows it.
 */
export const showsScrollTop = (top: number, viewport: number, shown: boolean) =>
  top > (shown ? viewport / 2 : viewport);

/**
 * Calls `onChange` when the button should show or hide, from a passive scroll listener (like
 * `followHeader`), and returns the function that undoes it. On tablet and phone widths only: above
 * them the button is `display: none` and no listener is attached.
 */
export const watchScrollTop = (onChange: (shown: boolean) => void) => {
  const media = matchMedia(TABLET_QUERY);
  let shown = false;

  const setShown = (next: boolean) => {
    if (next !== shown) {
      shown = next;
      onChange(next);
    }
  };

  const onScroll = () => {
    setShown(showsScrollTop(scrollY, innerHeight, shown));
  };

  const sync = () => {
    if (media.matches) {
      addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    } else {
      removeEventListener("scroll", onScroll);
      setShown(false);
    }
  };

  sync();
  media.addEventListener("change", sync);

  return () => {
    media.removeEventListener("change", sync);
    removeEventListener("scroll", onScroll);
  };
};

/** Scrolls to the top (at once under reduced motion) and moves focus to `#main`, the skip link's target, so the next Tab starts from the top of the page. */
export const scrollToTop = () => {
  scrollTo({
    top: 0,
    behavior: matchMedia(REDUCED_MOTION_QUERY).matches ? "instant" : "smooth",
  });

  const main = document.querySelector<HTMLElement>("#main");

  if (main !== null) {
    main.tabIndex = -1;
    main.style.outline = "none";
    main.focus({ preventScroll: true });
  }
};
