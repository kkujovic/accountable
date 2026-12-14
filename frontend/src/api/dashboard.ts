import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Dashboard } from "../lib/types";
import { keys } from "./keys";

export function useDashboard() {
  // Always fresh when the user comes back to it (H8).
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>("/dashboard"),
    refetchOnMount: "always",
  });
}
