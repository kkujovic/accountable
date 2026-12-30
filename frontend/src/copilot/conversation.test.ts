import { describe, expect, it, vi } from "vitest";

import { ApiError, CONNECTION_MESSAGE } from "../lib/api";
import type { Card, Drawn, Outcome } from "./changes";
import {
  CHANGED_SINCE,
  Conversation,
  plain,
  TOO_LONG,
  TOO_MANY_STEPS,
  type CardEntry,
  type Dependencies,
  type Entry,
} from "./conversation";
import type { Message, Reply } from "./queries";
import { answer, asks, call } from "./test-copilot";
import type { ChangeRequest } from "./tools";

/** A promise, and what settles it, for a reply or a save that's still on its way. */
function held<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function cardFor({ name, fields }: ChangeRequest): Card {
  const id = "id" in fields ? fields.id : null;
  const title = name.startsWith("add") ? "Add deal" : "Edit deal";
  const named = `Deal ${id ?? "new"}`;
  return {
    request: { name, fields } as ChangeRequest,
    title,
    kind: "deal",
    id,
    name: named,
    href: null,
    rows: [],
    also: [],
    body: {},
  };
}

/** A conversation whose model gives these replies in turn, keeping what each request held. */
function start(...replies: (Reply | Promise<Reply> | Error)[]) {
  const sent: Message[][] = [];
  const signals: AbortSignal[] = [];
  const dependencies = {
    reply: vi.fn<Dependencies["reply"]>(async (messages, signal) => {
      sent.push(structuredClone(messages));
      signals.push(signal);
      const next = replies.shift() ?? answer("Done.");
      if (next instanceof Error) throw next;
      return next;
    }),
    lookUp: vi.fn<Dependencies["lookUp"]>(async (request) => ({
      line: `Looked up ${request.name}`,
      text: `Records from ${request.name}`,
    })),
    drawCard: vi.fn<Dependencies["drawCard"]>(async (request) => ({ card: cardFor(request) })),
    confirm: vi.fn<Dependencies["confirm"]>(async () => ({ kind: "saved", id: 12 })),
  };
  const conversation = new Conversation(dependencies);
  const entries = () => conversation.snapshot().entries;
  const cards = () => entries().filter((entry): entry is CardEntry => entry.kind === "card");
  const shown = () => entries().map(said);
  const cardsShown = async (count: number) => vi.waitFor(() => expect(cards()).toHaveLength(count));
  return { conversation, dependencies, sent, signals, entries, cards, shown, cardsShown };
}

function said(entry: Entry) {
  if (entry.kind === "card") return `card ${entry.card.name}: ${entry.status}`;
  if (entry.kind === "lookup") return entry.line;
  return `${entry.kind}: ${entry.text}`;
}

const moves = (...ids: number[]) => asks(...ids.map((id) => call("edit_deal", { id, stage: "won" }, `move-${id}`)));
const results = (messages: Message[]) => messages.filter((message) => message.role === "tool").map((m) => m.text);

describe("an answer", () => {
  it("follows the message it answers", async () => {
    const { conversation, sent, shown } = start(answer("Two are."));
    await conversation.send("Which are late?");
    expect(shown()).toEqual(["message: Which are late?", "answer: Two are."]);
    expect(sent).toEqual([[{ role: "user", text: "Which are late?" }]]);
    expect(conversation.snapshot().busy).toBe(false);
  });

  it("is busy until it arrives, and takes no other message meanwhile", async () => {
    const reply = held<Reply>();
    const { conversation, sent, shown } = start(reply.promise);
    const sending = conversation.send("First");
    expect(conversation.snapshot().busy).toBe(true);
    await conversation.send("Second");
    reply.resolve(answer("Here."));
    await sending;
    expect(sent).toHaveLength(1);
    expect(shown()).toEqual(["message: First", "answer: Here."]);
  });

  it.each([
    ["## Deals\nTwo are **late**, __both__ big.", "Deals\nTwo are late, both big."],
    ["a ** b ** c", "a ** b ** c"],
    ["<b>bold</b> ![x](y)", "<b>bold</b> ![x](y)"],
  ])("has Markdown's bold and heading marks taken out of %j", (text, expected) => {
    expect(plain(text)).toBe(expected);
  });
});

