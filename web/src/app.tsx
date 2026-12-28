import { Link, Meta, Title } from "@solidjs/meta";
import type { JSX } from "@solidjs/web";
import { httpStatus } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Errored, Loading } from "solid-js";
import { ProgressProvider } from "solid-route-progress";
import { RouteProgress } from "solid-route-progress/router";

import { ChatLauncher } from "./components/chat-launcher.tsx";
import { ErrorPage } from "./components/error-page.tsx";
import { ScrollTopButton } from "./components/scroll-top-button.tsx";
import { SiteFooter } from "./components/site-footer.tsx";
import { SiteHeader } from "./components/site-header.tsx";
import { createLawChat, LawChatContext } from "./lib/law-chat.ts";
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
    flexGrow: 1,
    inlineSize: "100%",
    paddingBlockStart: space.s5,
  },
});

const Shell = (props: { children: JSX.Element }) => (
  <LawChatContext value={createLawChat()}>
    <ProgressProvider>
      <RouteProgress class={css(styles.progress)} label="Memuat" />
      <SiteHeader />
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
      <ChatLauncher />
    </ProgressProvider>
  </LawChatContext>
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
