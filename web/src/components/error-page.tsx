import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { errorPage } from "../lib/error-page.ts";
import type { ErrorKind } from "../lib/error-page.ts";
import { PERATURAN_PATH } from "../lib/regulations.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { space } from "../styles/tokens.stylex.ts";
import { PageTitle } from "./page-title.tsx";

const styles = stylex.create({
  links: {
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
  },
});

/** The one page for a missing address and for an error: it sits inside the site's header and
 * footer. The caller sets the status code (`httpStatus`). */
export const ErrorPage = (props: { kind: ErrorKind }) => (
  <main>
    <PageTitle>{errorPage[props.kind].title}</PageTitle>
    <h1>{errorPage[props.kind].title}</h1>
    <p>{errorPage[props.kind].message}</p>
    <p class={css(styles.links)}>
      <a class={linkClass} href={Router.paths()}>
        Kembali ke beranda
      </a>
      <Show when={errorPage[props.kind].toPeraturan}>
        <a class={linkClass} href={PERATURAN_PATH}>
          Lihat daftar peraturan
        </a>
      </Show>
    </p>
  </main>
);
