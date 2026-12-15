// Renders a component with a query client seeded with fixtures, a router and a fake API.
import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { Toaster } from "sonner";
import { TEST_CONFIG } from "./fakeAuth";

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

type Reply = { status: number; body?: unknown } | undefined;

/**
 * Replaces fetch. GETs answer from `gets` by path; other requests go to `handle`, which
 * returns the reply (default 200 with the request body), or a promise of it to hold the
 * reply back. Every call is recorded.
 */
export function fakeApi(
  gets: Record<string, unknown>,
  handle: (call: Call) => Reply | Promise<Reply> = () => undefined,
) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = input.replace(/^\/api/, "");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const call = { method, path, body };
    calls.push(call);
    let reply: Reply;
    const answers: Record<string, unknown> = { "/config": TEST_CONFIG, ...gets };
    if (method === "GET")
      reply =
        path in answers
          ? { status: 200, body: answers[path] }
          : { status: 404, body: { detail: "Not found" } };
    else reply = (await handle(call)) ?? { status: 200, body: { id: 999, ...(body as object) } };
    return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? {}), {
      status: reply.status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, writes: () => calls.filter((c) => c.method !== "GET") };
}

let lastLocation = "";
function LocationProbe() {
  const loc = useLocation();
  useEffect(() => {
    lastLocation = `${loc.pathname}${loc.search}`;
  }, [loc]);
  return null;
}
/** The router's current path and query string. */
export const currentLocation = () => lastLocation;

export function renderWithApp(
  ui: ReactNode,
  { route = "/", seed = [] as [QueryKey, unknown][] } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  for (const [key, data] of seed) client.setQueryData(key, data);
  const result = render(
    <QueryClientProvider client={client}>
      <Tooltip.Provider>
        <MemoryRouter initialEntries={[route]}>
          {ui}
          <LocationProbe />
        </MemoryRouter>
      </Tooltip.Provider>
      <Toaster />
    </QueryClientProvider>,
  );
  return { client, ...result };
}
