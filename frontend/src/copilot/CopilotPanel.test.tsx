import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, CONNECTION_MESSAGE } from "../lib/api";
import { queryDefaults } from "../lib/queryDefaults";
import { mockApi, startSignedIn, user } from "../test-utils";
import { TOO_LONG } from "./conversation";
import { Copilot, NO_KEY, QUESTIONS, SENT_WHERE } from "./CopilotPanel";
import type { Message, Reply } from "./queries";
import { answer, asks, call, crmRecords } from "./test-copilot";

type Answered = { status?: number; body: unknown };

const replies: Answered[] = [];
const reply = (next: Reply) => replies.push({ body: next });
const fails = (status: number, detail: string, fields?: object) => replies.push({ status, body: { detail, fields } });

function backend(routes: Record<string, unknown> = {}) {
  return mockApi({
    "GET /copilot": { ready: true },
    "POST /copilot/reply": () => replies.shift() ?? { body: answer("Done.") },
    ...routes,
  });
}

function Page() {
  const deals = useQuery({ queryKey: ["page"], queryFn: () => api<unknown>("/page") });
  return (
    <>
      <input aria-label="On the page" />
      {deals.isSuccess && <p>The page is read</p>}
    </>
  );
}

function open(routes: Record<string, unknown> = {}) {
  const calls = backend(routes);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: queryDefaults })}>
      <MemoryRouter>
        <Page />
        <Copilot stageChip={(stage) => <span>{stage}</span>} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return calls;
}

const clicks = () => user();
const trigger = () => screen.getByRole("button", { name: "Copilot" });
const panel = () => within(screen.getByRole("dialog", { name: "Copilot" }));
const closed = () => screen.queryByRole("dialog") === null;
const box = () => panel().getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
const sent = (calls: ReturnType<typeof open>) =>
  calls.filter((each) => each.path === "/copilot/reply").map((each) => (each.body as { messages: Message[] }).messages);

async function opened(routes: Record<string, unknown> = {}) {
  const calls = open(routes);
  const person = clicks();
  await person.click(trigger());
  return { calls, person };
}

beforeEach(() => {
  replies.length = 0;
  startSignedIn();
});

describe("opening and closing", () => {
  it("puts the cursor in the message box, and says whether it's open", async () => {
    open();
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().getAttribute("title")).toBe("Copilot");
    await clicks().click(trigger());
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(trigger().className).toContain("bg-sea-green");
    expect(document.activeElement).toBe(box());
    expect(panel().getByRole("heading", { name: "Copilot" })).toBeTruthy();
    expect(panel().getByText("The Copilot can make mistakes.")).toBeTruthy();
  });

  it("asks the backend nothing until it's opened", async () => {
    const calls = open();
    await clicks().click(screen.getByRole("textbox", { name: "On the page" }));
    expect(calls.filter((each) => each.path === "/copilot")).toEqual([]);
  });

  it.each([
    ["Close", async (person: ReturnType<typeof user>) => person.click(panel().getByRole("button", { name: "Close" }))],
    ["the button", async (person: ReturnType<typeof user>) => person.click(trigger())],
    ["Escape", async (person: ReturnType<typeof user>) => person.keyboard("{Escape}")],
  ])("closes with %s, puts focus back on the button and keeps the conversation", async (_how, close) => {
    reply(answer("Two are."));
    const { person } = await opened();
    await person.type(box(), "How many?{Enter}");
    await panel().findByText("Two are.");
    await close(person);
    expect(closed()).toBe(true);
    expect(document.activeElement).toBe(trigger());
    await person.click(trigger());
    expect(panel().getByText("Two are.")).toBeTruthy();
  });

  it("shows an answer that arrived while it was closed", async () => {
    let arrive!: () => void;
    const waiting = new Promise<void>((resolve) => (arrive = resolve));
    reply(answer("Arrived."));
    const { person } = await opened();
    const fetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.endsWith("/copilot/reply")) await waiting;
      return fetch(url, init);
    });
    await person.type(box(), "Slow{Enter}");
    await person.click(panel().getByRole("button", { name: "Close" }));
    arrive();
    await person.click(trigger());
    expect(await panel().findByText("Arrived.")).toBeTruthy();
  });

  it("stays open when the page is clicked, and leaves Escape to the page when the focus is there", async () => {
    const { person } = await opened();
    await person.click(screen.getByRole("textbox", { name: "On the page" }));
    expect(closed()).toBe(false);
    await person.keyboard("{Escape}");
    expect(closed()).toBe(false);
  });

  it("doesn't take an Escape from the page, whose search box it may be clearing", async () => {
    await opened();
    const kept = fireEvent.keyDown(screen.getByRole("textbox", { name: "On the page" }), { key: "Escape" });
    expect(kept).toBe(true);
    expect(closed()).toBe(false);
  });

  it("lets Tab leave it for the page, rather than keeping the focus inside", async () => {
    const { person } = await opened();
    panel().getByRole("button", { name: "Close" }).focus();
    await person.tab({ shift: true });
    expect(document.activeElement).toBe(trigger());
  });
});

