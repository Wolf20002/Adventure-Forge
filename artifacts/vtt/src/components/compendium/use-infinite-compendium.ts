import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  listCompendium,
  getListCompendiumQueryKey,
  type CompendiumEntry,
  type ListCompendiumParams,
} from "@workspace/api-client-react";

export const COMPENDIUM_PAGE_SIZE = 60;

/**
 * Infinite (offset-paginated) compendium query. Flattens pages into a single
 * `list` and exposes the react-query paging controls so callers can drive a
 * "load more" sentinel. Keeps payloads small by fetching one page at a time
 * instead of pulling an entire (post bulk-import, very large) category.
 */
export function useInfiniteCompendium(
  category: string,
  params: ListCompendiumParams,
  options?: { enabled?: boolean },
) {
  const query = useInfiniteQuery({
    queryKey: [...getListCompendiumQueryKey(category, params), "infinite"],
    queryFn: ({ pageParam }) =>
      listCompendium(category, {
        ...params,
        limit: COMPENDIUM_PAGE_SIZE,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < COMPENDIUM_PAGE_SIZE
        ? undefined
        : allPages.length * COMPENDIUM_PAGE_SIZE,
    enabled: options?.enabled ?? true,
  });

  const list = useMemo<CompendiumEntry[]>(
    () => query.data?.pages.flat() ?? [],
    [query.data],
  );

  return {
    list,
    isLoading: query.isLoading,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}

/**
 * Attaches an IntersectionObserver to a sentinel element and calls
 * `fetchNextPage` as it scrolls into view. `rootRef` should point at the
 * scroll container (e.g. a bounded `overflow-y-auto` div); when omitted the
 * viewport is used.
 */
export function useInfiniteScrollSentinel(opts: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  rootRef?: RefObject<HTMLElement | null>;
}): RefObject<HTMLDivElement | null> {
  const { hasNextPage, isFetchingNextPage, fetchNextPage, rootRef } = opts;
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { root: rootRef?.current ?? null, rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, rootRef]);

  return sentinelRef;
}
