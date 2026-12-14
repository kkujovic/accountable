import { api, ApiError } from "./api";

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

test("requests go under /api with a JSON body", async () => {
  const fetchMock = answer(200, '{"id":1}');

  await expect(api.patch("/deals/1", { name: "Renewal" })).resolves.toEqual({ id: 1 });

  expect(fetchMock).toHaveBeenCalledWith("/api/deals/1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: '{"name":"Renewal"}',
  });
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
