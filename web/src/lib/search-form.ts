import { useNavigate } from "@solidjs/router";
import * as v from "valibot";

import { regulationsUrl } from "./regulations.ts";
import { searchText } from "./schemas.ts";

/** The search text a form sends, trimmed. */
export const searchFormText = (form: FormData) =>
  v.parse(searchText, form.get("q"));

/** A search from another page goes to `/peraturan/` with the text and no filters. */
export const searchFormUrl = (form: FormData) =>
  regulationsUrl({ q: searchFormText(form) });

export const useSearchSubmit = () => {
  const navigate = useNavigate();

  return (event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    event.preventDefault();
    navigate(searchFormUrl(new FormData(event.currentTarget)));
  };
};
