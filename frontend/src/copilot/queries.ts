import { useQuery } from "@tanstack/react-query";

import { api } from "../lib/api";

/** A tool the model asked for, with its arguments as the text it wrote. */
export type Call = { id: string; name: string; arguments: string };

export type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; calls: Call[] }
  | { role: "tool"; call_id: string; text: string };

/** The model's words, which can be blank, and the tools it asks for. */
export type Reply = { text: string; calls: Call[] };

/** How a lookup or a card reads a record: GET, and nothing else. */
export type Read = <T>(path: string) => Promise<T>;

export function reader(signal?: AbortSignal): Read {
  return <T>(path: string) => api<T>(path, { signal });
}

export function sendConversation(messages: Message[], signal: AbortSignal) {
  return api<Reply>("/copilot/reply", { method: "POST", body: { messages }, signal });
}

/** Whether the backend has a key, asked once the panel opens, and each time it opens after that. */
export function useReadiness(open: boolean) {
  return useQuery({
    queryKey: ["copilot"],
    queryFn: () => api<{ ready: boolean }>("/copilot"),
    enabled: open,
    staleTime: 0,
  });
}
