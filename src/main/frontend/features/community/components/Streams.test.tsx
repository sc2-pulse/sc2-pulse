import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApiClient } from "../../../core/api/client";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import { SOCIAL_MEDIA } from "../../../core/domain/enums";
import type {
  CommunityStreamResult,
  LadderVideoStream,
} from "../../../core/queries/streams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { FeaturedStreams } from "./FeaturedStreams";
import { StreamSearchTab } from "./StreamSearchTab";

const API = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: (request) => fetch(request),
});
const CONFIG: RuntimeConfig = {
  contextPath: "/sc2",
  applicationVersion: "1",
  debug: false,
  authenticatedName: null,
  roles: [],
  sessionTimeoutSeconds: 1800,
  alternativeUpdateRegions: [],
  matchBatchSize: 10,
  patchLastBuild: 0,
  streamServices: [SOCIAL_MEDIA.TWITCH, SOCIAL_MEDIA.BILIBILI],
  battleNetGlobalLoginEnabled: false,
};

function proStream(
  id: string,
  proPlayerId: number,
  nickname: string,
): LadderVideoStream {
  return {
    stream: {
      id,
      service: "TWITCH",
      title: `${nickname} ladder`,
      userName: nickname.toLowerCase(),
      url: `https://www.twitch.tv/${nickname}`,
      viewerCount: 100,
      language: "en",
    },
    proPlayer: {
      proPlayer: { id: proPlayerId, nickname },
      proTeam: { shortName: "AURA" },
    },
    team: {
      divisionId: 1,
      league: { queueType: 201, teamType: 0, type: 6 },
      legacyId: "1.2.3",
      queueType: 201,
      teamType: 0,
      region: "EU",
      season: 1,
      rating: 5500,
      wins: 10,
      losses: 5,
      ties: 0,
      tierType: 0,
      primaryDataUpdated: "2020-01-01T00:00:00Z",
      // Older than 40 minutes: an inferred team.
      lastPlayed: "2020-01-01T00:00:00Z",
      members: [
        {
          account: { partition: "GLOBAL", battleTag: "tag#1" },
          character: {
            accountId: 1,
            battlenetId: 2,
            name: `${nickname}#1`,
            realm: 1,
            region: "EU",
          },
          proNickname: nickname,
          raceGames: { ZERG: 9, TERRAN: 1 },
        },
      ],
    },
  };
}

const STREAM = proStream("1", 1, "Nova");
const SECOND_STREAM_OF_PLAYER = proStream("2", 1, "Nova");
const ANONYMOUS_STREAM: LadderVideoStream = {
  stream: {
    id: "3",
    service: "BILIBILI",
    title: "chill",
    userName: "quiet",
    viewerCount: 5,
  },
};

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

/** Records the query strings of stream requests. */
function serveStreams(
  result: CommunityStreamResult,
  status = 200,
): URLSearchParams[] {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get("*/api/streams", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(result, { status });
    }),
  );
  return requests;
}

