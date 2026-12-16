import { useNavigate } from "@solidjs/router";
import * as v from "valibot";

import { regulationsUrl } from "./regulations.ts";
import { searchText } from "./schemas.ts";

/** A search from another page goes to `/peraturan/` with the text and no filters. */
export const searchFormUrl = (form: FormData) =>
  regulationsUrl({ q: v.parse(searchText, form.get("q")) });

export const useSearchSubmit = () => {
  const navigate = useNavigate();

  return (event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    event.preventDefault();
    navigate(searchFormUrl(new FormData(event.currentTarget)));
  };
};
