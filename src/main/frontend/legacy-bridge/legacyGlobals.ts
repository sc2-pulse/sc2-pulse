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
    /** The signed-in account (`legacyPersonal`); null if signed out. */
    currentAccount: { readonly id?: number | null } | null;
    currentFollowing: readonly { readonly followingAccountId: number }[] | null;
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
    showGenericModal(header: string, body?: string): Promise<unknown>;
  };

  const ElementUtil: {
    /** Resolved by element id, e.g. on `hidden.bs.modal`. */
    readonly ELEMENT_RESOLVERS: Map<string, (id: string) => void>;
  };

  /** jQuery with Bootstrap's modal plugin (webjars). */
  const $: (selector: string) => { modal(action: "hide"): void };
}

export {};
