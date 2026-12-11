import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Summary } from "../lib/types";
import { keys } from "./keys";

export function useSummary() {
  return useQuery({ queryKey: keys.summary, queryFn: () => api.get<Summary>("/summary") });
}
