import { QueryClient, QueryObserver, type QueryKey } from "@tanstack/react-query";
import { keys, refreshAfterChange } from "./keys";

/** A client with queries a screen is showing; `fetches` counts each one's loads. */
function watching(client: QueryClient, queryKey: QueryKey) {
  const fetches = vi.fn(async () => "data");
  const unwatch = new QueryObserver(client, {
    queryKey,
    queryFn: fetches,
    staleTime: Infinity,
  }).subscribe(() => {});
  return { fetches, unwatch };
}

test("a change refreshes every shown query except the stage list and delete counts (H8)", async () => {
  const client = new QueryClient();
  const deals = watching(client, keys.deals);
  const dashboard = watching(client, keys.dashboard);
  const meta = watching(client, keys.meta);
  const impact = watching(client, keys.impact("deal", 1));
  await client.refetchQueries();
  const before = [deals, dashboard, meta, impact].map((q) => q.fetches.mock.calls.length);

  await refreshAfterChange(client);

  const after = [deals, dashboard, meta, impact].map((q) => q.fetches.mock.calls.length);
  expect(after.map((count, i) => count - before[i])).toEqual([1, 1, 0, 0]);
});

test("a deleted record is never fetched again", async () => {
  const client = new QueryClient();
  const onScreen = watching(client, keys.deal(1));
  client.setQueryData(keys.dealTimeline(1), []);
  client.setQueryData(keys.deal(2), "another deal");
  await client.refetchQueries({ queryKey: keys.deal(1), exact: true });
  const before = onScreen.fetches.mock.calls.length;

  await refreshAfterChange(client, [keys.deal(1)]);

  expect(onScreen.fetches).toHaveBeenCalledTimes(before);
  expect(client.getQueryData(keys.dealTimeline(1))).toBeUndefined();
  expect(client.getQueryData(keys.deal(2))).toBe("another deal");
  onScreen.unwatch();
});
