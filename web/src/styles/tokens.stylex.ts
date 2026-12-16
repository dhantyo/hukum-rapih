import * as stylex from "@stylexjs/stylex";

/**
 * Each colour is `light-dark(light, dark)`: the page's `color-scheme` picks one. `document.tsx`
 * sets it from the reader's theme on `<html>` (`colorScheme` in `lib/reading-preferences.ts`),
 * and with no choice it is `light dark`, which follows the system.
 */
export const color = stylex.defineVars({
  background: "light-dark(#f8f5ee, #1f1d1a)",
  backgroundSubtle: "light-dark(#efeadf, #27241f)",
  surface: "light-dark(#fbf9f4, #2a2722)",
  text: "light-dark(#2b2824, #e6dfd0)",
  textMuted: "light-dark(#605a50, #ada493)",
  line: "light-dark(#ddd5c6, #3a362f)",
  lineStrong: "light-dark(#8a8274, #7d7568)",
  accent: "light-dark(#2c4a78, #9fb8de)",
  ok: "light-dark(#3b5a34, #a9c79b)",
  warn: "light-dark(#7a5216, #d6b06a)",
  gone: "light-dark(#6e675c, #9a9284)",
  insBackground: "light-dark(#e4eadb, #29331f)",
  insText: "light-dark(#2f4a29, #cfe0c2)",
  delBackground: "light-dark(#f2e2da, #3c2622)",
  delText: "light-dark(#6b2e24, #efc6bb)",
  modBackground: "light-dark(#f1e8d2, #3a3020)",
  modText: "light-dark(#5a4314, #ecd9a8)",
  scrim: "light-dark(rgb(43 40 36 / 0.4), rgb(0 0 0 / 0.6))",
});

export const space = stylex.defineVars({
  hairline: "0.125rem",
  s1: "0.25rem",
  s2: "0.5rem",
  s3: "0.75rem",
  s4: "1rem",
  s5: "1.5rem",
  s6: "2rem",
  s7: "3rem",
  s8: "4rem",
});

export const font = stylex.defineVars({
  ui: "var(--font-ui)",
  sourceSerif: "var(--font-source-serif)",
  literata: "var(--font-literata)",
  atkinson: "var(--font-atkinson)",
});

export const size = stylex.defineVars({
  xs: "0.8125rem",
  sm: "0.90625rem",
  base: "1rem",
  law: "1.09375rem",
  lawLarge: "1.25rem",
  md: "1.09375rem",
  lg: "1.25rem",
  xl: "1.625rem",
  xxl: "2rem",
  tap: "2.75rem",
  page: "84rem",
  reading: "64rem",
  measure: "42rem",
  panel: "17rem",
  rail: "17rem",
  gutter: "3rem",
  hang: "2.4rem",
  hangSm: "1.9rem",
  radius: "0",
  header: { default: "4rem", "@media (max-width: 960px)": "7rem" },
  search: "20rem",
  drawer: "22rem",
  tab: "0.75rem",
  tableReserve: "60vh",
});

export const media = stylex.defineConsts({
  tablet: "@media (max-width: 960px)",
  phone: "@media (max-width: 640px)",
  shell: "@media (min-width: 1344px)",
  wide: "@media (min-width: 1920px)",
  ultrawide: "@media (min-width: 2560px)",
});
