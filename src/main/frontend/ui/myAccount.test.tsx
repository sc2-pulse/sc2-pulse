import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createApiClient } from "../core/api/client";
import type { CommonPersonalData } from "../core/queries/personal";
import { createGate, type Gate } from "../core/services/testing/fakes";
import { ApiClientProvider } from "./api";
import {
  MyAccountProvider,
  useMyAccountData,
  useReloadMyAccount,
} from "./myAccount";

function personalData(battleTag: string): CommonPersonalData {
  return {
    account: { id: 1, partition: "GLOBAL", battleTag },
    roles: ["USER"],
    characters: [],
    accountFollowings: [],
    followingCharacters: [],
    discordUser: null,
  };
}

/** Answers with each response once its gate opens. */
function setup(
  initialData: CommonPersonalData | null,
  answers: readonly (readonly [Gate, Response])[] = [],
) {
  let requests = 0;
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: async () => {
      const answer = answers[requests];
      requests += 1;
      if (answer === undefined) throw new Error("unexpected request");
      await answer[0].opened;
      return answer[1];
    },
  });
  let reload: () => Promise<void> = () => Promise.resolve();
  function Account() {
    reload = useReloadMyAccount();
    return <p>{useMyAccountData()?.account.battleTag ?? "signed out"}</p>;
  }
  const view = (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiClientProvider client={client}>
        <MyAccountProvider initialData={initialData}>
          <Account />
        </MyAccountProvider>
      </ApiClientProvider>
    </QueryClientProvider>
  );
  return { view, reload: () => reload(), requests: () => requests };
}

function openGate(): Gate {
  const gate = createGate();
  gate.open();
  return gate;
}

describe("MyAccountProvider", () => {
  it.each([
    ["Me#1", personalData("Me#1")],
    ["signed out", null],
  ])("starts with the page's data without a request: %s", (text, data) => {
    const { view, requests } = setup(data);

    render(view);

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(requests()).toBe(0);
  });

  /** The views get an answer a tick later. */
  const answered = () =>
    act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  it("shows the reloaded data", async () => {
    const { view, reload } = setup(personalData("Me#1"), [
      [openGate(), Response.json(personalData("Reloaded#1"))],
    ]);
    render(view);

    await act(reload);

    await answered();
    expect(screen.getByText("Reloaded#1")).toBeInTheDocument();
  });

  it("keeps the older data if the reload fails", async () => {
    const { view, reload } = setup(personalData("Me#1"), [
      [openGate(), new Response(null, { status: 500 })],
    ]);
    render(view);

    await act(async () => {
      await expect(reload()).rejects.toThrow();
    });
    await answered();

    expect(screen.getByText("Me#1")).toBeInTheDocument();
  });

  it("ignores a slower older reload", async () => {
    const slow = createGate();
    const { view, reload } = setup(personalData("Me#1"), [
      [slow, Response.json(personalData("Older#1"))],
      [openGate(), Response.json(personalData("Newer#1"))],
    ]);
    render(view);

    await act(async () => {
      const older = reload();
      await reload();
      slow.open();
      await older;
    });

    await answered();
    expect(screen.getByText("Newer#1")).toBeInTheDocument();
  });

  it("is signed out on the server", () => {
    expect(renderToString(setup(personalData("Me#1")).view)).toContain(
      "signed out",
    );
  });
});
