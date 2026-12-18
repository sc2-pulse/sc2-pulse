import { describe, expect, it } from "vitest";
import {
  birthdayRange,
  draftOf,
  EMPTY_DRAFT,
  proPlayerFormOf,
  withAddedLink,
  withLinkUrl,
  withoutLink,
} from "./editor";

describe("pro player form", () => {
  it("fills the form with the player and its editable links", () => {
    const draft = draftOf({
      proPlayer: {
        id: 8,
        version: 3,
        nickname: "Quill",
        name: null,
        country: "GB",
        earnings: 5000,
      },
      links: [
        {
          proPlayerId: 8,
          type: "TWITCH",
          url: "https://www.twitch.tv/quill",
          updated: "2020-01-01T00:00:00Z",
        },
        {
          proPlayerId: 8,
          type: "ALIGULAC",
          url: "http://aligulac.com/players/1",
          updated: "2020-01-01T00:00:00Z",
        },
      ],
    });
    expect(draft).toMatchObject({
      id: "8",
      version: "3",
      nickname: "Quill",
      name: "",
      earnings: "5000",
      birthday: "",
      links: [{ key: 0, url: "https://www.twitch.tv/quill" }],
      nextLinkKey: 1,
    });
    expect(draft.country.selected).toBe("GB");
    expect(draft.country.shown).toBe(false);
  });

  it("converts the form: trimmed, empty fields left out", () => {
    let draft = withAddedLink(withAddedLink(EMPTY_DRAFT));
    draft = withLinkUrl(draft, 0, " https://www.twitch.tv/a ");
    draft = {
      ...draft,
      nickname: " Quill ",
      name: " Ada   Quill ",
      earnings: "10",
    };
    expect(proPlayerFormOf(draft)).toEqual({
      proPlayer: { nickname: "Quill", name: "Ada Quill", earnings: 10 },
      links: ["https://www.twitch.tv/a"],
    });
    expect(withoutLink(draft, 0).links.map((link) => link.key)).toEqual([1]);
  });

  it("offers birthdays by the server's age range", () => {
    expect(birthdayRange("2026-12-18")).toEqual({
      min: "1916-12-18",
      max: "2020-12-18",
    });
    expect(birthdayRange("2024-02-29").max).toBe("2018-02-28");
  });
});
