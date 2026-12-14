import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Deal, DealDetail, DealImpact, StageKey, TimelineEntry } from "../lib/types";
import { keys, refreshAfterChange } from "./keys";

export interface DealInput {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: StageKey;
  value_cents: number;
  probability: number;
  close_date: string;
  lost_reason: string | null;
}

export function useDeals() {
  return useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });
}

export function useDealTimeline(id: number) {
  return useQuery({
    queryKey: keys.dealTimeline(id),
    queryFn: () => api.get<TimelineEntry[]>(`/deals/${id}/timeline`),
  });
}

export function useSaveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<DealInput> }) =>
      id ? api.patch<Deal>(`/deals/${id}`, input) : api.post<Deal>("/deals", input),
    onSuccess: () => refreshAfterChange(client),
  });
}

export const dealImpact = (id: number) => api.get<DealImpact>(`/deals/${id}/delete-impact`);

export function useDeleteDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/deals/${id}`),
    onSuccess: (_d, id) => refreshAfterChange(client, [keys.deal(id)]),
  });
}
