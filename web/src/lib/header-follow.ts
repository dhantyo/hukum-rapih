import { step } from "./bar-scroll.ts";
import type { HeaderMode } from "./bar-scroll.ts";

/**
 * Makes `header` follow the scroll (see `bar-scroll.ts`) and returns the function that undoes it.
 *
 * `slot` is the header's place in the page and has the header's fixed height, so nothing below it
 * moves when the header leaves it. The header carries `data-mode` (`free`, `pinned` or `hidden`)
 * and `<html>` carries the same value as `data-header`, which the styles turn into position, slide
 * and the offset that sticky elements read. The header does not hide while focus is in it or its
 * settings popover is open, and tucks away after a jump within the page.
 */
export const followHeader = (header: HTMLElement, slot: HTMLElement) => {
  const root = document.documentElement;
  const height = () => slot.offsetHeight;
  const maxTop = () => root.scrollHeight - innerHeight;

  const currentTop = () =>
    Math.min(Math.max(0, scrollY), Math.max(0, maxTop()));

  let mode: HeaderMode = "free";
  let lastTop = 0;
  let frame = 0;

  const held = () =>
    header.querySelector('[aria-expanded="true"]') !== null ||
    header.contains(document.activeElement);

  const show = (next: HeaderMode) => {
    mode = next;
    header.dataset.mode = mode;
    root.dataset.header = mode;
    header.inert = mode === "hidden";
  };

  const pinIfAway = () => {
    if (mode === "free" && lastTop >= height()) {
      show("pinned");
    }
  };

  const follow = () => {
    frame = 0;
    const top = currentTop();

    if (top === lastTop) {
      return;
    }

    const next = step(mode, lastTop, top, height());
    lastTop = top;

    if (next !== mode) {
      show(next === "hidden" && held() ? "pinned" : next);
    }
  };

  const onScroll = () => {
    if (frame === 0) {
      frame = requestAnimationFrame(follow);
    }
  };

  const onHashChange = () => {
    requestAnimationFrame(() => {
      lastTop = Math.max(0, scrollY);

      if (lastTop > height()) {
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
    delete header.dataset.mode;
    delete root.dataset.header;
    header.inert = false;
  };
};
