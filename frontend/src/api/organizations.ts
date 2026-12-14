import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type {
  Organization,
  OrganizationDetail,
  OrganizationImpact,
  OrganizationListItem,
} from "../lib/types";
import { keys, refreshAfterChange } from "./keys";

export interface OrganizationInput {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export function useOrganizations() {
  return useQuery({
    queryKey: keys.organizations,
    queryFn: () => api.get<OrganizationListItem[]>("/organizations"),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useSaveOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: OrganizationInput }) =>
      id
        ? api.patch<Organization>(`/organizations/${id}`, input)
        : api.post<Organization>("/organizations", input),
    onSuccess: () => refreshAfterChange(client),
  });
}

export const organizationImpact = (id: number) =>
  api.get<OrganizationImpact>(`/organizations/${id}/delete-impact`);

export function useDeleteOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/organizations/${id}`),
    onSuccess: (_d, id) => refreshAfterChange(client, [keys.organization(id)]),
  });
}
