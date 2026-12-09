import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/solid/popover";
import { Preferences, usePreference } from "@ui-sdk/solid/preferences";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/solid/segmented-control";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/solid/tooltip";
import { For, Show } from "solid-js";

import {
  colorScheme,
  cukupJelas,
  fontAsli,
  fontModern,
  format,
  parts,
  penjelasan,
  readingPreferences,
  size as sizePreference,
} from "../lib/reading-preferences.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { LabelledCheckbox } from "./labelled-checkbox.tsx";

const checked = ":is([data-checked])";
const ICON = "1.25rem";

const styles = stylex.create({
  trigger: {
    padding: 0,
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    placeItems: "center",
    backgroundColor: {
      default: color.background,
      ":is([data-open])": color.backgroundSubtle,
      ":hover": color.backgroundSubtle,
    },
    color: color.text,
    cursor: "pointer",
    display: "grid",
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    minHeight: size.tap,
    minWidth: size.tap,
  },
  icon: {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeWidth: 1.5,
    blockSize: ICON,
    flexShrink: 0,
    inlineSize: ICON,
  },
  pop: {
    borderColor: color.line,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s2,
    paddingInline: space.s4,
    backgroundColor: color.surface,
    boxSizing: "border-box",
    color: color.text,
    inlineSize: "min(29rem, calc(100vw - 2rem))",
    maxBlockSize: "var(--available-height)",
    overflowY: "auto",
  },
  section: {
    borderBlockStartColor: color.lineStrong,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    marginBlockStart: space.s2,
    paddingBlockStart: space.s2,
  },
  sectionHead: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    paddingBlockStart: space.s1,
  },
  fieldset: {
    margin: 0,
    borderInlineWidth: 0,
    paddingBlock: space.s3,
    paddingInline: 0,
    alignItems: "start",
    borderBlockEndWidth: 0,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: { default: 1, ":first-of-type": 0 },
    columnGap: space.s3,
    display: "grid",
    gridTemplateColumns: {
      default: "6.5rem minmax(0, 1fr)",
      [media.phone]: "minmax(0, 1fr)",
    },
    minInlineSize: 0,
    rowGap: space.s2,
  },
  legend: {
    padding: 0,
    color: color.textMuted,
    float: "inline-start",
    fontSize: size.xs,
    fontWeight: 600,
    letterSpacing: "0.06em",
    lineHeight: { default: size.tap, [media.phone]: 1.6 },
    textTransform: "uppercase",
  },
  control: { gap: space.s2, display: "grid", minInlineSize: 0 },
  group: { gap: space.s2, display: "flex", flexWrap: "wrap" },
  stack: { gap: space.s2, display: "grid" },
  item: {
    padding: `${space.s1} ${space.s3}`,
    borderColor: { [checked]: color.accent, default: color.line },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s2,
    alignItems: "center",
    backgroundColor: {
      [checked]: color.backgroundSubtle,
      default: "transparent",
    },
    boxSizing: "border-box",
    color: { [checked]: color.accent, default: color.text },
    cursor: "pointer",
    display: "inline-flex",
    fontFamily: "inherit",
    fontSize: size.sm,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
  },
  itemRow: {
    paddingBlock: space.s2,
    alignItems: "start",
    display: "grid",
    textAlign: "start",
  },
  tip: {
    padding: `${space.s1} ${space.s2}`,
    borderColor: color.lineStrong,
    borderStyle: "solid",
    borderWidth: 1,
    backgroundColor: color.background,
    color: color.text,
    fontSize: size.xs,
    zIndex: 30,
  },
  label: { gap: space.s2, alignItems: "center", display: "inline-flex" },
  note: { color: color.textMuted, fontSize: size.xs },
});

const formatOptions = [
  ["modern", "Modern", "untuk layar: judul huruf biasa, Pembukaan dilipat"],
  ["asli", "Asli", "seperti salinan resmi: judul rata tengah, kapital"],
] as const;

