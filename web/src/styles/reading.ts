import * as stylex from "@stylexjs/stylex";

import { css } from "./css.ts";
import { color, font, media, size, space } from "./tokens.stylex.ts";

const SERIF = ':is([data-font="serif"])';
const LITERATA = ':is([data-font="literata"])';
const SANS = ':is([data-font="sans"])';
const LARGE = ':is([data-size="large"])';

export const reading = stylex.create({
  reader: {
    marginBlock: space.s4,
    marginInline: "auto",
    backgroundColor: color.background,
    color: color.text,
    fontFamily: font.ui,
    fontSize: size.base,
    lineHeight: 1.6,
    textAlign: "start",
    maxWidth: size.measure,
  },
  law: {
    fontFamily: {
      default: font.atkinson,
      [stylex.when.ancestor(SERIF)]: font.sourceSerif,
      [stylex.when.ancestor(LITERATA)]: font.literata,
      [stylex.when.ancestor(SANS)]: font.ui,
    },
    fontSize: {
      default: size.law,
      [media.phone]: size.base,
      [stylex.when.ancestor(LARGE)]: size.lawLarge,
    },
    lineHeight: 1.65,
  },
});

export const readerClass = css(reading.reader, stylex.defaultMarker());
