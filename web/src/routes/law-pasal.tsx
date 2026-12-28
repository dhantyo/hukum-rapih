import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Loading, Show } from "solid-js";

import { PageTitle } from "../components/page-title.tsx";
import { PasalReader } from "../components/pasal-reader.tsx";
import { useHydrated } from "../lib/after-hydration.ts";
import { readPasalText } from "../lib/pasal-page.ts";
import { LATEST, lawUrl, pasalPageName } from "../lib/paths.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const appear = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const styles = stylex.create({
  shell: { minBlockSize: "100dvh" },
  loading: {
    animationDelay: "0.4s",
    animationDuration: "0.2s",
    animationFillMode: "both",
    animationName: appear,
    color: color.textMuted,
  },
  late: { animationDelay: "8s" },
});

const Shell = () => (
  <main class={css(styles.shell)} aria-busy="true">
    <p class={css(styles.loading)}>Memuat pasal…</p>
    <p class={css(styles.loading, styles.late)}>
      Pasalnya belum muncul?{" "}
      <a class={linkClass} href="../../" target="_self">
        Buka seluruh teks
      </a>
    </p>
  </main>
);

const Reader = (props: { path: string; version: string; pasal: string }) => {
  const text = createMemo(
    async () => await readPasalText(props.path, props.version)
  );

  return (
    <Show when={text()} fallback={<NotFound />} keyed>
      {(found) => <PasalReader text={found} pasal={props.pasal} />}
    </Show>
  );
};

/**
 * One pasal of a law's text at `<the text's address>pasal/<pasal>/` (decision 0093). Every such
 * address is served the same prerendered page, so the server and the first render know no pasal:
 * they show that a pasal is loading (and later, in case a browser cannot run the scripts, a
 * relative link to the whole text, which needs none), and the browser reads the text and draws the pasal the address names.
 */
const LawPasal = (
  props: RouteProps<"/:jenis/:nomor?/:tahun/:versi?/pasal/:pasal">
) => {
  const ready = useHydrated();

  return (
    <>
      <PageTitle>
        {pasalPageName({
          law: lawUrl(props.params),
          key: props.params.pasal,
        })}
      </PageTitle>
      <Show when={ready()} fallback={<Shell />}>
        <Loading fallback={<Shell />}>
          <Reader
            path={lawUrl(props.params)}
            version={props.params.versi ?? LATEST}
            pasal={props.params.pasal}
          />
        </Loading>
      </Show>
    </>
  );
};

export default LawPasal;
