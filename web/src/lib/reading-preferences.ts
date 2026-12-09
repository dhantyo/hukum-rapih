import {
  createColorScheme,
  createLocalStorage,
  createPreference,
} from "@ui-sdk/core";

const choice = <const Values extends readonly [string, ...string[]]>(
  key: string,
  attribute: `data-${string}`,
  values: Values,
  defaultValue: Values[number]
) =>
  createPreference({
    values,
    defaultValue,
    attribute,
    global: true,
    storage: createLocalStorage(key),
  });

const formats = ["modern", "asli"] as const;
const placements = ["akhir", "pasal", "sembunyi"] as const;
const sizes = ["normal", "large"] as const;
const fonts = ["serif", "literata", "sans", "atkinson"] as const;
const shown = ["show", "hide"] as const;
const panels = ["shown", "hidden"] as const;
const comparePanels = ["closed", "open"] as const;

export const format = choice("hb-format", "data-format", formats, "modern");

export const penjelasan = choice(
  "hb-penjelasan",
  "data-penjelasan",
  placements,
  "akhir"
);

export const cukupJelas = choice("hb-cj", "data-cj", shown, "show");
export const size = choice("hb-size", "data-size", sizes, "normal");

export const fontAsli = choice(
  "hb-font-asli",
  "data-font-asli",
  fonts,
  "serif"
);

export const fontModern = choice(
  "hb-font-modern",
  "data-font-modern",
  fonts,
  "atkinson"
);

/** Light, dark or the system's (`data-color-scheme` on `<html>`); `document.tsx` turns it into `color-scheme`. */
export const colorScheme = createColorScheme({
  global: true,
  storage: createLocalStorage("hb-color-scheme"),
});

/** Whether the side panel of a document page is open on wide screens (`data-panel` on `<html>`). */
export const panel = choice("hb-panel", "data-panel", panels, "shown");

/** Whether the side panel is open while two versions are compared below 1500px; not stored. */
export const comparePanel = createPreference({
  values: comparePanels,
  defaultValue: "closed",
  attribute: "data-cmp-panel",
  global: true,
});

export const parts = {
  pembukaan: choice("hb-part-pembukaan", "data-pembukaan", shown, "show"),
  batang: choice("hb-part-batang", "data-batang", shown, "show"),
  penutup: choice("hb-part-penutup", "data-penutup", shown, "show"),
} as const;

export const readingPreferences = [
  colorScheme,
  format,
  penjelasan,
  cukupJelas,
  size,
  panel,
  comparePanel,
  fontAsli,
  fontModern,
  ...Object.values(parts),
];
