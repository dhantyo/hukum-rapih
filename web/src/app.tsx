import { Link, Meta, Title } from "@solidjs/meta";
import { useIsRouting, useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { httpStatus } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Errored, Loading } from "solid-js";

import { ErrorPage } from "./components/error-page.tsx";
import { LoadingBar } from "./components/loading-bar.tsx";
import { SiteFooter } from "./components/site-footer.tsx";
import { SiteHeader } from "./components/site-header.tsx";
import {
  createLoadingWork,
  LoadingWorkContext,
  useLoadingWork,
} from "./lib/loading-work.ts";
import { isComparePath } from "./lib/paths.ts";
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

const Waiting = () => {
  useLoadingWork(() => true);

  return <main />;
};

const Shell = (props: { children: JSX.Element }) => {
  const routing = useIsRouting();
  const work = createLoadingWork();
  const location = useLocation();

  return (
    <LoadingWorkContext value={work.change}>
      <SiteHeader />
      <div id="main" class={css(styles.page, page.width)}>
        <Errored
          fallback={(error) => {
            console.error(error());
            httpStatus(500);

            return <ErrorPage kind="error" />;
          }}
        >
          <Loading fallback={<Waiting />}>{props.children}</Loading>
        </Errored>
      </div>
      <SiteFooter />
      <LoadingBar
        active={routing() || work.waiting()}
        initial={isComparePath(location.pathname)}
      />
    </LoadingWorkContext>
  );
};

const App = () => (
  <>
    <Title>Hukum Rapih</Title>
    <Meta name="viewport" content="width=device-width, initial-scale=1" />
    <Meta name="color-scheme" content="light dark" />
    <Link rel="icon" href="data:," />
    <Router>{(props) => <Shell>{props.children}</Shell>}</Router>
  </>
);

export default App;
