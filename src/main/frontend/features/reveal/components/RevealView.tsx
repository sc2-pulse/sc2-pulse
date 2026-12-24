import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { LadderTeamMember } from "../../../core/queries/characters";
import { proPlayersQuery, type ProPlayer } from "../../../core/queries/reveal";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { loadedData, queryReloadStatus } from "../../../ui/queryStatus";
import { addProPlayer, playerOptions } from "../proPlayers";
import {
  emptySelection,
  pickSelection,
  type FilteredSelection,
} from "../selection";
import { ImportForm } from "./ImportForm";
import { ProPlayerEditor } from "./ProPlayerEditor";
import { RevealLog } from "./RevealLog";
import { RevealPlayerForm, type RevealCharacter } from "./RevealPlayerForm";

export interface RevealViewProps {
  /** The shown character, null if none is shown. */
  shownCharacter: () => LadderTeamMember | null;
  /** The character's account was revealed or unlinked. */
  onRevealed: (characterId: number) => void;
  runRequest: RunRequest;
  /** Shows a failed save of a pro player. */
  showError: (error: unknown) => void;
}

// Null for a character without id (none in the character view).
function revealCharacterOf(
  member: LadderTeamMember | null,
): RevealCharacter | null {
  if (member?.character.id == null) return null;
  const { id, accountId } = member.character;
  return { characterId: id, accountId, proPlayerId: member.proId ?? null };
}

/**
 * The body of the legacy modal `#modal-reveal-player` (REVEALER): imports,
 * the reveal or unlink of the shown account, the pro player form, the log.
 * Everything is about the character shown when the view was opened.
 */
export function RevealView({
  shownCharacter,
  onRevealed,
  runRequest,
  showError,
}: RevealViewProps) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [character] = useState(() => revealCharacterOf(shownCharacter()));
  const query = useQuery({ ...proPlayersQuery(client), staleTime: Infinity });
  const players = loadedData(query);
  const options = useMemo(() => playerOptions(players ?? []), [players]);
  const [searched, setSearched] =
    useState<FilteredSelection<number>>(emptySelection);
  // A revealed account's player can only be unlinked.
  const proPlayerId = character?.proPlayerId ?? null;
  const selection =
    proPlayerId === null ? searched : pickSelection(options, proPlayerId);

  /** Adds an imported or saved player and picks it, unless `replaced` changed. */
  const addPlayer = async (
    player: ProPlayer,
    replaced?: FilteredSelection<number>,
  ) => {
    const added = await addProPlayer(client, queryClient, player);
    const { id } = player;
    if (id == null) return;
    setSearched((current) =>
      replaced === undefined || replaced === current
        ? pickSelection(playerOptions(added), id)
        : current,
    );
  };
  return (
    <>
      <ImportForm runRequest={runRequest} onImported={addPlayer} />
      <div className="c-divider-hr"></div>
      <RevealPlayerForm
        character={character}
        options={options}
        status={queryReloadStatus(query)}
        selection={selection}
        onSelect={setSearched}
        runRequest={runRequest}
        onRevealed={onRevealed}
      />
      <div className="c-divider-hr"></div>
      <ProPlayerEditor
        proPlayerId={selection.selected}
        searched={searched}
        onSaved={addPlayer}
        showError={showError}
      />
      <div className="c-divider-hr"></div>
      <RevealLog
        revealedAccountId={
          character === null || proPlayerId === null
            ? null
            : character.accountId
        }
      />
    </>
  );
}
