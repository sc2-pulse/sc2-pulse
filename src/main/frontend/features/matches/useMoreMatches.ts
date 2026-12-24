import { CancelledError, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../core/domain/enums";
import type { LadderMatch } from "../../core/queries/matches";
import type { QueryDefinition } from "../../core/queries/query";

/** A page of matches. */
export interface MatchesPage {
  readonly matches: readonly LadderMatch[];
}

/** The pages shown after the URL's first page. */
interface MorePages<T extends MatchesPage> {
  readonly first: T;
  /** Every loaded page's matches, the last page's other data. */
  readonly shown: T;
  readonly status: LoadingStatus;
}

export interface MoreMatches<T extends MatchesPage> {
  /** The first page with the loaded next ones. */
  readonly shown: T | undefined;
  /** The status of the last requested next page. */
  readonly status: LoadingStatus;
  /** Appends the next page; one at a time. */
  readonly showMore: () => void;
}

/**
 * The matches of a URL, continued by "More matches". The next pages belong to
 * their first page: another URL's or a refreshed one starts over. Give them the
 * resource's query keys: the route's loader cancels them for another URL.
 *
 * @param nextPage the query of the page after the shown ones; null without one
 * @param showError shows a failed next page
 */
export function useMoreMatches<T extends MatchesPage>(
  first: T | undefined,
  nextPage: (shown: T) => QueryDefinition<MatchesPage & Partial<T>> | null,
  showError: (error: unknown) => void,
): MoreMatches<T> {
  const queryClient = useQueryClient();
  const [pages, setPages] = useState<MorePages<T> | null>(null);
  const current = pages !== null && pages.first === first ? pages : null;
  const shown = current?.shown ?? first;
  const status = current?.status ?? LOADING_STATUS.NONE;

  async function loadMore(
    from: T,
    shownPages: T,
    query: QueryDefinition<MatchesPage & Partial<T>>,
  ): Promise<void> {
    const show = (newStatus: LoadingStatus, result = shownPages) => {
      setPages({ first: from, shown: result, status: newStatus });
    };
    show(LOADING_STATUS.IN_PROGRESS);
    try {
      const page = await queryClient.query(query);
      show(LOADING_STATUS.COMPLETE, {
        ...shownPages,
        ...page,
        matches: [...shownPages.matches, ...page.matches],
      });
    } catch (error) {
      if (error instanceof CancelledError) {
        show(LOADING_STATUS.NONE);
        return;
      }
      show(LOADING_STATUS.ERROR);
      showError(error);
    }
  }

  return {
    shown,
    status,
    showMore: () => {
      if (first === undefined || shown === undefined) return;
      if (status === LOADING_STATUS.IN_PROGRESS) return;
      const query = nextPage(shown);
      if (query !== null) void loadMore(first, shown, query);
    },
  };
}