const fontOptions = [
  ["serif", "Source Serif", "serif, bawaan format Asli"],
  ["literata", "Literata", "serif buku"],
  ["sans", "Public Sans", "tanpa kait"],
  [
    "atkinson",
    "Atkinson Hyperlegible",
    "paling mudah dibaca, bawaan format Modern",
  ],
] as const;

const placementOptions = [
  ["akhir", "Di akhir"],
  ["pasal", "Per pasal"],
  ["sembunyi", "Sembunyi"],
] as const;

const sizeOptions = [
  ["normal", "Normal"],
  ["large", "Besar"],
] as const;

const partLabels = {
  pembukaan: "Pembukaan",
  batang: "Batang tubuh",
  penutup: "Penutup",
} as const;

const Icon = (props: { children: JSX.Element }) => (
  <svg class={css(styles.icon)} viewBox="0 0 24 24" aria-hidden="true">
    {props.children}
  </svg>
);

const GearIcon = () => (
  <Icon>
    <path d="M19.1 9.8 L21.9 10.3 L21.9 13.7 L19.1 14.2 L18.5 15.5 L20.2 17.8 L17.8 20.2 L15.5 18.5 L14.2 19.1 L13.7 21.9 L10.3 21.9 L9.8 19.1 L8.5 18.5 L6.2 20.2 L3.8 17.8 L5.5 15.5 L4.9 14.2 L2.1 13.7 L2.1 10.3 L4.9 9.8 L5.5 8.5 L3.8 6.2 L6.2 3.8 L8.5 5.5 L9.8 4.9 L10.3 2.1 L13.7 2.1 L14.2 4.9 L15.5 5.5 L17.8 3.8 L20.2 6.2 L18.5 8.5 Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

const SunIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
);

const MoonIcon = () => (
  <Icon>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
  </Icon>
);

const Fieldset = (props: { legend: JSX.Element; children: JSX.Element }) => (
  <fieldset class={css(styles.fieldset)}>
    <legend class={css(styles.legend)}>{props.legend}</legend>
    <div class={css(styles.control)}>{props.children}</div>
  </fieldset>
);

type Option = readonly [value: string, label: JSX.Element, note?: string];

const ChoiceGroup = (props: {
  label: string;
  value: string;
  options: readonly Option[];
  rows?: boolean;
  onPick: (value: string) => void;
}) => (
  <SegmentedControl
    class={css(props.rows === true ? styles.stack : styles.group)}
    aria-label={props.label}
    value={props.value}
    onValueChange={(next) => {
      if (next !== null) {
        props.onPick(next);
      }
    }}
  >
    <For each={props.options}>
      {([value, label, note]) => (
        <SegmentedControlItem
          value={value}
          class={css(styles.item, props.rows === true && styles.itemRow)}
        >
          <span class={css(styles.label)}>{label}</span>
          <Show when={note}>
            <span class={css(styles.note)}>{note}</span>
          </Show>
        </SegmentedControlItem>
      )}
    </For>
  </SegmentedControl>
);

const showOrHide = (shown: boolean) => (shown ? "show" : "hide");

const isScheme = (value: string) =>
  value === "light" || value === "dark" || value === "system";

const SystemIcon = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="12" />
    <path d="M8 20h8M12 16v4" />
  </Icon>
);

const themeOptions = [
  ["light", "Terang", SunIcon],
  ["dark", "Gelap", MoonIcon],
  ["system", "Ikuti sistem", SystemIcon],
] as const;

const ThemeChoice = () => {
  const state = usePreference(colorScheme);

  return (
    <Fieldset legend="Tema">
      <SegmentedControl
        class={css(styles.group)}
        aria-label="Tema"
        value={state().value}
        onValueChange={(next) => {
          if (next !== null && isScheme(next)) {
            colorScheme.set(next);
          }
        }}
      >
        <For each={themeOptions}>
          {([value, name, Glyph]) => (
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <SegmentedControlItem
                    {...props}
                    value={value}
                    aria-label={name}
                    class={css(styles.item)}
                  >
                    <Glyph />
                  </SegmentedControlItem>
                )}
              />
              <TooltipContent class={css(styles.tip)}>{name}</TooltipContent>
            </Tooltip>
          )}
        </For>
      </SegmentedControl>
    </Fieldset>
  );
};

