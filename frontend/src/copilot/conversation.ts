/**
 * The conversation and its rounds (Z3, Z17, Z19, Z25, Z26): ask the model, do what it asks, tell it
 * what came of that, and go round again until it answers. No React, and every call out is passed in.
 */

import { ApiError } from "../lib/api";
import type { Card, Drawn, Outcome } from "./changes";
import type { LookupResult } from "./lookups";
import type { Call, Message, Reply } from "./queries";
import { checkCall, type ChangeRequest, type LookupRequest } from "./tools";

/** The most requests one message can take, and how many of the person's messages go with a request. */
export const MAX_REQUESTS = 8;
export const MESSAGES_SENT = 10;

export const TOO_MANY_STEPS = "That took too many steps. Try asking for less at once.";
export const TOO_LONG = "This conversation is too long. Start a new one.";
export const CHANGED_SINCE = "This has changed since. Check the new values.";

export type CardStatus = "waiting" | "saving" | "saved" | "cancelled" | "refused" | "dropped";

export type CardEntry = {
  kind: "card";
  id: number;
  card: Card;
  status: CardStatus;
  /** The saved record's id. */
  savedId?: number;
  /** Why it was refused or dropped, or what to know before confirming again. */
  note?: string;
};

export type Entry =
  | { kind: "message"; id: number; text: string }
  | { kind: "answer"; id: number; text: string }
  | { kind: "lookup"; id: number; line: string }
  | { kind: "problem"; id: number; text: string; retry: boolean }
  | CardEntry;

type NewEntry = Entry extends infer Each ? (Each extends Entry ? Omit<Each, "id"> : never) : never;

/** `busy` while the Copilot works, which isn't while a card waits for the person. */
export type State = { entries: Entry[]; busy: boolean };

export type Dependencies = {
  reply: (messages: Message[], signal: AbortSignal) => Promise<Reply>;
  lookUp: (request: LookupRequest, signal: AbortSignal) => Promise<LookupResult>;
  drawCard: (request: ChangeRequest, signal: AbortSignal) => Promise<Drawn>;
  /** Takes no signal, so Stop can't cut a save off. */
  confirm: (card: Card) => Promise<Outcome>;
};

/** Takes Markdown's marks for bold and headings out, since an answer is shown as plain text (Z23). */
export function plain(text: string) {
  return text
    .replace(/^ {0,3}#{1,6}[ \t]+/gm, "")
    .replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "$1")
    .replace(/__(?=\S)([^\n]*?\S)__/g, "$1")
    .trim();
}

/** How a card ended, in words for the model. */
function ending({ card, status, savedId, note }: CardEntry) {
  if (status === "cancelled") return "The person cancelled it, so nothing was saved.";
  if (status === "refused") return `Accountable refused it, so nothing was saved: ${note}`;
  if (status === "dropped") return `It wasn't saved. ${note}`;
  if (status !== "saved") return "The person confirmed it, and it's still being saved.";
  const added = card.id === null ? ` The new ${card.kind}'s id is ${savedId}.` : "";
  return `The person confirmed it, and it was saved.${added}`;
}

/** The last few messages before this one, each with its answer and how its cards ended. No lookups. */
function earlier(entries: Entry[]): Message[] {
  const turns: { text: string; said: string[] }[] = [];
  for (const entry of entries) {
    if (entry.kind === "message") turns.push({ text: entry.text, said: [] });
    if (entry.kind === "answer") turns.at(-1)?.said.push(entry.text);
    if (entry.kind === "card") {
      turns.at(-1)?.said.push(`(Accountable: ${entry.card.title} ${entry.card.name}. ${ending(entry)})`);
    }
  }
  return turns.slice(1 - MESSAGES_SENT).flatMap(({ text, said }): Message[] => {
    const asked: Message = { role: "user", text };
    return said.length === 0 ? [asked] : [asked, { role: "assistant", text: said.join("\n"), calls: [] }];
  });
}

/** What a card becomes once confirm has answered. `left` when the conversation moved on meanwhile. */
function settled(outcome: Outcome, left: boolean): Partial<CardEntry> {
  if (outcome.kind === "saved") return { status: "saved", savedId: outcome.id };
  if (outcome.kind === "changed") {
    return left ? { status: "cancelled" } : { status: "waiting", card: outcome.card, note: CHANGED_SINCE };
  }
  const status = outcome.kind === "unsent" ? (left ? "dropped" : "waiting") : outcome.kind;
  return { status, note: outcome.message };
}

export class Conversation {
  private state: State = { entries: [], busy: false };
  private readonly listeners = new Set<() => void>();
  private nextId = 1;
  /** The message being worked on. It's aborted when that's left, so nothing of it shows afterwards. */
  private run = new AbortController();

  constructor(private readonly dependencies: Dependencies) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  snapshot = () => this.state;