describe("an empty conversation", () => {
  it("offers three questions, and says where the text goes", async () => {
    const { calls, person } = await opened();
    expect(panel().getByText(SENT_WHERE)).toBeTruthy();
    expect(panel().queryByRole("button", { name: "New conversation" })).toBeNull();
    expect(QUESTIONS).toEqual([
      "Which deals are closing this month?",
      "Which invoices are overdue?",
      "Which follow-ups are overdue?",
    ]);
    await person.click(panel().getByRole("button", { name: "Which invoices are overdue?" }));
    expect(sent(calls)).toEqual([[{ role: "user", text: "Which invoices are overdue?" }]]);
    expect(document.activeElement).toBe(box());
  });

  it("comes back with New conversation", async () => {
    const { person } = await opened();
    await person.type(box(), "Hello{Enter}");
    await panel().findByText("Done.");
    await person.click(panel().getByRole("button", { name: "New conversation" }));
    expect(panel().queryByText("Hello")).toBeNull();
    expect(panel().getByText(SENT_WHERE)).toBeTruthy();
    expect(document.activeElement).toBe(box());
  });
});

describe("the message box", () => {
  it("sends with Enter and breaks the line with Shift+Enter, without the spaces at the ends", async () => {
    const { calls, person } = await opened();
    await person.type(box(), "  One{Shift>}{Enter}{/Shift}two  {Enter}");
    expect(sent(calls)[0]).toEqual([{ role: "user", text: "One\ntwo" }]);
    expect(box().value).toBe("");
  });

  it("sends with Send, and nothing when it's blank", async () => {
    const { calls, person } = await opened();
    const send = panel().getByRole<HTMLButtonElement>("button", { name: "Send" });
    await person.type(box(), "   {Enter}");
    expect(send.disabled).toBe(true);
    expect(sent(calls)).toEqual([]);
    await person.type(box(), "Hi");
    await person.click(send);
    expect(sent(calls)).toHaveLength(1);
  });

  it("holds 2,000 characters, with the placeholder", async () => {
    await opened();
    expect(box().maxLength).toBe(2000);
    expect(box().placeholder).toBe("Ask about Accountable");
  });

  it("can be typed in but not sent while the Copilot works, and Stop ends the work", async () => {
    const { calls, person } = await opened();
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    await person.type(box(), "Slow{Enter}");
    expect(panel().getByText("Working on it")).toBeTruthy();
    expect(panel().queryByRole("button", { name: "Send" })).toBeNull();
    await person.type(box(), "Next{Enter}");
    expect(box().value).toBe("Next");
    await person.click(panel().getByRole("button", { name: "Stop" }));
    expect(panel().queryByText("Working on it")).toBeNull();
    expect(panel().getByRole("button", { name: "Send" })).toBeTruthy();
    expect(document.activeElement).toBe(box());
    expect(sent(calls)).toEqual([]);
  });
});

