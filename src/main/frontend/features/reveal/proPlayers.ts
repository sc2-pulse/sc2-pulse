import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { proPlayersQuery, type ProPlayer } from "../../core/queries/reveal";
import { proPlayerLabel, withProPlayer } from "./model";
import type { FilteredOption } from "./selection";

export function playerOptions(
  players: readonly ProPlayer[],
): readonly FilteredOption<number>[] {
  return players.flatMap((player) =>
    player.id == null
      ? []
      : [{ value: player.id, label: proPlayerLabel(player) }],
  );
}

/**
 * Adds or replaces an imported or saved player in the loaded list.
 *
 * @returns the list with the player; only the player if the list isn't loaded,
 * it's requested again then
 */
export async function addProPlayer(
  client: ApiClient,
  queryClient: QueryClient,
  player: ProPlayer,
): Promise<readonly ProPlayer[]> {
  const { queryKey } = proPlayersQuery(client);
  // A running request may have read the list before the change.
  await queryClient.cancelQueries({ queryKey });
  const loaded = queryClient.getQueryData<readonly ProPlayer[]>(queryKey);
  if (loaded === undefined) {
    void queryClient.invalidateQueries({ queryKey });
    return [player];
  }
  const players = withProPlayer(loaded, player);
  queryClient.setQueryData(queryKey, players);
  return players;
}
