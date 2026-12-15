// Query keys, and the one rule for refreshing after a change (H8).
import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const keys = {
  meta: ["meta"] as const,
  me: ["me"] as const,
  summary: ["summary"] as const,
  dashboard: ["dashboard"] as const,
  pipeline: ["pipeline"] as const,
  organizations: ["organizations", "list"] as const,
  organization: (id: number) => ["organizations", "detail", id] as const,
  contacts: ["contacts", "list"] as const,
  contactCounts: ["contacts", "counts"] as const,
  contact: (id: number) => ["contacts", "detail", id] as const,
  contactTimeline: (id: number) => ["contacts", "detail", id, "timeline"] as const,
  deals: ["deals", "list"] as const,
  deal: (id: number) => ["deals", "detail", id] as const,
  dealTimeline: (id: number) => ["deals", "detail", id, "timeline"] as const,
  impact: (kind: string, id: number) => ["impact", kind, id] as const,
  search: (q: string) => ["search", q] as const,
};

function startsWith(key: QueryKey, prefix: QueryKey): boolean {
  return prefix.every((part, i) => key[i] === part);
}

/**
 * Refresh every query a change could affect. Most screens show figures built from
 * several records, so refreshing everything is the safe rule, and cheap at this size.
 * `gone` names records that no longer exist: their queries are never refetched, so a
 * deleted record never causes a 404 (Risk 5). Ones nothing shows are dropped at once; one
 * still on screen (the record page that deleted it, about to navigate away) is left to be
 * garbage-collected, since dropping it would make that page fetch it again.
 */
export async function refreshAfterChange(
  client: QueryClient,
  gone: QueryKey[] = [],
): Promise<void> {
  const cache = client.getQueryCache();
  for (const prefix of gone) {
    for (const query of cache.findAll({ queryKey: prefix })) {
      if (query.getObserversCount() === 0) cache.remove(query);
    }
  }
  await client.invalidateQueries({
    predicate: (q) =>
      q.queryKey[0] !== "meta" &&
      q.queryKey[0] !== "me" &&
      q.queryKey[0] !== "impact" &&
      !gone.some((p) => startsWith(q.queryKey, p)),
  });
}