describe("the conversation", () => {
  it("is read out as it arrives, with each lookup's line", async () => {
    reply(asks(call("list_deals", {})));
    reply(answer("None."));
    const { person } = await opened({ "GET /deals": [] });
    await person.type(box(), "Deals?{Enter}");
    const log = within(panel().getByRole("log", { name: "Conversation" }));
    expect(await log.findByText("None.")).toBeTruthy();
    expect(log.getByText("Looked up deals, 0 found")).toBeTruthy();
  });

  it("shows HTML, an image, a link and Markdown as text, with the line breaks kept (Z23)", async () => {
    reply(answer('## Heading\n<b>bold</b> <img src="http://x/y.png">\n[link](http://evil) ![i](http://x) **strong**'));
    const { person } = await opened();
    await person.type(box(), "Show me{Enter}");
    const shown = await panel().findByText(/Heading/);
    expect(shown.textContent).toBe(
      'Heading\n<b>bold</b> <img src="http://x/y.png">\n[link](http://evil) ![i](http://x) strong',
    );
    expect(shown.className).toContain("whitespace-pre-wrap");
    expect(shown.children).toHaveLength(0);
    expect(panel().queryByRole("link")).toBeNull();
    expect(panel().queryByRole("img")).toBeNull();
  });

  it("saves a confirmed card, and everything on screen is read again", async () => {
    const records = crmRecords();
    reply(asks(call("edit_deal", { id: 1, stage: "negotiation" })));
    reply(answer("Moved."));
    const { calls, person } = await opened({
      "GET /page": {},
      "GET /deals/1": records["/deals/1"],
      "GET /meta": records["/meta"],
      "PATCH /deals/1": { id: 1 },
    });
    const pageReads = () => calls.filter((each) => each.path === "/page").length;
    await person.type(box(), "Move it{Enter}");
    const confirm = await panel().findByRole("button", { name: "Confirm" });
    expect(document.activeElement).toBe(box());
    expect(calls.filter((each) => each.method === "PATCH")).toEqual([]);
    expect(pageReads()).toBe(1);
    await person.dblClick(confirm);
    expect(await panel().findByText("Moved.")).toBeTruthy();
    expect(panel().getByText("Saved.")).toBeTruthy();
    expect(calls.filter((each) => each.method === "PATCH")).toEqual([
      { method: "PATCH", path: "/deals/1", body: { stage: "negotiation" } },
    ]);
    expect(pageReads()).toBe(2);
  });
});

describe("what's wrong with OpenRouter", () => {
  it.each([
    "OpenRouter refused the key. Check OPENROUTER_API_KEY in the app's settings.",
    "OpenRouter's limit has been reached. Wait a minute and try again. Free models also have a daily limit.",
  ])("comes after the message, with Try again, which sends it again: %s", async (words) => {
    fails(503, words);
    reply(answer("Now it works."));
    const { calls, person } = await opened();
    await person.type(box(), "Hello{Enter}");
    expect(await panel().findByText(words)).toBeTruthy();
    await person.click(panel().getByRole("button", { name: "Try again" }));
    expect(await panel().findByText("Now it works.")).toBeTruthy();
    expect(sent(calls)[1].at(-1)).toEqual({ role: "user", text: "Hello" });
    expect(panel().getByText(words)).toBeTruthy();
    expect(panel().queryByRole("button", { name: "Try again" })).toBeNull();
    expect(document.activeElement).toBe(box());
  });

  it("says a conversation is too long, with nothing to try again", async () => {
    fails(422, "Check the form.", { messages: TOO_LONG });
    const { person } = await opened();
    await person.type(box(), "Hello{Enter}");
    expect(await panel().findByText(TOO_LONG)).toBeTruthy();
    expect(panel().queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("says the usual message when Accountable itself can't be reached", async () => {
    const { person } = await opened();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    await person.type(box(), "Hello{Enter}");
    expect(await panel().findByText(CONNECTION_MESSAGE)).toBeTruthy();
    expect(panel().getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("is a missing key as soon as the panel opens, with the box off", async () => {
    const { person } = await opened({ "GET /copilot": { ready: false } });
    expect(await panel().findByText(NO_KEY)).toBeTruthy();
    expect(box().disabled).toBe(true);
    expect(panel().getByRole<HTMLButtonElement>("button", { name: "Send" }).disabled).toBe(true);
    expect(panel().queryByRole("button", { name: QUESTIONS[0] })).toBeNull();
    expect(document.activeElement).toBe(panel().getByRole("button", { name: "Close" }));
    await person.keyboard("{Escape}");
    expect(closed()).toBe(true);
  });
});
