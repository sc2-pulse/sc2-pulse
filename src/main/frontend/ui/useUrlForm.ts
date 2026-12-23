import { useQueryClient } from "@tanstack/react-query";
import type { QueryDefinition } from "../core/queries/query";
import { useNavigate } from "./links";
import { useRuntimeConfig } from "./runtimeConfig";

/** Shows the searches of a route's form through its URL (`useUrlQuery`). */
export interface UrlForm {
  /**
   * A submitted form: the route's loader requests the search, also if it's
   * the shown one, and scrolls to its result.
   *
   * @param queries the search's queries
   */
  readonly submit: (
    search: URLSearchParams,
    ...queries: readonly QueryDefinition<unknown>[]
  ) => void;
  /** Another page of the shown search: requested unless shown. */
  readonly showPage: (search: URLSearchParams) => void;
}

/** @param path the route's path without the context path */
export function useUrlForm(path: string): UrlForm {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { contextPath } = useRuntimeConfig();
  const hrefOf = (search: URLSearchParams) => {
    const query = search.toString();
    return contextPath + (query === "" ? path : `${path}?${query}`);
  };
  const showPage = (search: URLSearchParams) => {
    navigate(hrefOf(search), { submitted: true });
  };
  return {
    submit: (search, ...queries) => {
      for (const { queryKey } of queries)
        void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
      showPage(search);
    },
    showPage,
  };
}
