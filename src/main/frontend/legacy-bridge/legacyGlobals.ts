// Types of the legacy globals the bridge uses. Legacy scripts declare them
// with top-level `class`/`const`, so they are global bindings, not `window`
// properties. REMOVE WHEN: Phase 7 (legacy removal).

declare global {
  /** Legacy enum.js; values are compared by identity. */
  const STATUS: {
    readonly BEGIN: unknown;
    readonly SUCCESS: unknown;
    readonly ERROR: unknown;
  };

  const Session: {
    isHistorical: boolean;
    currentSearchParams: string;
    /** `api/my/common` account followings; null until loaded or signed out. */
    readonly currentFollowing: Readonly<
      Record<string, { readonly followingAccountId: number }>
    > | null;
    setGeneratingStatus(status: unknown): void;
    onPersonalException(error: Error): void;
    onError(error: Error): void;
    updateApplicationVersion(): void;
  };

  const HistoryUtil: {
    pushState(state: object, title: string, url: string): void;
    updateActiveTabs(): void;
  };

  const CharacterUtil: {
    showCharacterInfo(
      event: Event | null,
      explicitId: string | null,
    ): Promise<unknown>;
  };

  const GroupUtil: {
    loadAndShowGroup(params: URLSearchParams): Promise<unknown>;
  };

  const BufferUtil: {
    /** Buffered teams by id. */
    readonly teamBuffer: { readonly buffer: ReadonlyMap<number, unknown> };
    /** Buffered clans by id. */
    readonly clanBuffer: { readonly buffer: ReadonlyMap<number, unknown> };
    toggleClan(clan: object): void;
    toggleTeam(team: object): void;
  };
}

export {};
