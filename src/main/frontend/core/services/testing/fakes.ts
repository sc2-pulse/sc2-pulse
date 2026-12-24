// Recording fakes of the app services for controller tests. Test-only.

import { errorMessage } from "../../api/errorMessages";
import type { AppNavigation } from "../navigation";
import type { RunRequest } from "../requests";

export interface RecordedRequests {
  readonly run: RunRequest;
  /** "begin", "success" and "error: <message>", in order. */
  readonly calls: string[];
}

/**
 * Runs tasks like the app, recording their status instead of showing it.
 *
 * @param calls where to record, e.g. between the requests
 */
export function recordingRequests(calls: string[] = []): RecordedRequests {
  return {
    calls,
    run: async (task) => {
      calls.push("begin");
      try {
        await task();
      } catch (error) {
        calls.push(`error: ${errorMessage(error)}`);
        return false;
      }
      calls.push("success");
      return true;
    },
  };
}

export interface RecordedNavigation extends AppNavigation {
  /** The recorded URLs, `push: /path?search` or `replace: …`. */
  readonly calls: string[];
}

/** Records URLs; the current path and search follow them. */
export function recordingNavigation(url = "/"): RecordedNavigation {
  const calls: string[] = [];
  let current = new URL(url, "http://localhost");
  let currentUrl: string | null = null;
  const record = (target: string, search: URLSearchParams) => {
    const query = search.toString();
    const shown = query === "" ? target : `${target}?${query}`;
    calls.push(`${shown === currentUrl ? "replace" : "push"}: ${shown}`);
    current = new URL(shown, "http://localhost");
    currentUrl = shown;
  };
  return {
    calls,
    currentPath: () => current.pathname,
    currentSearch: () => current.searchParams,
    show: (target, search = new URLSearchParams()) => {
      record(target, search);
    },
  };
}

export interface Gate {
  /** Resolves once the gate is opened. */
  readonly opened: Promise<void>;
  readonly open: () => void;
}

/** Holds a response back until the test opens it. */
export function createGate(): Gate {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    opened,
    open: () => {
      open();
    },
  };
}
