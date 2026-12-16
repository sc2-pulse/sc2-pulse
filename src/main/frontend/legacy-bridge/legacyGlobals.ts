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

  /** Legacy enum.js view keys of `Model.DATA`. */
  const VIEW: {
    readonly CHARACTER: unknown;
    readonly FOLLOWING_CHARACTERS: unknown;
  };
  const VIEW_DATA: { readonly VAR: unknown; readonly SEARCH: unknown };

  const Model: {
    readonly DATA: ReadonlyMap<unknown, Map<unknown, unknown>>;
  };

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
    /** `api/my/common` account; null until loaded or signed out. */
    readonly currentAccount: { readonly id: number } | null;
    /** `api/my/common` account followings; null until loaded or signed out. */
    currentFollowing:
      | Readonly<Record<string, { readonly followingAccountId: number }>>
      | readonly { readonly followingAccountId: number }[]
      | null;
    setGeneratingStatus(status: unknown): void;
    onPersonalException(error: Error): void;
    onError(error: Error): void;
    updateApplicationVersion(): void;
  };

  const HistoryUtil: {
    pushState(state: object, title: string, url: string): void;
    updateActiveTabs(): void;
  };

  const BootstrapUtil: {
    hideActiveModal(skipIds?: string[]): Promise<unknown>;
    showModal(id: string): Promise<unknown>;
  };

  const CharacterUtil: {
    updateFollowingCharactersView(): void;
    updateEvidenceVotes(votes: readonly unknown[]): void;
  };

  const GroupUtil: {
    loadAndShowGroup(params: URLSearchParams): Promise<unknown>;
  };

  const VersusUtil: {
    updateFromParams(params: URLSearchParams): Promise<unknown>;
  };
}

export {};
