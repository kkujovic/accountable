import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Meta } from "../lib/types";
import { keys } from "./keys";

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: () => api.get<Meta>("/meta"),
    staleTime: Infinity,
  });
}
