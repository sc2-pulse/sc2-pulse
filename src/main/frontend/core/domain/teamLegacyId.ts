// Port of legacy TeamLegacyIdEntry.js, TeamLegacyId.js and TeamLegacyUid.js.
// Pulse strings are part of URLs and API params, the format must not change:
// uid "queue-teamType-region-legacyId", legacyId "entry~entry~...",
// entry "realm.id.raceCode" with an empty race code for unknown races.

import { REGION, RACE, TEAM_FORMAT, TEAM_TYPE } from "./enums";
import type { Race, Region, TeamFormat, TeamType } from "./enums";
import { enumOfId } from "./enumUtil";

export class TeamLegacyIdEntry {
  static readonly #SEPARATOR = ".";

  readonly #realm: number;
  readonly #id: number;
  readonly #race: Race | null;
  #pulseString: string | undefined;

  constructor(realm: number, id: number, race: Race | null) {
    this.#realm = realm;
    this.#id = id;
    this.#race = race;
  }

  static fromPulseString(pulseString: string): TeamLegacyIdEntry {
    const [realm, id, race, ...rest] = pulseString.split(
      TeamLegacyIdEntry.#SEPARATOR,
    );
    if (
      realm === undefined ||
      id === undefined ||
      race === undefined ||
      rest.length > 0
    )
      throw new Error("Invalid pulse teamLegacyUidEntry: " + pulseString);

    return new TeamLegacyIdEntry(
      parseInt(realm),
      parseInt(id),
      race !== "" ? enumOfId(parseInt(race), RACE) : null,
    );
  }

  get realm(): number {
    return this.#realm;
  }

  get id(): number {
    return this.#id;
  }

  get race(): Race | null {
    return this.#race;
  }

  toPulseString(): string {
    this.#pulseString ??= [this.#realm, this.#id, this.#race?.code ?? ""].join(
      TeamLegacyIdEntry.#SEPARATOR,
    );
    return this.#pulseString;
  }
}

export class TeamLegacyId {
  static readonly #SEPARATOR = "~";

  readonly #entries: readonly TeamLegacyIdEntry[];
  #pulseString: string | undefined;

  constructor(entries: readonly TeamLegacyIdEntry[]) {
    this.#entries = entries;
  }

  static fromPulseString(pulseString: string): TeamLegacyId {
    return new TeamLegacyId(
      pulseString
        .split(TeamLegacyId.#SEPARATOR)
        .map((entry) => TeamLegacyIdEntry.fromPulseString(entry)),
    );
  }

  get entries(): readonly TeamLegacyIdEntry[] {
    return this.#entries;
  }

  toPulseString(): string {
    this.#pulseString ??= this.#entries
      .map((e) => e.toPulseString())
      .join(TeamLegacyId.#SEPARATOR);
    return this.#pulseString;
  }
}

export class TeamLegacyUid {
  static readonly #SEPARATOR = "-";

  readonly #queue: TeamFormat;
  readonly #teamType: TeamType;
  readonly #region: Region;
  readonly #legacyId: TeamLegacyId;
  #pulseString: string | undefined;

  constructor(
    queue: TeamFormat,
    teamType: TeamType,
    region: Region,
    legacyId: TeamLegacyId,
  ) {
    this.#queue = queue;
    this.#teamType = teamType;
    this.#region = region;
    this.#legacyId = legacyId;
  }

  static fromPulseString(pulseString: string): TeamLegacyUid {
    const [queue, teamType, region, legacyId, ...rest] = pulseString.split(
      TeamLegacyUid.#SEPARATOR,
    );
    if (
      queue === undefined ||
      teamType === undefined ||
      region === undefined ||
      legacyId === undefined ||
      rest.length > 0
    )
      throw new Error("Invalid pulse teamLegacyUid: " + pulseString);

    return new TeamLegacyUid(
      enumOfId(parseInt(queue), TEAM_FORMAT),
      enumOfId(parseInt(teamType), TEAM_TYPE),
      enumOfId(parseInt(region), REGION),
      TeamLegacyId.fromPulseString(legacyId),
    );
  }

  get queue(): TeamFormat {
    return this.#queue;
  }

  get teamType(): TeamType {
    return this.#teamType;
  }

  get region(): Region {
    return this.#region;
  }

  get legacyId(): TeamLegacyId {
    return this.#legacyId;
  }

  toPulseString(): string {
    this.#pulseString ??= [
      this.#queue.code,
      this.#teamType.code,
      this.#region.code,
      this.#legacyId.toPulseString(),
    ].join(TeamLegacyUid.#SEPARATOR);
    return this.#pulseString;
  }
}