describe("lookups", () => {
  it("run, show a line each, and go back to the model with the answer's words following", async () => {
    const calls = [call("list_deals", {}, "a"), call("get_money", {}, "b")];
    const { conversation, sent, shown } = start({ text: "Looking.", calls }, answer("Two."));
    await conversation.send("How are we doing?");
    expect(shown()).toEqual([
      "message: How are we doing?",
      "answer: Looking.",
      "Looked up list_deals",
      "Looked up get_money",
      "answer: Two.",
    ]);
    expect(sent[1]).toEqual([
      { role: "user", text: "How are we doing?" },
      { role: "assistant", text: "Looking.", calls },
      { role: "tool", call_id: "a", text: "Records from list_deals" },
      { role: "tool", call_id: "b", text: "Records from get_money" },
    ]);
  });

  it("tell the model what's wrong with a tool that isn't there, and run nothing", async () => {
    const { conversation, dependencies, sent } = start(asks(call("delete_deal", { id: 1 })));
    await conversation.send("Delete it");
    expect(results(sent[1])[0]).toContain("There's no tool called delete_deal");
    expect(dependencies.lookUp).not.toHaveBeenCalled();
    expect(dependencies.drawCard).not.toHaveBeenCalled();
  });
});

describe("cards", () => {
  it("wait, can be settled in any order, and then the model hears how each ended", async () => {
    const { conversation, dependencies, sent, cards, shown, cardsShown } = start(moves(1, 2, 3), answer("Two moved."));
    const sending = conversation.send("Move them");
    await cardsShown(3);
    expect(conversation.snapshot().busy).toBe(false);
    const [first, second, third] = cards();
    await conversation.confirm(third.id);
    conversation.cancel(second.id);
    expect(sent).toHaveLength(1);
    await conversation.confirm(first.id);
    await sending;
    expect(dependencies.confirm).toHaveBeenCalledTimes(2);
    expect(results(sent[1])).toEqual([
      "The person confirmed it, and it was saved.",
      "The person cancelled it, so nothing was saved.",
      "The person confirmed it, and it was saved.",
    ]);
    expect(shown().slice(1)).toEqual([
      "card Deal 1: saved",
      "card Deal 2: cancelled",
      "card Deal 3: saved",
      "answer: Two moved.",
    ]);
  });

  it("tell the model a new record's id, so it can add to it", async () => {
    const { conversation, sent, cards, cardsShown } = start(asks(call("add_organization", { name: "Acme" })));
    const sending = conversation.send("Add Acme");
    await cardsShown(1);
    await conversation.confirm(cards()[0].id);
    await sending;
    expect(results(sent[1])).toEqual(["The person confirmed it, and it was saved. The new deal's id is 12."]);
  });

  it("put no card up when there's nothing to change, and tell the model why", async () => {
    const { conversation, dependencies, sent, cards } = start(moves(1));
    dependencies.drawCard.mockResolvedValue({ reason: "It's already won." });
    await conversation.send("Win it");
    expect(cards()).toEqual([]);
    expect(results(sent[1])).toEqual(["It's already won."]);
  });

  it("save once however often Confirm is pressed", async () => {
    const save = held<Outcome>();
    const { conversation, dependencies, cards, cardsShown } = start(moves(1));
    dependencies.confirm.mockReturnValue(save.promise);
    const sending = conversation.send("Win it");
    await cardsShown(1);
    const { id } = cards()[0];
    const first = conversation.confirm(id);
    void conversation.confirm(id);
    conversation.cancel(id);
    expect(cards()[0].status).toBe("saving");
    save.resolve({ kind: "saved", id: 1 });
    await Promise.all([first, sending]);
    expect(dependencies.confirm).toHaveBeenCalledTimes(1);
    expect(cards()[0].status).toBe("saved");
  });

  it.each<[string, Outcome, string]>([
    ["refused", { kind: "refused", message: "Choose a main contact" }, "refused it, so nothing was saved: Choose"],
    ["dropped", { kind: "dropped", message: "This deal no longer exists" }, "It wasn't saved. This deal no longer"],
  ])("are finished when %s, and the model is told why", async (status, outcome, told) => {
    const { conversation, dependencies, sent, cards, cardsShown } = start(moves(1));
    dependencies.confirm.mockResolvedValue(outcome);
    const sending = conversation.send("Win it");
    await cardsShown(1);
    await conversation.confirm(cards()[0].id);
    await sending;
    expect(cards()[0]).toMatchObject({ status, note: "message" in outcome ? outcome.message : "" });
    expect(results(sent[1])[0]).toContain(told);
  });

  it("ask again with the new values when the record has changed since", async () => {
    const { conversation, dependencies, sent, cards, cardsShown } = start(moves(1));
    const fresh = { ...cardFor({ name: "edit_deal", fields: { id: 1 } }), name: "Renamed" };
    dependencies.confirm.mockResolvedValueOnce({ kind: "changed", card: fresh });
    const sending = conversation.send("Win it");
    await cardsShown(1);
    await conversation.confirm(cards()[0].id);
    expect(cards()[0]).toMatchObject({ status: "waiting", note: CHANGED_SINCE, card: { name: "Renamed" } });
    await conversation.confirm(cards()[0].id);
    await sending;
    expect(dependencies.confirm).toHaveBeenLastCalledWith(fresh);
    expect(sent).toHaveLength(2);
  });

  it("keep their buttons when the save may not have arrived", async () => {
    const { conversation, dependencies, sent, cards, cardsShown } = start(moves(1));
    dependencies.confirm.mockResolvedValue({ kind: "unsent", message: CONNECTION_MESSAGE });
    void conversation.send("Win it");
    await cardsShown(1);
    await conversation.confirm(cards()[0].id);
    expect(cards()[0]).toMatchObject({ status: "waiting", note: CONNECTION_MESSAGE });
    expect(sent).toHaveLength(1);
  });
});

