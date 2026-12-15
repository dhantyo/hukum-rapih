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
import Desktop from "~icons/ph/desktop";
import GearSix from "~icons/ph/gear-six";
import Moon from "~icons/ph/moon";
import Sun from "~icons/ph/sun";

import {
  colorScheme,
  cukupJelas,
  font as fontPreference,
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

const fontOptions = [
  ["serif", "Source Serif", "serif"],
  ["literata", "Literata", "serif buku"],
  ["sans", "Public Sans", "tanpa kait"],
  ["atkinson", "Atkinson Hyperlegible", "paling mudah dibaca, bawaan"],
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

const themeOptions = [
  ["light", "Terang", Sun],
  ["dark", "Gelap", Moon],
  ["system", "Ikuti sistem", Desktop],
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
                    <Glyph class={css(styles.icon)} aria-hidden="true" />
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
  const state = usePreference(fontPreference);

  return (
    <Fieldset legend="Huruf">
      <ChoiceGroup
        label="Huruf teks peraturan"
        rows
        value={state().value}
        options={fontOptions}
        onPick={(next) => {
          fontPreference.set(next);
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
        <GearSix class={css(styles.icon)} aria-hidden="true" />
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
