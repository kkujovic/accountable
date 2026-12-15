import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { SearchResults } from "../lib/types";
import { keys } from "./keys";

/** How long after the last key the search is sent. */
export const SEARCH_DELAY_MS = 150;

/** The results with the search they answer, so the match is marked against the right text. */
export interface Answer {
  search: string;
  results: SearchResults;
}

function useSettled(value: string, delay: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/**
 * The top bar's search, sent 150 ms after the last key. Each search is its own query, so a
 * slow reply to an older one never replaces a newer one, and the last results stay on screen
 * until the next arrive (F7). Nothing is shown for an empty box.
 */
export function useSearch(text: string): Answer | undefined {
  const typed = text.trim();
  const search = useSettled(typed, SEARCH_DELAY_MS);
  const { data } = useQuery({
    queryKey: keys.search(search),
    queryFn: async (): Promise<Answer> => ({
      search,
      results: await api.get<SearchResults>(`/search?q=${encodeURIComponent(search)}`),
    }),
    enabled: search !== "",
    // Keep the last results while the next arrive, but not across an emptied box.
    placeholderData: (previous) => (search === "" ? undefined : previous),
    staleTime: 30_000,
  });
  return typed === "" ? undefined : data;
}
