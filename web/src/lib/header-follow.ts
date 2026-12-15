import { step } from "./bar-scroll.ts";
import type { HeaderMode, HeaderScrollState } from "./bar-scroll.ts";

/**
 * Makes `header` follow the scroll (see `bar-scroll.ts`) and returns the function that undoes it.
 *
 * `slot` is the header's place in the page and has the header's fixed height, so nothing below it
 * moves when the header leaves it. The header carries `data-mode` (`free`, `pinned` or `hidden`),
 * and `data-slide` enables the compositor `transform` glide once the header has left flow.
 */
export const followHeader = (
  header: HTMLElement,
  slot: HTMLElement,
  menuOpen: () => boolean
) => {
  const root = document.documentElement;
  const height = () => slot.offsetHeight;
  const maxTop = () => root.scrollHeight - innerHeight;

  const currentTop = () =>
    Math.min(Math.max(0, scrollY), Math.max(0, maxTop()));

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
        if (state.mode !== "free") {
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
      const top = Math.max(0, scrollY);

      state = { ...state, last: top, anchor: top };

      if (top > height()) {
        show("hidden");
      }
    });
  };

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("hashchange", onHashChange);
  header.addEventListener("focusin", pinIfAway);

  return () => {
    removeEventListener("scroll", onScroll);
    removeEventListener("hashchange", onHashChange);
    header.removeEventListener("focusin", pinIfAway);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(slideFrame);
    delete header.dataset.mode;
    delete header.dataset.slide;
    header.inert = false;
  };
};
