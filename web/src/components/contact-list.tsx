import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import EnvelopeSimple from "~icons/ph/envelope-simple";
import Phone from "~icons/ph/phone";
import WhatsappLogo from "~icons/ph/whatsapp-logo";

import { useHydrated } from "../lib/after-hydration.ts";
import { isPresent } from "../lib/text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { CopyContact } from "./copy-contact.tsx";

const COMPUTER_QUERY = "(pointer: fine)";

const GMAIL_COMPOSE = "https://mail.google.com/mail/?view=cm&fs=1&to=";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    gap: space.s2,
    listStyle: "none",
    display: "flex",
    flexWrap: "wrap",
    marginBlockStart: space.s3,
  },
  contact: {
    alignItems: "stretch",
    display: "inline-flex",
    maxInlineSize: "100%",
    minBlockSize: size.tap,
  },
  action: { gap: space.s2, minInlineSize: 0 },
  plain: { alignSelf: "center", paddingInlineEnd: space.s3 },
  icon: { blockSize: size.chatIcon, flexShrink: 0, inlineSize: size.chatIcon },
});

const EmailLink = (props: { email: string }) => {
  const hydrated = useHydrated();
  const inGmail = () => hydrated() && matchMedia(COMPUTER_QUERY).matches;

  return (
    <a
      class={css(linkStyles.base, button.base, styles.action)}
      href={
        inGmail()
          ? `${GMAIL_COMPOSE}${encodeURIComponent(props.email)}`
          : `mailto:${props.email}`
      }
      target={inGmail() ? "_blank" : undefined}
      rel="noreferrer"
    >
      <EnvelopeSimple class={css(styles.icon)} aria-hidden="true" />
      {props.email}
    </a>
  );
};

/** How to reach an organisation or an office: a number that is not whole is shown but cannot be dialled. Each has a button that copies it. An email opens the mail app on a phone and Gmail on a computer, where a `mailto:` link often opens nothing. */
export const ContactList = (props: {
  phones: readonly { text: string; href: string | null }[];
  whatsapp?: { text: string; href: string } | null;
  email: string | null;
}) => (
  <ul class={css(styles.list)} aria-label="Kontak">
    <For each={props.phones}>
      {(phone) => (
        <li class={css(styles.contact)}>
          <Show
            when={phone.href}
            fallback={<span class={css(styles.plain)}>{phone.text}</span>}
          >
            {(href) => (
              <a
                class={css(linkStyles.base, button.base, styles.action)}
                href={href()}
              >
                <Phone class={css(styles.icon)} aria-hidden="true" />
                <span class={css(accessibility.visuallyHidden)}>Telepon </span>
                {phone.text}
              </a>
            )}
          </Show>
          <CopyContact text={phone.text} />
        </li>
      )}
    </For>
    <Show when={props.whatsapp}>
      {(whatsapp) => (
        <li class={css(styles.contact)}>
          <a
            class={css(linkStyles.base, button.base, styles.action)}
            href={whatsapp().href}
          >
            <WhatsappLogo class={css(styles.icon)} aria-hidden="true" />
            WhatsApp {whatsapp().text}
          </a>
          <CopyContact text={whatsapp().text} />
        </li>
      )}
    </Show>
    <Show when={isPresent(props.email) && props.email}>
      {(email) => (
        <li class={css(styles.contact)}>
          <EmailLink email={email()} />
          <CopyContact text={email()} />
        </li>
      )}
    </Show>
  </ul>
);
