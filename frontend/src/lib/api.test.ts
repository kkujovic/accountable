import { TEST_CONFIG, TEST_TOKEN, installFakeAuth } from "../test/fakeAuth";
import { api, ApiError, localDate } from "./api";
import { onRefused, startAuth } from "./auth";

function answer(status: number, body: string | null) {
  const fetchMock = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function failure(request: Promise<unknown>): Promise<ApiError> {
  const error = await request.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

test("requests go under /api with a JSON body and the local date", async () => {
  const fetchMock = answer(200, '{"id":1}');

  await expect(api.patch("/deals/1", { name: "Renewal" })).resolves.toEqual({ id: 1 });

  expect(fetchMock).toHaveBeenCalledWith("/api/deals/1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "X-Local-Date": localDate() },
    body: '{"name":"Renewal"}',
  });
});

function sentHeaders(fetchMock: ReturnType<typeof answer>): Record<string, string> {
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return init.headers as Record<string, string>;
}

async function signedIn() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(TEST_CONFIG), { status: 200 })),
  );
  await startAuth();
}

test("every request sends the token once someone is signed in (U5)", async () => {
  await signedIn();
  const fetchMock = answer(200, "[]");

  await api.get("/deals");

  const headers = sentHeaders(fetchMock);
  expect(headers.Authorization).toBe(`Bearer ${TEST_TOKEN}`);
  expect(headers["X-Local-Date"]).toBe(localDate());
});

test("no token is sent when no one is signed in", async () => {
  installFakeAuth({ signedIn: false });
  await signedIn();
  const fetchMock = answer(200, "[]");

  await api.get("/deals");

  const headers = sentHeaders(fetchMock);
  expect(headers.Authorization).toBeUndefined();
});

test("a 401 calls the refused handler and still throws (U3)", async () => {
  const refused = vi.fn();
  const stop = onRefused(refused);
  answer(401, '{"detail":"Sign in to continue"}');

  const error = await failure(api.get("/deals"));

  expect(error.status).toBe(401);
  expect(refused).toHaveBeenCalledTimes(1);
  stop();
});

test("other refusals don't sign anyone out", async () => {
  const refused = vi.fn();
  const stop = onRefused(refused);
  answer(403, "{}");

  await failure(api.get("/deals"));

  expect(refused).not.toHaveBeenCalled();
  stop();
});

test("the local date is the browser's own, not UTC's", () => {
  expect(localDate(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
});

test("a post with nothing to say sends an empty object", async () => {
  const fetchMock = answer(200, "{}");

  await api.post("/test/reset");

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/test/reset",
    expect.objectContaining({ body: "{}" }),
  );
});

test("an empty reply to a delete is fine", async () => {
  answer(204, null);

  await expect(api.delete("/deals/1")).resolves.toBeUndefined();
});

test("the server's field errors are given by field, without Pydantic's prefix (G5)", async () => {
  answer(
    422,
    JSON.stringify({
      detail: [
        { loc: ["body", "name"], msg: "Value error, Give the deal a name" },
        { loc: ["body", "name"], msg: "A second complaint" },
        { loc: ["body", "close_date"], msg: "Not a date" },
        { loc: ["body", 0], msg: "Ignored" },
      ],
    }),
  );

  const error = await failure(api.post("/deals", {}));

  expect(error.status).toBe(422);
  expect(error.fieldErrors).toEqual({ name: "Give the deal a name", close_date: "Not a date" });
});

test.each([
  [409, '{"detail":"That name is taken"}', "That name is taken"],
  [422, '{"detail":[]}', "The request was refused"],
  [400, "{}", "The request was refused"],
  [502, "<html>Bad gateway</html>", "Something went wrong on the server"],
])("a %i reply of %s reads as %s", async (status, body, message) => {
  answer(status, body);

  const error = await failure(api.get("/deals"));

  expect(error.message).toBe(message);
  expect(error.status).toBe(status);
});

test("an unreachable server says so", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );

  const error = await failure(api.get("/deals"));

  expect(error.status).toBe(0);
  expect(error.message).toMatch(/Can't reach/);
});
