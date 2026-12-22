import { describe, expect, it } from "vitest";
import { Cursor } from "./cursor";

type CursorData = [token: string, direction: string] | null;

function data(cursor: Cursor | null): CursorData {
  return cursor && [cursor.token, cursor.direction.fullName];
}

describe("Cursor", () => {
  it.each<[string, CursorData]>([
    ["after=a1", ["a1", "FORWARD"]],
    ["before=b1", ["b1", "BACKWARD"]],
    ["after=a1&before=b1", ["a1", "FORWARD"]],
    ["before=b1&after=a1", ["a1", "FORWARD"]],
    ["after=", ["", "FORWARD"]],
    ["other=1", null],
    ["", null],
  ])("fromUrlSearchParams(%j)", (query, expected) => {
    expect(
      data(Cursor.fromUrlSearchParams(new URLSearchParams(query))),
    ).toEqual(expected);
  });

  it.each<[Record<string, string>, string, CursorData]>([
    [{ "data-after": "a1" }, "data-", ["a1", "FORWARD"]],
    [{ before: "b1" }, "", ["b1", "BACKWARD"]],
    [{ before: "b1" }, "data-", null],
    [{}, "", null],
  ])("fromElementAttributes(%j, %j)", (attributes, prefix, expected) => {
    const element = {
      getAttribute: (name: string) => attributes[name] ?? null,
    };
    expect(data(Cursor.fromElementAttributes(element, prefix))).toEqual(
      expected,
    );
  });

  it.each<
    [{ after?: string | null; before?: string | null }, Record<string, string>]
  >([
    [
      { after: "a1", before: "b1" },
      { FORWARD: "a1", BACKWARD: "b1" },
    ],
    [{ after: "a1", before: null }, { FORWARD: "a1" }],
    [{ before: "b1" }, { BACKWARD: "b1" }],
    [{ after: "" }, { FORWARD: "" }],
    [{}, {}],
  ])("parseNavigation(%j)", (navigation, expected) => {
    const cursors = Object.entries(Cursor.parseNavigation(navigation));
    expect(
      Object.fromEntries(cursors.map(([name, cursor]) => [name, cursor.token])),
    ).toEqual(expected);
    for (const [name, cursor] of cursors)
      expect(cursor.direction.fullName).toBe(name);
  });
});