describe("leaving a card", () => {
  it.each<[string, (conversation: Conversation) => unknown]>([
    ["another message", (conversation) => conversation.send("Never mind")],
    ["Stop", (conversation) => conversation.stop()],
  ])("by %s cancels every card waiting, and the model isn't asked to carry on with it", async (_how, leave) => {
    const { conversation, dependencies, sent, cards, cardsShown } = start(moves(1, 2));
    const sending = conversation.send("Win both");
    await cardsShown(2);
    await leave(conversation);
    await sending;
    expect(cards().map((card) => card.status)).toEqual(["cancelled", "cancelled"]);
    await conversation.confirm(cards()[0].id);
    expect(dependencies.confirm).not.toHaveBeenCalled();
    expect(sent.every((messages) => results(messages).length === 0)).toBe(true);
  });

  it("by New conversation empties it", async () => {
    const { conversation, entries, cardsShown } = start(moves(1));
    const sending = conversation.send("Win it");
    await cardsShown(1);
    conversation.clear();
    await sending;
    expect(entries()).toEqual([]);
    expect(conversation.snapshot().busy).toBe(false);
  });

  it.each<[Outcome, string, string | undefined]>([
    [{ kind: "saved", id: 1 }, "saved", undefined],
    [{ kind: "changed", card: {} as Card }, "cancelled", undefined],
    [{ kind: "unsent", message: CONNECTION_MESSAGE }, "dropped", CONNECTION_MESSAGE],
  ])("after Confirm doesn't stop the save: %o", async (outcome, status, note) => {
    const save = held<Outcome>();
    const { conversation, dependencies, cards, cardsShown } = start(moves(1));
    dependencies.confirm.mockReturnValue(save.promise);
    const sending = conversation.send("Win it");
    await cardsShown(1);
    const confirming = conversation.confirm(cards()[0].id);
    conversation.stop();
    save.resolve(outcome);
    await Promise.all([confirming, sending]);
    expect(cards()[0].status).toBe(status);
    expect(cards()[0].note).toBe(note);
  });
});

