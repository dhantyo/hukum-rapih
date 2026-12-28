import { For } from "solid-js";
import BookOpen from "~icons/ph/book-open";
import Briefcase from "~icons/ph/briefcase";
import CarProfile from "~icons/ph/car-profile";
import Fingerprint from "~icons/ph/fingerprint";
import FirstAidKit from "~icons/ph/first-aid-kit";
import HouseLine from "~icons/ph/house-line";
import ShieldCheck from "~icons/ph/shield-check";
import ShoppingBag from "~icons/ph/shopping-bag";
import UsersThree from "~icons/ph/users-three";

import type { EverydayEntry } from "../server/records/topik.ts";
import { card } from "../styles/card.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { cardLink } from "../styles/markers.stylex.ts";
import { CardChevron } from "./card-chevron.tsx";

const ICONS = new Map([
  ["/topik/kerja-dan-phk/", Briefcase],
  ["/topik/perkawinan-dan-perceraian/", UsersThree],
  ["/topik/kekerasan-dalam-rumah-tangga/", ShieldCheck],
  ["/topik/tanah-dan-sertipikat/", HouseLine],
  ["/topik/lalu-lintas/", CarProfile],
  ["/topik/hak-konsumen/", ShoppingBag],
  ["/topik/jaminan-kesehatan/", FirstAidKit],
  ["/topik/data-pribadi/", Fingerprint],
]);

/** The everyday topics (decision 0106) as boxes, each an icon, a name and its number of laws: the same on the home page and on `/topik/`. */
export const EverydayTopics = (props: { topics: readonly EverydayEntry[] }) => (
  <ul class={css(card.grid)}>
    <For each={props.topics}>
      {({ name, href, count }) => {
        const Icon = ICONS.get(href) ?? BookOpen;

        return (
          <li>
            <a
              class={css(linkStyles.base, card.base, card.tall, cardLink)}
              href={href}
            >
              <Icon
                class={css(card.icon)}
                width="24"
                height="24"
                aria-hidden="true"
              />
              <span>
                {name} <span class={css(card.meta)}>{count} peraturan</span>
              </span>
              <CardChevron at="foot" />
            </a>
          </li>
        );
      }}
    </For>
  </ul>
);
