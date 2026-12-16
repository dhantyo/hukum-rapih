import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOADING_DELAY_MS, useAfterDelay } from "./delayed.ts";

const mount = () =>
  createRoot((dispose) => {
    const [active, setActive] = createSignal(false);

    return { shown: useAfterDelay(active), setActive, dispose };
  });

const wait = (ms: number) => {
  flush();
  vi.advanceTimersByTime(ms);
  flush();
};

describe(useAfterDelay, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows nothing for a wait shorter than the delay", () => {
    const { shown, setActive, dispose } = mount();
    setActive(true);
    wait(LOADING_DELAY_MS - 1);
    setActive(false);
    wait(LOADING_DELAY_MS);

    expect(shown()).toBeFalsy();
    dispose();
  });

  it("shows once the wait outlasts the delay and hides when it ends", () => {
    const { shown, setActive, dispose } = mount();
    setActive(true);
    wait(LOADING_DELAY_MS);

    expect(shown()).toBeTruthy();

    setActive(false);
    flush();

    expect(shown()).toBeFalsy();
    dispose();
  });
});
