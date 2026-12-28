import { Link, Meta, Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { httpStatus } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Errored, Loading, Show } from "solid-js";
import { ProgressProvider } from "solid-route-progress";
import { RouteProgress } from "solid-route-progress/router";

import { BillStrip } from "./components/bill-strip.tsx";
import { ErrorPage } from "./components/error-page.tsx";
import { ScrollTopButton } from "./components/scroll-top-button.tsx";
import { SiteFooter } from "./components/site-footer.tsx";
import { SiteHeader } from "./components/site-header.tsx";
import { Router } from "./router.tsx";
import { css } from "./styles/css.ts";
import { page } from "./styles/page.ts";
import { color, space } from "./styles/tokens.stylex.ts";

import "solid-route-progress/style.css";
import "./styles/stylex.css";

const styles = stylex.create({
  progress: { "--sp-color": color.text },
  page: {
    marginInline: "auto",
    paddingInline: space.s4,
    boxSizing: "border-box",
    paddingBlockStart: space.s5,
  },
});

const HomeStrip = () => {
  const location = useLocation();

  return (
    <Show when={location.pathname === "/"}>
      <Errored
        fallback={(error) => {
          console.error("Bills failed to load", error());

          return null;
        }}
      >
        <Loading>
          <BillStrip />
        </Loading>
      </Errored>
    </Show>
  );
};

const Shell = (props: { children: JSX.Element }) => (
  <ProgressProvider>
    <RouteProgress class={css(styles.progress)} label="Memuat" />
    <SiteHeader />
    <HomeStrip />
    <div id="main" class={css(styles.page, page.width)}>
      <Errored
        fallback={(error) => {
          console.error(error());
          httpStatus(500);

          return <ErrorPage kind="error" />;
        }}
      >
        <Loading fallback={<main />}>{props.children}</Loading>
      </Errored>
    </div>
    <SiteFooter />
    <ScrollTopButton />
  </ProgressProvider>
);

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