  /** Sends a message, cancelling any card still waiting. Not while the Copilot works (Z3, Z17). */
  send = async (text: string) => {
    if (this.state.busy) return;
    const run = this.leave();
    const messages: Message[] = [...earlier(this.state.entries), { role: "user", text }];
    this.add({ kind: "message", text });
    this.set({ busy: true });
    try {
      await this.rounds(messages, run.signal);
    } catch (error) {
      if (run.signal.aborted) return;
      if (!(error instanceof ApiError)) throw error;
      const tooLong = error.kind === "fields";
      this.add({ kind: "problem", text: tooLong ? TOO_LONG : error.message, retry: !tooLong });
    } finally {
      if (this.run === run) this.set({ busy: false });
    }
  };

  stop = () => {
    this.leave();
  };

  clear = () => {
    this.leave();
    this.set({ entries: [] });
  };

  cancel = (id: number) => {
    if (this.card(id)?.status === "waiting") this.update(id, { status: "cancelled", note: undefined });
  };

  /** Saves what a waiting card shows. Once only, however often it's asked (Z15). */
  confirm = async (id: number) => {
    const entry = this.card(id);
    if (entry?.status !== "waiting") return;
    const run = this.run;
    this.update(id, { status: "saving", note: undefined });
    const outcome = await this.dependencies.confirm(entry.card);
    this.update(id, settled(outcome, this.run !== run));
  };

  private leave() {
    this.run.abort();
    this.run = new AbortController();
    const entries = this.state.entries.map((entry) =>
      entry.kind === "card" && entry.status === "waiting"
        ? { ...entry, status: "cancelled" as const, note: undefined }
        : entry,
    );
    this.set({ entries, busy: false });
    return this.run;
  }

  private async rounds(messages: Message[], signal: AbortSignal) {
    for (let request = 1; ; request += 1) {
      const reply = await this.dependencies.reply(messages, signal);
      if (signal.aborted) return;
      const text = plain(reply.text);
      if (text) this.add({ kind: "answer", text });
      if (reply.calls.length === 0) return;
      // There'd be no request left to say what came of them.
      if (request === MAX_REQUESTS) {
        this.add({ kind: "problem", text: TOO_MANY_STEPS, retry: false });
        return;
      }
      const results = await this.use(reply.calls, signal);
      if (signal.aborted) return;
      messages.push({ role: "assistant", text: reply.text, calls: reply.calls }, ...results);
    }
  }

  /** What came of each call, once every card among them is settled (Z19). */
  private async use(calls: Call[], signal: AbortSignal): Promise<Message[]> {
    const results: (string | number)[] = [];
    for (const call of calls) {
      results.push(await this.useOne(call, signal));
      if (signal.aborted) return [];
    }
    const cards = results.filter((result) => typeof result === "number");
    if (cards.length > 0) {
      this.set({ busy: false });
      await this.allSettled(cards, signal);
      if (signal.aborted) return [];
      this.set({ busy: true });
    }
    return results.map((result, index) => ({
      role: "tool",
      call_id: calls[index].id,
      text: typeof result === "string" ? result : ending(this.card(result)!),
    }));
  }

  /** A call's result as text, or the id of the card it put up. */
  private async useOne(call: Call, signal: AbortSignal): Promise<string | number> {
    const checked = checkCall(call);
    if ("problem" in checked) return checked.problem;
    if (checked.kind === "lookup") {
      const { line, text } = await this.dependencies.lookUp(checked.request, signal);
      if (!signal.aborted) this.add({ kind: "lookup", line });
      return text;
    }
    const drawn = await this.dependencies.drawCard(checked.request, signal);
    if ("reason" in drawn) return drawn.reason;
    return signal.aborted ? "" : this.add({ kind: "card", card: drawn.card, status: "waiting" });
  }

  private allSettled(ids: number[], signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      const check = () => {
        const open = ids.some((id) => ["waiting", "saving"].includes(this.card(id)?.status ?? ""));
        if (open && !signal.aborted) return;
        unsubscribe();
        signal.removeEventListener("abort", check);
        resolve();
      };
      const unsubscribe = this.subscribe(check);
      signal.addEventListener("abort", check);
      check();
    });
  }

  private card(id: number) {
    return this.state.entries.find((entry): entry is CardEntry => entry.kind === "card" && entry.id === id);
  }

  private add(entry: NewEntry) {
    const id = this.nextId++;
    this.set({ entries: [...this.state.entries, { ...entry, id } as Entry] });
    return id;
  }

  private update(id: number, change: Partial<CardEntry>) {
    const entries = this.state.entries.map((entry) =>
      entry.id === id && entry.kind === "card" ? { ...entry, ...change } : entry,
    );
    this.set({ entries });
  }

  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
