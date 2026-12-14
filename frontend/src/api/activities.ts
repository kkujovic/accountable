import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Activity, ActivityType } from "../lib/types";
import { refreshAfterChange } from "./keys";

export interface ActivityInput {
  type: ActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
}

export function useSaveActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<ActivityInput> }) =>
      id
        ? api.patch<Activity>(`/activities/${id}`, input)
        : api.post<Activity>("/activities", input),
    onSuccess: () => refreshAfterChange(client),
  });
}

export function useDeleteActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/activities/${id}`),
    onSuccess: () => refreshAfterChange(client),
  });
}
