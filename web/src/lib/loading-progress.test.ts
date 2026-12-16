import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  estimatedProgress,
  LOADING_DURATION_MS,
  LOADING_HIDE_DELAY_MS,
  LOADING_RESET_DELAY_MS,
  LOADING_THROTTLE_MS,
  useLoadingProgress,
} from "./loading-progress.ts";

const mount = () =>
  createRoot((dispose) => {
    const [active, setActive] = createSignal(false);

    return { ...useLoadingProgress(active), setActive, dispose };
  });

const wait = (ms: number) => {
  flush();
  vi.advanceTimersByTime(ms);
  flush();
};

const at = (ms: number) => estimatedProgress(LOADING_DURATION_MS, ms);

describe(estimatedProgress, () => {
  it("starts at 0 and rises ever slower without reaching 100", () => {
    expect(at(0)).toBe(0);
    expect(at(500)).toBeGreaterThan(0);
    expect(at(1000)).toBeGreaterThan(at(500));
    expect(at(1000) - at(500)).toBeGreaterThan(at(5000) - at(4500));
    expect(at(60_000)).toBeLessThan(100);
  });
});

describe(useLoadingProgress, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows nothing for a wait shorter than the throttle", () => {
    const { visible, progress, setActive, dispose } = mount();
    setActive(true);
    wait(LOADING_THROTTLE_MS - 1);
    setActive(false);
    wait(LOADING_HIDE_DELAY_MS + LOADING_RESET_DELAY_MS);

    expect(visible()).toBeFalsy();
    expect(progress()).toBe(0);
    dispose();
  });

  it("shows after the throttle and fills while it waits", () => {
    const { visible, progress, setActive, dispose } = mount();
    setActive(true);
    wait(LOADING_THROTTLE_MS);

    expect(visible()).toBeTruthy();

    wait(1000);

    expect(progress()).toBeGreaterThan(0);
    expect(progress()).toBeLessThan(100);
    dispose();
  });

  it("jumps to 100 when the wait ends, then hides and resets", () => {
    const { visible, progress, setActive, dispose } = mount();
    setActive(true);
    wait(LOADING_THROTTLE_MS + 500);
    setActive(false);
    wait(0);

    expect(progress()).toBe(100);
    expect(visible()).toBeTruthy();

    wait(LOADING_HIDE_DELAY_MS);

    expect(visible()).toBeFalsy();
    expect(progress()).toBe(100);

    wait(LOADING_RESET_DELAY_MS);

    expect(progress()).toBe(0);
    dispose();
  });
});