function renderWithProviders(ui: ReactNode, storage = new MemoryStorage()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(ui, {
    wrapper: ({ children }) => (
      <RuntimeConfigProvider config={CONFIG}>
        <SettingsProvider store={new SettingsStore(storage)}>
          <QueryClientProvider client={queryClient}>
            <ApiClientProvider client={API}>{children}</ApiClientProvider>
          </QueryClientProvider>
        </SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
}

function renderSearch(storage?: MemoryStorage) {
  // The island root is the stream pane inside the search pane.
  return renderWithProviders(
    <section className="tab-pane active">
      <section id="search-stream" className="tab-pane">
        <StreamSearchTab />
      </section>
    </section>,
    storage,
  );
}

function showStreamPane() {
  act(() => {
    document.getElementById("search-stream")?.classList.add("active");
  });
}

function streamContainer() {
  return document.getElementById("search-stream-container");
}

describe("StreamSearchTab", () => {
  it("loads the filtered streams once its tab is shown", async () => {
    const requests = serveStreams({ streams: [STREAM], errors: [] });
    renderSearch();
    expect(streamContainer()).toHaveClass("loading-none");
    expect(requests).toEqual([]);

    showStreamPane();

    const card = await screen.findByRole("article");
    expect(streamContainer()).toHaveClass("loading-complete");
    expect(requests).toHaveLength(1);
    const params = requests[0];
    expect(params?.getAll("service")).toEqual(["TWITCH", "BILIBILI"]);
    expect(params?.get("sort")).toBe("-rating");
    expect(params?.get("identifiedOnly")).toBe("false");
    expect(params?.get("lax")).toBe("true");
    expect(params?.has("language")).toBe(false);

    expect(card).toHaveAttribute("id", "stream-TWITCH-1");
    expect(within(card).getByText("Nova ladder")).toBeVisible();
    expect(within(card).getByText("[AURA]Nova")).toBeVisible();
    expect(within(card).getByText("5500 MMR")).toBeVisible();
    const teamLink = card.querySelector(".team-link");
    expect(teamLink).toHaveAttribute(
      "href",
      "/sc2/team/history?type=team-mmr&teamLegacyUid=201-0-2-1.2.3",
    );
    expect(card.querySelector(".team")).toHaveClass("text-secondary");
    // 90% zerg: no race bar with the default 75% threshold.
    expect(within(card).getByAltText("zerg")).toBeVisible();
    expect(card.querySelector(".bar.segmented")).toBeNull();
    // Featured classes and tags are for the side column only.
    expect(card.querySelector(".featured")).toBeNull();
  });

  it("shows the streams of the answered services with an error", async () => {
    serveStreams({ streams: [STREAM], errors: ["BILIBILI"] }, 500);
    renderSearch();
    showStreamPane();

    expect(await screen.findByRole("article")).toBeVisible();
    expect(streamContainer()).toHaveClass("loading-error");
  });

  it("doesn't request an MMR range that ends below its start", () => {
    const requests = serveStreams({ streams: [], errors: [] });
    renderSearch(
      new MemoryStorage({
        "stream-rating-min": "4000",
        "stream-rating-max": "3000",
      }),
    );
    showStreamPane();

    expect(
      screen.getByText("MMR max must be greater than or equal to MMR min"),
    ).toBeVisible();
    expect(streamContainer()).toHaveClass("loading-complete");
    expect(requests).toEqual([]);
  });

  it("requests again when a filter changes", async () => {
    const requests = serveStreams({ streams: [STREAM], errors: [] });
    const user = userEvent.setup();
    renderSearch();
    showStreamPane();
    await screen.findByRole("article");

    await user.click(screen.getByLabelText("BILIBILI"));

    await vi.waitFor(() => {
      expect(requests).toHaveLength(2);
    });
    expect(requests[1]?.getAll("service")).toEqual(["TWITCH"]);
  });

  it("switches and stores the layout", async () => {
    serveStreams({ streams: [], errors: [] });
    const storage = new MemoryStorage();
    const user = userEvent.setup();
    renderSearch(storage);

    const streams = streamContainer()?.querySelector(".streams");
    expect(streams).toHaveClass("twitch");
    await user.selectOptions(screen.getByLabelText("Layout"), "compact");

    expect(streams).toHaveClass("compact");
    expect(streams).not.toHaveClass("twitch");
    expect(storage.getItem("stream-layout")).toBe("compact");
  });
});

describe("FeaturedStreams", () => {
  beforeEach(() => {
    // The side column is displayed.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(
          private readonly callback: (
            entries: { contentRect: { width: number } }[],
          ) => void,
        ) {}
        observe() {
          this.callback([{ contentRect: { width: 200 } }]);
        }
        disconnect() {
          // nothing to release
        }
      },
    );
  });

  it("shows one stream per pro player with featured filters", async () => {
    const requests = serveStreams({
      streams: [
        { ...STREAM, featured: "SKILLED" },
        SECOND_STREAM_OF_PLAYER,
        ANONYMOUS_STREAM,
      ],
      errors: [],
    });
    const container = document.createElement("div");
    document.body.append(container);
    renderWithProviders(<FeaturedStreams container={container} />);

    const cards = await screen.findAllByRole("article");
    expect(cards.map((card) => card.id)).toEqual([
      "stream-TWITCH-1",
      "stream-BILIBILI-3",
    ]);
    expect(cards[0]?.querySelector("a")).toHaveClass(
      "analytics-featured-skilled",
    );
    expect(within(cards[0] ?? document.body).getByText("SKILLED")).toHaveClass(
      "featured",
    );
    // The Bilibili CDN only accepts same-origin referrers.
    expect(
      within(cards[1] ?? document.body).queryByAltText("Stream preview"),
    ).toHaveAttribute("referrerpolicy", "same-origin");
    const params = requests[0];
    expect(params?.get("sort")).toBe("-topPercentRegion");
    expect(params?.get("identifiedOnly")).toBe("true");
    expect(params?.get("lax")).toBe("false");
    expect(params?.get("limitPlayer")).toBe("5");
    expect(params?.getAll("language")).not.toEqual([]);
    container.remove();
  });
});
