import { LabelledCheckbox } from "./labelled-checkbox.tsx";

/** Shows the pasal whose text and number did not change. */
export const SameRowsToggle = (props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <LabelledCheckbox
    label={props.label}
    checked={props.checked}
    onChange={props.onChange}
  />
);
