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

  /** Legacy enum objects of enum.js, by key. */
  type LegacyEnum = Readonly<Record<string, unknown>>;
  const TEAM_FORMAT: LegacyEnum;
  const TEAM_TYPE: LegacyEnum;

  const EnumUtil: {
    enumOfFullName(fullName: string, enumObj: LegacyEnum): unknown;
    enumOfName(name: string, enumObj: LegacyEnum): unknown;
  };

  const Session: {
    isHistorical: boolean;
    currentSearchParams: string;
    /** The shown ladder's filter; legacy titles read it. */
    currentSeason: number | string | null;
    currentTeamFormat: unknown;
    currentTeamType: unknown;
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

  const VersusUtil: {
    updateFromParams(params: URLSearchParams): Promise<unknown>;
  };
}

export {};
