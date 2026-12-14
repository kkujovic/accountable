import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type {
  ContactDetail,
  ContactImpact,
  ContactListItem,
  ContactStatus,
  StatusCounts,
  TimelineEntry,
} from "../lib/types";
import { keys, refreshAfterChange } from "./keys";

export interface ContactInput {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export function useContacts() {
  return useQuery({
    queryKey: keys.contacts,
    queryFn: () => api.get<ContactListItem[]>("/contacts"),
  });
}

export function useContactCounts() {
  return useQuery({
    queryKey: keys.contactCounts,
    queryFn: () => api.get<StatusCounts>("/contacts/status-counts"),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });
}

export function useContactTimeline(id: number) {
  return useQuery({
    queryKey: keys.contactTimeline(id),
    queryFn: () => api.get<TimelineEntry[]>(`/contacts/${id}/timeline`),
  });
}

export function useSaveContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ContactInput }) =>
      id
        ? api.patch<ContactListItem>(`/contacts/${id}`, input)
        : api.post<ContactListItem>("/contacts", input),
    onSuccess: () => refreshAfterChange(client),
  });
}

export const contactImpact = (id: number) =>
  api.get<ContactImpact>(`/contacts/${id}/delete-impact`);

export function useDeleteContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/contacts/${id}`),
    onSuccess: (_d, id) => refreshAfterChange(client, [keys.contact(id)]),
  });
}
