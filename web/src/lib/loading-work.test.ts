import { createRoot, flush } from "solid-js";
import { describe, expect, it } from "vitest";

import { createLoadingWork } from "./loading-work.ts";

describe(createLoadingWork, () => {
  it("is waiting while any wait is in progress", async () => {
    const { work, dispose } = createRoot((release) => ({
      work: createLoadingWork(),
      dispose: release,
    }));

    expect(work.waiting()).toBeFalsy();

    work.change(1);
    work.change(1);
    await Promise.resolve();
    flush();

    expect(work.waiting()).toBeTruthy();

    work.change(-1);
    await Promise.resolve();
    flush();

    expect(work.waiting()).toBeTruthy();

    work.change(-1);
    await Promise.resolve();
    flush();

    expect(work.waiting()).toBeFalsy();
    dispose();
  });
});
