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

const placements = ["akhir", "pasal", "sembunyi"] as const;
const sizes = ["normal", "large"] as const;
const fonts = ["serif", "literata", "sans", "atkinson"] as const;
const shown = ["show", "hide"] as const;

export const penjelasan = choice(
  "hb-penjelasan",
  "data-penjelasan",
  placements,
  "akhir"
);

export const cukupJelas = choice("hb-cj", "data-cj", shown, "show");
export const size = choice("hb-size", "data-size", sizes, "normal");

export const font = choice("hb-font", "data-font", fonts, "atkinson");

/** Light, dark or the system's (`data-color-scheme` on `<html>`); `document.tsx` turns it into `color-scheme`. */
export const colorScheme = createColorScheme({
  global: true,
  storage: createLocalStorage("hb-color-scheme"),
});

export const parts = {
  pembukaan: choice("hb-part-pembukaan", "data-pembukaan", shown, "show"),
  batang: choice("hb-part-batang", "data-batang", shown, "show"),
  penutup: choice("hb-part-penutup", "data-penutup", shown, "show"),
} as const;

export const readingPreferences = [
  colorScheme,
  penjelasan,
  cukupJelas,
  size,
  font,
  ...Object.values(parts),
];
