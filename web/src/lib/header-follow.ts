import { step } from "./bar-scroll.ts";
import type { HeaderMode, HeaderScrollState } from "./bar-scroll.ts";

// WARNING: keep in step with `media.tablet` in `src/styles/tokens.stylex.ts`.
const TABLET_QUERY = "(max-width: 960px)";

/**
 * Makes `header` follow the scroll on tablet/phone widths (see `bar-scroll.ts`) and returns the
 * function that undoes it. On wider screens the header stays sticky with CSS alone.
 *
 * `slot` reserves the header's height while it is fixed, so nothing below it moves when it leaves
 * flow. The header carries `data-mode` (`free`, `pinned` or `hidden`), and `data-slide` enables the
 * compositor `transform` glide once the header has left flow.
 */
export const followHeader = (
  header: HTMLElement,
  slot: HTMLElement,
  menuOpen: () => boolean
) => {
  const root = document.documentElement;
  const media = matchMedia(TABLET_QUERY);
  const height = () => slot.offsetHeight;
  const maxTop = () => root.scrollHeight - innerHeight;

  const currentTop = () =>
    Math.min(Math.max(0, scrollY), Math.max(0, maxTop()));

  let active = false;
  let state: HeaderScrollState = { mode: "free", last: 0, anchor: 0 };
  let frame = 0;
  let slideFrame = 0;

  const held = () => menuOpen() || header.contains(document.activeElement);

  const show = (next: HeaderMode) => {
    const previous = state.mode;

    state = { ...state, mode: next };
    cancelAnimationFrame(slideFrame);

    if (next === "free") {
      delete header.dataset.slide;
    } else if (previous === "free") {
      delete header.dataset.slide;
      slideFrame = requestAnimationFrame(() => {
        if (active && state.mode !== "free") {
          header.dataset.slide = "";
        }
      });
    }

    header.dataset.mode = next;
    header.inert = next === "hidden";
  };

  const pinIfAway = () => {
    if (state.mode === "free" && state.last >= height()) {
      show("pinned");
    }
  };

  const follow = () => {
    frame = 0;
    const top = currentTop();

    if (top === state.last) {
      return;
    }

    const next = step(state, top, height());
    const mode = next.mode === "hidden" && held() ? "pinned" : next.mode;

    if (mode === state.mode) {
      state = next;
    } else {
      state = { ...next, mode: state.mode };
      show(mode);
    }
  };

  const onScroll = () => {
    if (frame === 0) {
      frame = requestAnimationFrame(follow);
    }
  };

  const onHashChange = () => {
    requestAnimationFrame(() => {
      if (!active) {
        return;
      }

      const top = Math.max(0, scrollY);

      state = { ...state, last: top, anchor: top };

      if (top > height()) {
        show("hidden");
      }
    });
  };

  const start = () => {
    if (active) {
      return;
    }

    active = true;
    const top = currentTop();
    state = { mode: "free", last: top, anchor: top };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("hashchange", onHashChange);
    header.addEventListener("focusin", pinIfAway);

    if (top >= height()) {
      show("hidden");
    }
  };

  const stop = () => {
    if (!active) {
      return;
    }

    active = false;
    removeEventListener("scroll", onScroll);
    removeEventListener("hashchange", onHashChange);
    header.removeEventListener("focusin", pinIfAway);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(slideFrame);
    frame = 0;
    slideFrame = 0;
    state = { mode: "free", last: 0, anchor: 0 };
    delete header.dataset.mode;
    delete header.dataset.slide;
    header.inert = false;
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
