import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import CaretRight from "~icons/ph/caret-right";
import HandHeart from "~icons/ph/hand-heart";
import Scales from "~icons/ph/scales";

import { slashed } from "../lib/paths.ts";
import { Router } from "../router.tsx";
import { chat } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const ICON = "1.5rem";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    gap: space.s2,
    listStyle: "none",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(18rem, 100%), 1fr))",
    inlineSize: "100%",
  },
  link: {
    borderColor: { default: color.lineStrong, ":hover": color.text },
    borderRadius: size.chatCard,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s3,
    paddingBlock: space.s3,
    paddingInline: space.s4,
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    blockSize: "100%",
    color: color.text,
    inlineSize: "100%",
  },
  icon: { blockSize: ICON, flexShrink: 0, inlineSize: ICON },
  text: { flexGrow: 1, lineHeight: 1.4, minInlineSize: 0 },
  title: { display: "block", fontWeight: 600 },
  note: { color: color.textMuted, display: "block", fontSize: size.sm },
  caret: { color: color.textMuted },
});

const HelpLink = (props: {
  href: string;
  title: string;
  note: string;
  icon: JSX.Element;
}) => (
  <a
    class={css(linkStyles.base, chat.pressable, styles.link, chat.focus)}
    href={props.href}
  >
    {props.icon}
    <span class={css(styles.text)}>
      <span class={css(styles.title)}>{props.title}</span>
      <span class={css(styles.note)}>{props.note}</span>
    </span>
    <CaretRight class={css(chat.icon, styles.caret)} aria-hidden="true" />
  </a>
);

/** The chat's way to free legal aid; without an `href` it opens the list of provinces. */
export const LegalAidHelpLink = (props: { href?: string; place?: string }) => (
  <HelpLink
    href={props.href ?? slashed(Router.paths["bantuan-hukum"])}
    title="Bantuan hukum gratis"
    note={props.place ?? "Untuk yang tidak mampu membayar"}
    icon={<HandHeart class={css(styles.icon)} aria-hidden="true" />}
  />
);

/** The chat's way to the law firms; without an `href` it opens the whole list. */
export const LawFirmsHelpLink = (props: { href?: string; found?: string }) => (
  <HelpLink
    href={props.href ?? slashed(Router.paths["kantor-hukum"])}
    title="Kantor hukum"
    note={props.found ?? "Berbayar, menurut masalah Anda"}
    icon={<Scales class={css(styles.icon)} aria-hidden="true" />}
  />
);

/** The two links side by side, or one above the other where there is no room. */
export const HelpLinkList = (props: {
  legalAid: JSX.Element;
  lawFirms: JSX.Element;
}) => (
  <ul class={css(styles.list)}>
    <li>{props.legalAid}</li>
    <li>{props.lawFirms}</li>
  </ul>
);
