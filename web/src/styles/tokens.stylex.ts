import * as stylex from "@stylexjs/stylex";

/**
 * Monochrome greys; the one colour is `accent`, for links and focus, and the comparison marks keep
 * their tints (decision 0061), as does the banner of a law no longer in force (`gone*`, decision 0094). Each colour is `light-dark(light, dark)`: the page's `color-scheme` picks one. `document.tsx`
 * sets it from the reader's theme on `<html>` (`colorScheme` in `lib/reading-preferences.ts`),
 * and with no choice it is `light dark`, which follows the system.
 */
export const color = stylex.defineVars({
  background: "light-dark(#ffffff, #161616)",
  backgroundSubtle: "light-dark(#f2f2f2, #202020)",
  surface: "light-dark(#ffffff, #1c1c1c)",
  text: "light-dark(#262626, #e8e8e8)",
  textMuted: "light-dark(#5c5c5c, #a6a6a6)",
  textMutedOnInk: "light-dark(#a6a6a6, #5c5c5c)",
  line: "light-dark(#e0e0e0, #2f2f2f)",
  lineStrong: "light-dark(#858585, #7a7a7a)",
  accent: "light-dark(#1d70b8, #7fb2ea)",
  ok: "light-dark(#262626, #e8e8e8)",
  warn: "light-dark(#262626, #e8e8e8)",
  gone: "light-dark(#5c5c5c, #a6a6a6)",
  insBackground: "light-dark(#e4eadb, #29331f)",
  insText: "light-dark(#2f4a29, #cfe0c2)",
  delBackground: "light-dark(#f2e2da, #3c2622)",
  delText: "light-dark(#6b2e24, #efc6bb)",
  modBackground: "light-dark(#f1e8d2, #3a3020)",
  modText: "light-dark(#5a4314, #ecd9a8)",
  goneBackground: "light-dark(#fbeceb, #3a1f1d)",
  goneText: "light-dark(#7d1a15, #f6c4bf)",
  goneLine: "light-dark(#b3261e, #e5847b)",
  shadow: "light-dark(rgb(0 0 0 / 0.16), rgb(0 0 0 / 0.6))",
  scrim: "light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.6))",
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
  launcher: "3.5rem",
  page: "84rem",
  reading: "64rem",
  measure: "42rem",
  panel: "17rem",
  rail: "17rem",
  gutter: "3rem",
  hang: "2.4rem",
  hangSm: "1.9rem",
  radius: "0",
  chatCard: "0.875rem",
  chatBubble: "1.375rem",
  chatPill: "999px",
  chatIcon: "1.125rem",
  chatRound: "2.25rem",
  chatPage: "48rem",
  header: { default: "4rem", "@media (max-width: 640px)": "7rem" },
  search: "20rem",
  drawer: "22rem",
  tab: "0.75rem",
  tableReserve: "60vh",
});

export const media = stylex.defineConsts({
  tablet: "@media (max-width: 960px)",
  phone: "@media (max-width: 640px)",
  tall: "@media (min-height: 600px)",
  roomy: "@media (min-width: 961px) and (min-height: 700px)",
  smallPhone: "@media (max-width: 359px)",
  shell: "@media (min-width: 1344px)",
  wide: "@media (min-width: 1920px)",
  ultrawide: "@media (min-width: 2560px)",
});
