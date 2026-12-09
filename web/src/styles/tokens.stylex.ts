import * as stylex from "@stylexjs/stylex";

const DARK = "@media screen and (prefers-color-scheme: dark)";

export const color = stylex.defineVars({
  background: { default: "#f8f5ee", [DARK]: "#1f1d1a" },
  backgroundSubtle: { default: "#efeadf", [DARK]: "#27241f" },
  surface: { default: "#fbf9f4", [DARK]: "#2a2722" },
  text: { default: "#2b2824", [DARK]: "#e6dfd0" },
  textMuted: { default: "#605a50", [DARK]: "#ada493" },
  line: { default: "#ddd5c6", [DARK]: "#3a362f" },
  lineStrong: { default: "#8a8274", [DARK]: "#7d7568" },
  accent: { default: "#2c4a78", [DARK]: "#9fb8de" },
  ok: { default: "#3b5a34", [DARK]: "#a9c79b" },
  warn: { default: "#7a5216", [DARK]: "#d6b06a" },
  gone: { default: "#6e675c", [DARK]: "#9a9284" },
  insBackground: { default: "#e4eadb", [DARK]: "#29331f" },
  insText: { default: "#2f4a29", [DARK]: "#cfe0c2" },
  delBackground: { default: "#f2e2da", [DARK]: "#3c2622" },
  delText: { default: "#6b2e24", [DARK]: "#efc6bb" },
  modBackground: { default: "#f1e8d2", [DARK]: "#3a3020" },
  modText: { default: "#5a4314", [DARK]: "#ecd9a8" },
  scrim: { default: "rgb(43 40 36 / 0.4)", [DARK]: "rgb(0 0 0 / 0.6)" },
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
  phone: "@media (max-width: 640px)",
});
