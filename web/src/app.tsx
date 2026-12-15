import { Link, Meta, Title } from "@solidjs/meta";
import { useIsRouting } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Loading } from "solid-js";

import { SiteFooter } from "./components/site-footer.tsx";
import { SiteHeader } from "./components/site-header.tsx";
import { createReaderView, ReaderViewContext } from "./lib/reader-view.ts";
import { Router } from "./router.tsx";
import { css } from "./styles/css.ts";
import { page } from "./styles/page.ts";
import { space } from "./styles/tokens.stylex.ts";

import "./styles/stylex.css";

const styles = stylex.create({
  page: {
    marginInline: "auto",
    paddingInline: space.s4,
    boxSizing: "border-box",
    paddingBlockStart: space.s5,
  },
});

const Shell = (props: { children: JSX.Element }) => {
  const routing = useIsRouting();

  return (
    <>
      <SiteHeader pending={routing()} />
      <div id="main" class={css(styles.page, page.width)}>
        <Loading fallback={<main>Memuat…</main>}>{props.children}</Loading>
      </div>
      <SiteFooter />
    </>
  );
};

const App = () => (
  <ReaderViewContext value={createReaderView()}>
    <Title>Hukum Rapih</Title>
    <Meta name="viewport" content="width=device-width, initial-scale=1" />
    <Meta name="color-scheme" content="light dark" />
    <Link rel="icon" href="data:," />
    <Router>{(props) => <Shell>{props.children}</Shell>}</Router>
  </ReaderViewContext>
);

export default App;
