// The legacy request lifecycle for React features that still live in the
// legacy page: the fullscreen loading overlay, the global error dialog and
// legacy history entries. REMOVE WHEN: Phase 6 (router takeover).

import "./legacyGlobals";
import { ApiVersionChangedError } from "../core/api/errors";
import { documentTitle } from "../core/browser/environment";

export interface LegacyHistoryEntry {
  readonly search: URLSearchParams;
  /** e.g. "#online" */
  readonly hash: string;
}

/**
 * Runs `task` like legacy `Session.setGeneratingStatus` requests: overlay
 * while it runs, the error dialog if it fails. On success the entry, if any,
 * becomes the current legacy history state, unless legacy is restoring
 * history. A function entry gets the task's result. Never rejects; errors are
 * shown instead.
 */
export async function runLegacyRequest<T>(
  task: () => Promise<T>,
  entry: LegacyHistoryEntry | ((result: T) => LegacyHistoryEntry) | null = null,
): Promise<void> {
  Session.setGeneratingStatus(STATUS.BEGIN);
  let result: T;
  try {
    result = await task();
  } catch (error) {
    if (error instanceof ApiVersionChangedError) {
      Session.updateApplicationVersion();
      return;
    }
    Session.onPersonalException(
      error instanceof Error ? error : new Error(String(error)),
    );
    return;
  }
  Session.setGeneratingStatus(STATUS.SUCCESS);
  if (entry === null) return;
  const { search: params, hash } =
    typeof entry === "function" ? entry(result) : entry;
  const search = params.toString();
  if (!Session.isHistorical)
    HistoryUtil.pushState(
      { params: search },
      documentTitle(),
      `?${search}${hash}`,
    );
  Session.currentSearchParams = search;
  if (!Session.isHistorical) HistoryUtil.updateActiveTabs();
}

/**
 * Marks the page like legacy `Session.onError` (body `js-error-detected`,
 * which Selenium checks): a failed request means something went wrong. A
 * version change isn't an error; legacy reloads the version instead.
 */
export function reportLegacyError(error: unknown): void {
  if (error instanceof ApiVersionChangedError) return;
  Session.onError(error instanceof Error ? error : new Error(String(error)));
}

/**
 * The legacy error dialog for a failure outside {@link runLegacyRequest}
 * (legacy `Session.onPersonalException`), with a balanced request count so
 * the loading overlay stays consistent.
 */
export function showLegacyError(error: Error): void {
  if (error instanceof ApiVersionChangedError) {
    Session.updateApplicationVersion();
    return;
  }
  Session.setGeneratingStatus(STATUS.BEGIN);
  Session.onPersonalException(error);
}
