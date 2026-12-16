import { describe, expect, it } from "vitest";

import { afterLabel, textLabel } from "./labels.ts";

describe(textLabel, () => {
  it.each([
    ["Setelah UU 3/2020", "Teks setelah UU 3/2020"],
    ["Setelah UU 1/2020 dan UU 2/2020", "Teks setelah UU 1/2020 dan UU 2/2020"],
    ["Teks asli", "Teks asli"],
    ["Perubahan kedua", "Perubahan kedua"],
  ])("writes %s as %s", (label, line) => {
    expect(textLabel(label)).toBe(line);
  });
});

describe(afterLabel, () => {
  it("lowers only the leading word of a label that starts with it", () => {
    expect(afterLabel("Setelah UU 3/2020")).toBe("setelah UU 3/2020");
    expect(afterLabel("Setelahnya")).toBe("Setelahnya");
  });
});
