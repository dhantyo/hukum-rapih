// WARNING: keep in step with `media.tablet` in `src/styles/tokens.stylex.ts`.
export const TABLET_QUERY = "(max-width: 960px)";
const MOVE = 8;

/** Whether the header is out of the way after a scroll from `last` to `top` (px): moving down, and past the header's own height. */
export const scrollsAway = (top: number, last: number, height: number) =>
  top > height && top > last;

/**
 * Hides `header` while the page scrolls down and shows it when it scrolls up, on tablet and phone
 * widths, and returns the function that undoes it. `data-hidden` on `<header>` slides it away by CSS
 * (`site-header.tsx`); a hidden header is `inert`. It stays while the menu is open or holds focus.
 * On wider screens the header stays sticky with CSS alone.
 */
export const followHeader = (header: HTMLElement, menuOpen: () => boolean) => {
  const root = document.documentElement;
  const media = matchMedia(TABLET_QUERY);
  let last = 0;

  const setHidden = (hidden: boolean) => {
    header.toggleAttribute("data-hidden", hidden);
    header.inert = hidden;
  };

  const onScroll = () => {
    const top = Math.min(
      Math.max(0, scrollY),
      Math.max(0, root.scrollHeight - innerHeight)
    );

    const height = header.offsetHeight;

    if (top > height && Math.abs(top - last) < MOVE) {
      return;
    }

    const away = scrollsAway(top, last, height);

    last = top;

    if (!away || !(menuOpen() || header.contains(document.activeElement))) {
      setHidden(away);
    }
  };

  const onFocusIn = () => {
    setHidden(false);
  };

  const start = () => {
    last = Math.max(0, scrollY);
    addEventListener("scroll", onScroll, { passive: true });
    header.addEventListener("focusin", onFocusIn);
    onScroll();
  };

  const stop = () => {
    removeEventListener("scroll", onScroll);
    header.removeEventListener("focusin", onFocusIn);
    setHidden(false);
  };

  const sync = () => {
    if (media.matches) {
      start();
    } else {
      stop();
    }
  };

  sync();
  media.addEventListener("change", sync);

  return () => {
    media.removeEventListener("change", sync);
    stop();
  };
};
