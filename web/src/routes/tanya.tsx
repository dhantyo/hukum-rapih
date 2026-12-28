import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { Show, useContext } from "solid-js";
import NotePencil from "~icons/ph/note-pencil";
import Scales from "~icons/ph/scales";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { HelpNav } from "../components/help-nav.tsx";
import { LawChat } from "../components/law-chat.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { LawChatContext } from "../lib/law-chat.ts";
import { chat as look } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  page: {
    marginInline: "auto",
    backgroundColor: color.background,
    display: "flex",
    flexDirection: "column",
    maxWidth: size.chatPage,
  },
  talking: {
    minBlockSize: `calc(100svh - ${size.header} - ${space.s5})`,
  },
  welcome: {
    alignItems: "center",
    display: "flex",
    flexDirection: "column",
    paddingBlockEnd: space.s5,
    paddingBlockStart: space.s4,
    textAlign: "center",
  },
  mark: { blockSize: "2.5rem", color: color.textMuted, inlineSize: "2.5rem" },
  title: { marginBlock: space.s3 },
  intro: { margin: 0, color: color.textMuted, maxInlineSize: "34rem" },
  bar: {
    gap: space.s3,
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    marginBlockEnd: space.s4,
  },
  barTitle: { margin: 0, fontSize: size.lg },
});

const ChatPage = () => {
  const chat = useContext(LawChatContext);
  const started = () => chat.messages().length > 0;

  return (
    <main class={css(styles.page, started() && styles.talking)}>
      <PageTitle>Tanya Hukum</PageTitle>
      <Meta
        name="description"
        content="Tanyakan isi peraturan Indonesia dan lihat pasal sumber jawabannya."
      />
      <Breadcrumbs crumbs={[{ label: "Tanya" }]} />
      <HelpNav />
      <Show
        when={started()}
        fallback={
          <div class={css(styles.welcome)}>
            <Scales class={css(styles.mark)} aria-hidden="true" />
            <h1 class={css(styles.title)}>Tanya Hukum</h1>
            <p class={css(styles.intro)}>
              Ceritakan kasus Anda atau sebutkan peraturan yang dicari. Jawaban
              disusun dari teks peraturan di situs ini, dengan pasal sumbernya.
            </p>
          </div>
        }
      >
        <div class={css(styles.bar)}>
          <h1 class={css(styles.barTitle)}>Tanya Hukum</h1>
          <Show when={!chat.pending()}>
            <button
              type="button"
              class={css(look.pressable, look.quiet, look.focus)}
              onClick={chat.clear}
            >
              <NotePencil class={css(look.icon)} aria-hidden="true" />
              Mulai baru
            </button>
          </Show>
        </div>
      </Show>
      <LawChat layout="page" />
    </main>
  );
};

export default ChatPage;
