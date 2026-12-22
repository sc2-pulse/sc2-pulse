import { describe, expect, it } from "vitest";
import { TeamLegacyId, TeamLegacyIdEntry, TeamLegacyUid } from "./teamLegacyId";

describe("TeamLegacyIdEntry", () => {
  it.each([
    ["1.2.3", "1.2.3"],
    ["1.2.", "1.2."],
    ["2.315071.1", "2.315071.1"],
  ])("reads and writes %j", (str, expected) => {
    expect(TeamLegacyIdEntry.fromPulseString(str).toPulseString()).toBe(
      expected,
    );
  });

  it.each([
    ["1.2", "Invalid pulse teamLegacyUidEntry: 1.2"],
    ["1.2.3.4", "Invalid pulse teamLegacyUidEntry: 1.2.3.4"],
    ["1.2.9", "Invalid id"],
    ["1.2.x", "Invalid id"],
  ])("rejects %j", (str, message) => {
    expect(() => TeamLegacyIdEntry.fromPulseString(str)).toThrow(message);
  });
});

describe("TeamLegacyId", () => {
  it.each([
    ["1.2.3", "1.2.3"],
    ["1.2.3~1.4.", "1.2.3~1.4."],
  ])("reads and writes %j", (str, expected) => {
    expect(TeamLegacyId.fromPulseString(str).toPulseString()).toBe(expected);
  });

  it.each([
    ["1.2.3~1.4", "Invalid pulse teamLegacyUidEntry: 1.4"],
    ["1.2.3~~1.4.1", "Invalid pulse teamLegacyUidEntry: "],
  ])("rejects %j", (str, message) => {
    expect(() => TeamLegacyId.fromPulseString(str)).toThrow(message);
  });
});

describe("TeamLegacyUid", () => {
  it.each([
    [
      "201-0-2-1.315071.3",
      {
        queue: "LOTV_1V1",
        teamType: "ARRANGED",
        region: "EU",
        entries: [[1, 315071, "ZERG"]],
      },
    ],
    [
      "202-0-1-1.2.1~1.3.2",
      {
        queue: "LOTV_2V2",
        teamType: "ARRANGED",
        region: "US",
        entries: [
          [1, 2, "TERRAN"],
          [1, 3, "PROTOSS"],
        ],
      },
    ],
    [
      "206-1-5-1.2.~1.3.4",
      {
        queue: "LOTV_ARCHON",
        teamType: "RANDOM",
        region: "CN",
        entries: [
          [1, 2, null],
          [1, 3, "RANDOM"],
        ],
      },
    ],
  ])("reads and writes %j", (str, expected) => {
    const uid = TeamLegacyUid.fromPulseString(str);
    expect({
      queue: uid.queue.fullName,
      teamType: uid.teamType.fullName,
      region: uid.region.fullName,
      entries: uid.legacyId.entries.map((e) => [
        e.realm,
        e.id,
        e.race?.fullName ?? null,
      ]),
    }).toEqual(expected);
    expect(uid.toPulseString()).toBe(str);
  });

  it.each([
    ["201-0-4-1.2.3", "Invalid id"],
    ["201-0-2", "Invalid pulse teamLegacyUid: 201-0-2"],
    ["201-0-2-1.2.3-1", "Invalid pulse teamLegacyUid: 201-0-2-1.2.3-1"],
    ["207-0-2-1.2.3", "Invalid id"],
  ])("rejects %j", (str, message) => {
    expect(() => TeamLegacyUid.fromPulseString(str)).toThrow(message);
  });
});
