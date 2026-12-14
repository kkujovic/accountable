import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../lib/api";
import type { Deal, Pipeline, StageKey } from "../lib/types";
import { applyMove } from "../components/pipeline/boardState";
import { keys, refreshAfterChange } from "./keys";

export function usePipeline() {
  return useQuery({ queryKey: keys.pipeline, queryFn: () => api.get<Pipeline>("/pipeline") });
}

export interface MoveInput {
  dealId: number;
  stage: StageKey;
  index: number;
}

/**
 * Move a card (P3, P6): update the cached board at once, then save. On failure, put the
 * snapshot back and say so. Either way, refetch everything the move affects.
 */
export function useMoveDeal(context: { today: string; stages: import("../lib/types").Stage[] }) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ dealId, stage, index }: MoveInput) =>
      api.post<Deal>(`/deals/${dealId}/move`, { stage, index }),
    onMutate: async (move) => {
      await client.cancelQueries({ queryKey: keys.pipeline });
      const snapshot = client.getQueryData<Pipeline>(keys.pipeline);
      if (snapshot) client.setQueryData(keys.pipeline, applyMove(snapshot, move, context));
      return { snapshot };
    },
    onError: (_error, _move, ctx) => {
      if (ctx?.snapshot) client.setQueryData(keys.pipeline, ctx.snapshot);
      toast.error("The move wasn't saved, so the card went back.");
    },
    onSettled: () => refreshAfterChange(client),
  });
}
