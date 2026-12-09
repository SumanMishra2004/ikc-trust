"use client";

import { useState, useCallback, useRef } from "react";
import { fetchMoreConferenceEvents } from "@/sanity/queries/conference";
import type { ConferenceEvent, PaginationCursor } from "@/types/conference";

interface Options {
  initialEvents: ConferenceEvent[];
  initialHasMore: boolean;
  initialCursor: PaginationCursor | null;
}

interface PaginationState {
  events: ConferenceEvent[];
  hasMore: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * Manages client-side cursor pagination for the conference timeline.
 * Uses a manual "Load More" button rather than auto-scroll infinite loading.
 */
export function useConferencePagination({
  initialEvents,
  initialHasMore,
  initialCursor,
}: Options): PaginationState & {
  loadMore: () => void;
  retry: () => void;
} {
  const [events, setEvents] = useState<ConferenceEvent[]>(initialEvents);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [cursor, setCursor] = useState<PaginationCursor | null>(initialCursor);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guard against concurrent fetches
  const isFetchingRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (!hasMore || !cursor || isFetchingRef.current) return;

    isFetchingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchMoreConferenceEvents(cursor);

      setEvents((prev) => {
        // Deduplicate by _id — guard against double-fetches
        const existingIds = new Set(prev.map((e) => e._id));
        const fresh = result.events.filter((e) => !existingIds.has(e._id));
        return [...prev, ...fresh];
      });
      setHasMore(result.hasMore);
      setCursor(result.cursor);
    } catch {
      setError("Failed to load more conferences. Please try again.");
    } finally {
      setIsLoading(false);
      isFetchingRef.current = false;
    }
  }, [hasMore, cursor]);

  const retry = useCallback(() => {
    setError(null);
    loadMore();
  }, [loadMore]);

  return { events, hasMore, isLoading, error, loadMore, retry };
}
