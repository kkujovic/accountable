import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import { createPortal } from "react-dom";

import { todayIso } from "../lib/dates";
import { Alert, ChangeCard, type StageChipFor } from "./ChangeCard";
import { confirm, drawCard } from "./changes";
import { Conversation, type Entry, type State } from "./conversation";
import { CopilotButton } from "./CopilotButton";
import { lookUp } from "./lookups";
import { reader, sendConversation, useReadiness } from "./queries";

/** The most characters in a message (Z3). */
export const LONGEST_MESSAGE = 2000;

export const NO_KEY =
  "The Copilot needs an OpenRouter key. Add OPENROUTER_API_KEY to the app's settings and restart it.";
export const SENT_WHERE =
  "Your messages, and the records the Copilot looks up, are sent to OpenRouter and the model's provider.";
export const QUESTIONS = [
  "Which deals are closing this month?",
  "Which invoices are overdue?",
  "Which follow-ups are overdue?",
];

/** The conversation, kept for as long as the person is signed in (Z2). */
function useConversation() {
  const client = useQueryClient();
  const [conversation] = useState(() => {
    const context = (signal?: AbortSignal) => ({ today: todayIso(), now: new Date(), read: reader(signal) });
    return new Conversation({
      reply: sendConversation,
      lookUp: (request, signal) => lookUp(request, todayIso(), reader(signal)),
      drawCard: (request, signal) => drawCard(request, context(signal)),
      confirm: async (card) => {
        const outcome = await confirm(card, context());
        // So the page behind the panel shows what was saved (Z15).
        if (outcome.kind === "saved") void client.invalidateQueries();
        return outcome;
      },
    });
  });
  // Signing out stops whatever is on its way, and cancels any card waiting (Z17).
  useEffect(() => () => conversation.clear(), [conversation]);
  const state = useSyncExternalStore(conversation.subscribe, conversation.snapshot);
  return { conversation, state };
}

/** Keeps the newest entry in view, unless the person has scrolled up to read. */
function useFollowNewest({ entries, busy }: State) {
  const area = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    const box = area.current;
    if (box && (following.current || entries.at(-1)?.kind === "message")) box.scrollTop = box.scrollHeight;
  }, [entries, busy]);

  function onScroll() {
    const box = area.current!;
    following.current = box.scrollHeight - box.scrollTop - box.clientHeight < 16;
  }

  return { ref: area, onScroll };
}

type TranscriptProps = {
  state: State;
  ready: boolean;
  conversation: Conversation;
  stageChip: StageChipFor;
  onSend: (text: string) => void;
};

function EmptyConversation({ onSend }: { onSend: (text: string) => void }) {
  return (
    <div className="flex flex-col items-start gap-2">
      {QUESTIONS.map((question) => (
        <button
          key={question}
          type="button"
          className="rounded-card bg-page px-3 py-2 text-left font-medium"
          onClick={() => onSend(question)}
        >
          {question}
        </button>
      ))}
      <p className="mt-2 text-[13px] leading-[18px] text-muted">{SENT_WHERE}</p>
    </div>
  );
}

const LABEL = "text-[13px] leading-[18px] text-muted";

type EntryProps = Pick<TranscriptProps, "conversation" | "stageChip"> & { entry: Entry; onRetry?: () => void };