const FormatChoice = () => {
  const state = usePreference(format);

  return (
    <Fieldset legend="Format">
      <ChoiceGroup
        label="Format"
        rows
        value={state().value}
        options={formatOptions}
        onPick={(next) => {
          format.set(next);
        }}
      />
    </Fieldset>
  );
};

const PenjelasanChoice = () => {
  const state = usePreference(penjelasan);
  const cukupJelasState = usePreference(cukupJelas);

  return (
    <Fieldset legend="Penjelasan">
      <ChoiceGroup
        label="Penjelasan"
        value={state().value}
        options={placementOptions}
        onPick={(next) => {
          penjelasan.set(next);
        }}
      />
      <LabelledCheckbox
        label="Tampilkan “Cukup jelas”"
        checked={cukupJelasState().value === "show"}
        disabled={state().value === "sembunyi"}
        onChange={(next) => {
          cukupJelas.set(showOrHide(next));
        }}
      />
    </Fieldset>
  );
};

const PartChoice = (props: { present: readonly (keyof typeof parts)[] }) => {
  const states = {
    pembukaan: usePreference(parts.pembukaan),
    batang: usePreference(parts.batang),
    penutup: usePreference(parts.penutup),
  };

  return (
    <Fieldset legend="Bagian">
      <For each={props.present}>
        {(name) => (
          <LabelledCheckbox
            label={partLabels[name]}
            checked={states[name]().value === "show"}
            onChange={(next) => {
              parts[name].set(showOrHide(next));
            }}
          />
        )}
      </For>
    </Fieldset>
  );
};

const FontChoice = () => {
  const current = usePreference(format);
  const asli = usePreference(fontAsli);
  const modern = usePreference(fontModern);
  const isAsli = () => current().value === "asli";

  return (
    <Fieldset legend="Huruf">
      <ChoiceGroup
        label={`Huruf teks peraturan, format ${isAsli() ? "Asli" : "Modern"}`}
        rows
        value={isAsli() ? asli().value : modern().value}
        options={fontOptions}
        onPick={(next) => {
          (isAsli() ? fontAsli : fontModern).set(next);
        }}
      />
    </Fieldset>
  );
};

const SizeChoice = () => {
  const state = usePreference(sizePreference);

  return (
    <Fieldset legend="Ukuran">
      <ChoiceGroup
        label="Ukuran"
        value={state().value}
        options={sizeOptions}
        onPick={(next) => {
          sizePreference.set(next);
        }}
      />
    </Fieldset>
  );
};

const partsPresent = (text: TextOutline) => [
  ...(text.opening ? (["pembukaan"] as const) : []),
  "batang" as const,
  ...(text.closing ? (["penutup"] as const) : []),
];

/** The settings popover behind the gear: theme, font and size, and with `text` how that law text is shown and which of its parts (DESIGN.md "Tampilan"). */
export const ReadingSettings = (props: {
  text?: TextOutline;
  onOpenChange: (open: boolean) => void;
}) => (
  <Preferences preferences={readingPreferences}>
    <Popover onOpenChange={props.onOpenChange}>
      <PopoverTrigger class={css(styles.trigger)} aria-label="Pengaturan">
        <GearIcon />
      </PopoverTrigger>
      <PopoverContent
        class={css(styles.pop)}
        align="end"
        sideOffset={8}
        collisionPadding={16}
      >
        <PopoverTitle class={css(accessibility.visuallyHidden)}>
          Pengaturan
        </PopoverTitle>
        <ThemeChoice />
        <Show when={props.text}>
          {(text) => (
            <div class={css(styles.section)}>
              <p class={css(styles.sectionHead)}>Teks peraturan</p>
              <FontChoice />
              <SizeChoice />
              <FormatChoice />
              <Show when={text().explanation}>
                <PenjelasanChoice />
              </Show>
              <PartChoice present={partsPresent(text())} />
            </div>
          )}
        </Show>
      </PopoverContent>
    </Popover>
  </Preferences>
);
