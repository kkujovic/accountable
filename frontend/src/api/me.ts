import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Me } from "../lib/types";
import { keys } from "./keys";

/** The signed-in person, for the user menu (U9). */
export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api.get<Me>("/me"), staleTime: Infinity });
}
