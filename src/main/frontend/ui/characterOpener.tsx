import { createContext, useContext, type ReactNode } from "react";

/** Opens the character view of a character id. */
export type CharacterOpener = (characterId: number) => void;

// Without a provider (server rendering, isolated component tests) links do nothing.
const CharacterOpenerContext = createContext<CharacterOpener>(() => undefined);

export interface CharacterOpenerProviderProps {
  open: CharacterOpener;
  children?: ReactNode;
}

/** Player links of every feature open the character view through it. */
export function CharacterOpenerProvider({
  open,
  children,
}: CharacterOpenerProviderProps) {
  return (
    <CharacterOpenerContext value={open}>{children}</CharacterOpenerContext>
  );
}

export function useCharacterOpener(): CharacterOpener {
  return useContext(CharacterOpenerContext);
}