describe("Stop", () => {
  it("aborts the request, and shows nothing that arrives afterwards", async () => {
    const reply = held<Reply>();
    const { conversation, signals, shown } = start(reply.promise);
    const sending = conversation.send("Slow one");
    conversation.stop();
    expect(signals[0].aborted).toBe(true);
    expect(conversation.snapshot().busy).toBe(false);
    reply.resolve(answer("Too late."));
    await sending;
    expect(shown()).toEqual(["message: Slow one"]);
  });

  it("drops a lookup and a card that are still on their way, and a failure", async () => {
    const lookup = held<{ line: string; text: string }>();
    const drawn = held<Drawn>();
    const { conversation, dependencies, shown } = start(asks(call("get_money")), moves(1));
    dependencies.lookUp.mockReturnValue(lookup.promise);
    const first = conversation.send("Money?");
    await vi.waitFor(() => expect(dependencies.lookUp).toHaveBeenCalled());
    conversation.stop();
    lookup.resolve({ line: "Looked up money", text: "" });
    await first;
    dependencies.drawCard.mockReturnValue(drawn.promise);
    const second = conversation.send("Win it");
    await vi.waitFor(() => expect(dependencies.drawCard).toHaveBeenCalled());
    conversation.stop();
    drawn.resolve({ card: cardFor({ name: "edit_deal", fields: { id: 1 } }) });
    await second;
    dependencies.reply.mockImplementationOnce(async (_messages, signal) => {
      conversation.stop();
      expect(signal.aborted).toBe(true);
      throw new DOMException("aborted", "AbortError");
    });
    await conversation.send("Again");
    expect(shown()).toEqual(["message: Money?", "message: Win it", "message: Again"]);
  });
});

describe("the limit", () => {
  it("is 8 requests, after which it stops and says so, using nothing more", async () => {
    const { conversation, dependencies, sent, shown } = start(
      ...Array.from({ length: 9 }, () => asks(call("get_money"))),
    );
    await conversation.send("Loop");
    expect(sent).toHaveLength(8);
    expect(dependencies.lookUp).toHaveBeenCalledTimes(7);
    expect(shown().at(-1)).toBe(`problem: ${TOO_MANY_STEPS}`);
    expect(conversation.snapshot().busy).toBe(false);
  });

  it("lets an answer be the eighth", async () => {
    const asked = Array.from({ length: 7 }, () => asks(call("get_money")));
    const { conversation, shown } = start(...asked, answer("Done."));
    await conversation.send("Loop");
    expect(shown().at(-1)).toBe("answer: Done.");
  });
});

describe("what goes wrong", () => {
  it.each<[ApiError, string, boolean]>([
    [new ApiError("server", "OpenRouter's limit has been reached."), "OpenRouter's limit has been reached.", true],
    [new ApiError("connection", CONNECTION_MESSAGE), CONNECTION_MESSAGE, true],
    [new ApiError("fields", "Check the form.", { messages: TOO_LONG }), TOO_LONG, false],
  ])("is said after the message, with Try again where that could help: %s", async (error, text, retry) => {
    const { conversation, entries } = start(error);
    await conversation.send("Hello");
    expect(entries().at(-1)).toMatchObject({ kind: "problem", text, retry });
    expect(conversation.snapshot().busy).toBe(false);
  });

  it("isn't swallowed when it's the app's own mistake", async () => {
    const { conversation } = start(new TypeError("a bug"));
    await expect(conversation.send("Hello")).rejects.toThrow("a bug");
    expect(conversation.snapshot().busy).toBe(false);
  });
});

describe("what goes with a later message", () => {
  it("is each earlier message's words and how its cards ended, and none of its lookups", async () => {
    const { conversation, sent, cards, cardsShown } = start(
      asks(call("get_money")),
      moves(1),
      answer("Moved."),
      answer("You're welcome."),
    );
    const sending = conversation.send("Win the renewal");
    await cardsShown(1);
    await conversation.confirm(cards()[0].id);
    await sending;
    await conversation.send("Thanks");
    expect(sent.at(-1)).toEqual([
      { role: "user", text: "Win the renewal" },
      {
        role: "assistant",
        text: "(Accountable: Edit deal Deal 1. The person confirmed it, and it was saved.)\nMoved.",
        calls: [],
      },
      { role: "user", text: "Thanks" },
    ]);
  });

  it("is the last 10 messages of the person's, this one included", async () => {
    const { conversation, sent } = start();
    for (let number = 1; number <= 12; number += 1) await conversation.send(`Message ${number}`);
    const asked = sent.at(-1)!.filter((message) => message.role === "user");
    expect(asked.map((message) => message.text)).toEqual(Array.from({ length: 10 }, (_, i) => `Message ${i + 3}`));
  });

  it("takes in a message that got no answer", async () => {
    const { conversation, sent } = start(new ApiError("server", "No."));
    await conversation.send("Hello");
    await conversation.send("Hello");
    expect(sent[1]).toEqual([
      { role: "user", text: "Hello" },
      { role: "user", text: "Hello" },
    ]);
  });
});
