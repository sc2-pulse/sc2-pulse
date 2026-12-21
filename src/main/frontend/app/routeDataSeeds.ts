// Seeds the query cache with the server's route data (plan §11.4) before the
// first render: the route's first load uses it instead of requesting it.

import { parseGroupParams } from "../core/domain/group";
import { characterQuery } from "../core/queries/characters";
import { groupEntitiesQuery } from "../core/queries/group";
import type { RouteData } from "../core/queries/routeData";
import { seedQuery } from "../core/queries/seeds";
import { lastTeamsQuery } from "../core/queries/teams";
import { parseTeamMmrParams } from "../features/team-mmr";
import type { AppContext } from "./AppProviders";

/**
 * Seeds the queries the entries were loaded for, with the keys the routes'
 * loads build from the same search. Invalid entries are left out: the
 * route requests them.
 */
export function seedRouteData(
  { queryClient, api }: Pick<AppContext, "queryClient" | "api">,
  data: RouteData,
): void {
  const { character, groupEntities, lastTeams, loadedAt } = data;
  const seed = (task: () => void) => {
    try {
      task();
    } catch {
      // the route requests it
    }
  };
  if (character !== undefined)
    seed(() => {
      const id = Number(
        new URLSearchParams(character.search).get("characterId"),
      );
      if (!Number.isSafeInteger(id)) return;
      seedQuery(
        queryClient,
        characterQuery(api, id),
        character.body[0] ?? null,
        loadedAt,
      );
    });
  if (groupEntities !== undefined)
    seed(() => {
      seedQuery(
        queryClient,
        groupEntitiesQuery(
          api,
          parseGroupParams(new URLSearchParams(groupEntities.search)),
        ),
        groupEntities.body,
        loadedAt,
      );
    });
  if (lastTeams !== undefined)
    seed(() => {
      seedQuery(
        queryClient,
        lastTeamsQuery(
          api,
          parseTeamMmrParams(new URLSearchParams(lastTeams.search)),
        ),
        lastTeams.body,
        loadedAt,
      );
    });
}
