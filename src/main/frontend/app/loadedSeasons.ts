// The season list outside of components: the routes and links of the current
// season need it.

import { seasonsQuery, type Season } from "../core/queries/seasons";
import type { AppContext } from "./AppProviders";

type SeasonsContext = Pick<AppContext, "api" | "config" | "queryClient">;

const loadedSeasonsQuery = ({ api, config }: SeasonsContext) =>
  seasonsQuery(api, config.applicationVersion);

/** The seasons, loaded once per page; undefined if they aren't loaded. */
export const loadedSeasons = (context: SeasonsContext) =>
  context.queryClient.getQueryData<readonly Season[]>(
    loadedSeasonsQuery(context).queryKey,
  );

export const loadSeasons = (context: SeasonsContext) =>
  context.queryClient.query({
    ...loadedSeasonsQuery(context),
    staleTime: Infinity,
  });
