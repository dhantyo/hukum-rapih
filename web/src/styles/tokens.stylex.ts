import * as stylex from "@stylexjs/stylex";

const DARK = "@media screen and (prefers-color-scheme: dark)";

export const color = stylex.defineVars({
  background: { default: "#ffffff", [DARK]: "#0a0a0a" },
  backgroundSubtle: { default: "#f2f2f2", [DARK]: "#161616" },
  surface: { default: "#ffffff", [DARK]: "#121212" },
  text: { default: "#0a0a0a", [DARK]: "#f2f2f2" },
  textMuted: { default: "#555555", [DARK]: "#a6a6a6" },
  line: { default: "#d6d6d6", [DARK]: "#2e2e2e" },
  lineStrong: { default: "#0a0a0a", [DARK]: "#f2f2f2" },
  accent: { default: "#d10000", [DARK]: "#ff4d4d" },
  ok: { default: "#0a0a0a", [DARK]: "#f2f2f2" },
  warn: { default: "#d10000", [DARK]: "#ff4d4d" },
  gone: { default: "#777777", [DARK]: "#999999" },
  insBackground: { default: "#e6e6e6", [DARK]: "#262626" },
  insText: { default: "#0a0a0a", [DARK]: "#f2f2f2" },
  delBackground: { default: "#fde3e3", [DARK]: "#3d1414" },
  delText: { default: "#a30000", [DARK]: "#ffb3b3" },
  modBackground: { default: "#f2f2f2", [DARK]: "#1e1e1e" },
  modText: { default: "#0a0a0a", [DARK]: "#f2f2f2" },
  scrim: { default: "rgb(10 10 10 / 0.4)", [DARK]: "rgb(0 0 0 / 0.6)" },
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
  page: "72rem",
  pageWide: "100rem",
  measure: "42rem",
  hang: "2.4rem",
  hangSm: "1.9rem",
  radius: "0",
  headerMin: "4rem",
  search: "20rem",
  drawer: "22rem",
  tab: "1rem",
});

export const media = stylex.defineConsts({
  tablet: "@media (max-width: 960px)",
  tabletScripted: "@media (max-width: 960px) and (scripting: enabled)",
  phone: "@media (max-width: 640px)",
  touch: "@media (pointer: coarse), (max-width: 640px)",
});