/** One entry. An answer is a text node with its line breaks kept, never HTML or Markdown (Z23). */
function TranscriptEntry({ entry, conversation, stageChip, onRetry }: EntryProps) {
  if (entry.kind === "message") {
    return (
      <p className="max-w-[85%] self-end rounded-card bg-page px-3 py-2 break-words whitespace-pre-wrap">
        {entry.text}
      </p>
    );
  }
  if (entry.kind === "answer") return <p className="break-words whitespace-pre-wrap">{entry.text}</p>;
  if (entry.kind === "lookup") return <p className={LABEL}>{entry.line}</p>;
  if (entry.kind === "card") {
    return (
      <ChangeCard
        entry={entry}
        stageChip={stageChip}
        onConfirm={() => void conversation.confirm(entry.id)}
        onCancel={() => conversation.cancel(entry.id)}
      />
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <Alert>{entry.text}</Alert>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** The last thing the person sent, for Try again. */
function lastMessage(entries: Entry[]) {
  return entries.findLast((entry) => entry.kind === "message")?.text;
}

/** The conversation, read out by screen readers as it arrives. */
function Transcript({ state, ready, conversation, stageChip, onSend }: TranscriptProps) {
  const follow = useFollowNewest(state);
  const { entries, busy } = state;
  const last = entries.at(-1);
  const failed = last?.kind === "problem" && last.retry ? last : undefined;

  return (
    <div
      {...follow}
      role="log"
      aria-label="Conversation"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
    >
      {entries.length === 0 && ready && <EmptyConversation onSend={onSend} />}
      {entries.map((entry) => (
        <TranscriptEntry
          key={entry.id}
          entry={entry}
          conversation={conversation}
          stageChip={stageChip}
          onRetry={entry === failed ? () => onSend(lastMessage(entries)!) : undefined}
        />
      ))}
      {busy && <p className={LABEL}>Working on it</p>}
      {!ready && <Alert>{NO_KEY}</Alert>}
    </div>
  );
}

/** Closes on an Escape pressed inside the panel. One pressed anywhere else never gets here, so it stays the page's. */
function useEscape(onEscape: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const inside = panel.current!;
    const pressed = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    inside.addEventListener("keydown", pressed);
    return () => inside.removeEventListener("keydown", pressed);
  }, [onEscape]);
  return panel;
}

/** What the panel asks of the message box. */
type Focusable = { focus: () => void };

type MessageBoxProps = {
  draft: string;
  onDraft: (text: string) => void;
  busy: boolean;
  ready: boolean;
  /** Lets the panel put the cursor in the box. */
  ref: Ref<Focusable>;
  onSend: (text: string) => void;
  onStop: () => void;
};

function MessageBox({ draft, onDraft, busy, ready, ref, onSend, onStop }: MessageBoxProps) {
  const box = useRef<HTMLTextAreaElement>(null);
  const text = draft.trim();
  useImperativeHandle(ref, () => ({ focus: () => box.current?.focus() }), []);

  // It grows with what's typed, up to the five lines its class allows.
  useLayoutEffect(() => {
    const input = box.current!;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [draft]);

  function send() {
    if (busy || !ready || !text) return;
    onDraft("");
    onSend(text);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent) {
    // Enter while an input method is composing picks a word, and sends nothing.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <div className="px-4 pb-3">
      <form onSubmit={submit} className="flex items-end gap-2">
        <textarea
          ref={box}
          rows={1}
          aria-label="Message"
          placeholder="Ask about Accountable"
          maxLength={LONGEST_MESSAGE}
          disabled={!ready}
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          onKeyDown={onKeyDown}
          className="input max-h-[118px] min-h-[38px] resize-none!"
        />
        {busy ? (
          <button type="button" className="btn btn-secondary" onClick={onStop}>
            Stop
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={!ready || !text}>
            Send
          </button>
        )}
      </form>
      <p className={`mt-1.5 ${LABEL}`}>The Copilot can make mistakes.</p>
    </div>
  );
}

type PanelProps = {
  id: string;
  stageChip: StageChipFor;
  conversation: Conversation;
  state: State;
  draft: string;
  onDraft: (text: string) => void;
  onClose: () => void;
};

/**
 * A dialog that leaves the page in use (Z1). It's not Radix's, which keeps Tab inside it and takes every
 * Escape from the page, even one pressed to clear a search box.
 */
function Panel({ id, stageChip, conversation, state, draft, onDraft, onClose }: PanelProps) {
  const readiness = useReadiness(true);
  const ready = readiness.data?.ready !== false;
  const title = useId();
  const box = useRef<Focusable>(null);
  const close = useRef<HTMLButtonElement>(null);
  const panel = useEscape(onClose);

  useEffect(() => box.current?.focus(), []);
  // With no key the box is off and can't hold the focus, which would leave Escape doing nothing.
  useEffect(() => {
    if (!ready) close.current?.focus();
  }, [ready]);

  /** Whatever was pressed may be gone once this has happened, so the cursor goes back to the box. */
  function back(act: () => unknown) {
    act();
    box.current?.focus();
  }

  const send = (text: string) => back(() => void conversation.send(text));

  return (
    <div
      ref={panel}
      id={id}
      role="dialog"
      aria-labelledby={title}
      // Below the app's dialogs, which open over it.
      className="fixed top-20 right-5 bottom-5 z-30 flex w-[400px] animate-fade-in flex-col rounded-panel bg-raised shadow-(--shadow-popover)"
    >
      <div className="flex h-12 flex-none items-center gap-2 pr-2 pl-4">
        <h2 id={title} className="mr-auto">
          Copilot
        </h2>
        {state.entries.length > 0 && (
          <button
            type="button"
            className="h-8 rounded-control px-2 text-[13px] font-semibold hover:bg-page"
            onClick={() => back(conversation.clear)}
          >
            New conversation
          </button>
        )}
        <button ref={close} type="button" aria-label="Close" className="icon-btn hover:bg-page" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <Transcript state={state} ready={ready} conversation={conversation} stageChip={stageChip} onSend={send} />
      <MessageBox
        draft={draft}
        onDraft={onDraft}
        busy={state.busy}
        ready={ready}
        ref={box}
        onSend={send}
        onStop={() => back(conversation.stop)}
      />
    </div>
  );
}

/** The Copilot's button and panel (Z1). */
export function Copilot({ stageChip }: { stageChip: StageChipFor }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { conversation, state } = useConversation();
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <>
      <CopilotButton
        ref={button}
        open={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      />
      {open &&
        createPortal(
          <Panel
            id={id}
            stageChip={stageChip}
            conversation={conversation}
            state={state}
            draft={draft}
            onDraft={setDraft}
            onClose={close}
          />,
          document.body,
        )}
    </>
  );
}
