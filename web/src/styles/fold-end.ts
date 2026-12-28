import * as stylex from "@stylexjs/stylex";

import { space } from "./tokens.stylex.ts";

const CLOSED = ":not([open])";
const LAST = ":last-child";

/**
 * The space under the text of an open fold, set on its `<details>`: the fold owns it, so it goes
 * when the fold closes and closed headings stand together. The last fold of a parent has none,
 * since the parent's own follows it. A heading has only the small space it keeps while closed.
 */
export const foldEnd = stylex.create({
  main: { marginBlockEnd: { [CLOSED]: 0, default: space.s7 } },
  chapter: { marginBlockEnd: { [CLOSED]: 0, [LAST]: 0, default: space.s7 } },
  part: { marginBlockEnd: { [CLOSED]: 0, [LAST]: 0, default: space.s6 } },
  article: { marginBlockEnd: { [CLOSED]: 0, [LAST]: 0, default: space.s5 } },
  topArticle: {
    marginBlockEnd: { [CLOSED]: 0, [LAST]: 0, default: space.s3 },
  },
});
