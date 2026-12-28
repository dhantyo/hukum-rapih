import * as stylex from "@stylexjs/stylex";

import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  note: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s4,
    maxWidth: size.measure,
  },
});

/** Where the legal aid list comes from and what its order means (decision 0106). */
export const LegalAidSource = (props: {
  sourceUrl: string;
  retrieved: string;
  retrievedLabel: string;
}) => (
  <p class={css(styles.note)}>
    Sumber:{" "}
    <a class={linkClass} href={props.sourceUrl}>
      daftar pemberi bantuan hukum terakreditasi BPHN
    </a>
    , Kementerian Hukum, disalin{" "}
    <time datetime={props.retrieved}>{props.retrievedLabel}</time>. Urutannya
    mengikuti daftar BPHN, bukan peringkat. Hukum Rapih tidak menerima bayaran
    dari organisasi mana pun. Kontak bisa berubah; periksa daftar BPHN bila
    nomornya tidak aktif.
  </p>
);
