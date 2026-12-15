import * as stylex from "@stylexjs/stylex";

export const motion = stylex.defineConsts({
  glideEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
  collapseDuration: "0.24s",
  collapseEasing: "ease-out",
  reduced: "@media (prefers-reduced-motion: reduce)",
});
