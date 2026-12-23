import { CancelledError, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../core/domain/enums";
import { useApiClient } from "../../ui/api";
import { vodSearchQuery, type VodSearchResult } from "./urlQuery";

/** The pages shown after the URL's first page. */
interface MorePages {
  readonly first: VodSearchResult;
  /** Every loaded page's matches, the last page's cursor. */
  readonly shown: VodSearchResult;
  readonly status: LoadingStatus;
}

export interface MoreMatches {
  /** The first page with the loaded next ones. */
  readonly shown: VodSearchResult | undefined;
  /** The status of the last requested next page. */
  readonly status: LoadingStatus;
  /** Appends the next page; one at a time. */
  readonly showMore: () => void;
}

/**
 * The matches of the URL's search, continued by "More matches". The next pages
 * belong to their first page: another search or a refreshed one starts over.
 * They have the resource's query keys, so the route's loader cancels them for
 * another search.
 */
export function useMoreMatches(
  first: VodSearchResult | undefined,
  showError: (error: unknown) => void,
): MoreMatches {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [pages, setPages] = useState<MorePages | null>(null);
  const current = pages !== null && pages.first === first ? pages : null;
  const shown = current?.shown ?? first;
  const status = current?.status ?? LOADING_STATUS.NONE;

  async function loadMore(
    from: VodSearchResult,
    shownPages: VodSearchResult,
    after: string,
  ): Promise<void> {
    const show = (newStatus: LoadingStatus, result = shownPages) => {
      setPages({ first: from, shown: result, status: newStatus });
    };
    show(LOADING_STATUS.IN_PROGRESS);
    try {
      const page = await queryClient.query(
        vodSearchQuery(client, from.params, after),
      );
      show(LOADING_STATUS.COMPLETE, {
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
      if (first === undefined || shown === undefined || shown.next === null)
        return;
      if (status !== LOADING_STATUS.IN_PROGRESS)
        void loadMore(first, shown, shown.next);
    },
  };
}
