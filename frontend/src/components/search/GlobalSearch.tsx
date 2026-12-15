// The top bar's search: organizations, contacts and deals from any page (F1-F7).
import { Command } from "cmdk";
import { Building2, Handshake, Search, User, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { useMeta } from "../../api/meta";
import { useSearch, type Answer } from "../../api/search";
import { stageLabel } from "../../lib/stages";
import { plural } from "../../lib/format";
import type { StageKey } from "../../lib/types";
import { StageDot } from "../ui/StageDot";
import { highlight } from "./highlight";

const PLACEHOLDER = "Search organizations, contacts and deals";

interface Hit {
  key: string;
  to: string;
  name: string;
  detail: string | null;
  stage?: StageKey;
}

interface Group {
  heading: string;
  icon: LucideIcon;
  hits: Hit[];
}

function groupsOf({ results }: Answer): Group[] {
  return [
    {
      heading: "Organizations",
      icon: Building2,
      hits: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        to: `/organizations/${o.id}`,
        name: o.name,
        detail: o.industry,
      })),
    },
    {
      heading: "Contacts",
      icon: User,
      hits: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        to: `/contacts/${c.id}`,
        name: c.name,
        detail: c.organization_name,
      })),
    },
    {
      heading: "Deals",
      icon: Handshake,
      hits: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        to: `/deals/${d.id}`,
        name: d.name,
        detail: d.organization_name,
        stage: d.stage,
      })),
    },
  ].filter((group) => group.hits.length > 0);
}

function Name({ name, search }: { name: string; search: string }) {
  return (
    <span className="block truncate text-[14px] text-ink">
      {highlight(name, search).map((part, i) =>
        part.match ? (
          <span key={i} className="font-semibold">
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </span>
  );
}

function Detail({ hit }: { hit: Hit }) {
  const { data: meta } = useMeta();
  if (!hit.stage) {
    return hit.detail ? (
      <span className="block truncate text-[12px] text-ink-muted">{hit.detail}</span>
    ) : null;
  }
  return (
    <span className="block truncate text-[12px] text-ink-muted">
      {hit.detail && <>{hit.detail} · </>}
      <StageDot stage={hit.stage} />
      {stageLabel(meta, hit.stage)}
    </span>
  );
}

/** What the live region says once results are on screen (F6). */
function announcement(answer: Answer | undefined, count: number): string {
  if (!answer) return "";
  return count === 0 ? `No matches for "${answer.search}"` : plural(count, "result");
}

export function GlobalSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState("");
  const answer = useSearch(text);
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const groups = answer ? groupsOf(answer) : [];
  const firstKey = groups[0]?.hits[0]?.key ?? "";
  const count = groups.reduce((n, g) => n + g.hits.length, 0);
  const isOpen = open && answer !== undefined;

  // New results highlight the first one, so typing then Enter opens it (F5). Adjusted during
  // render, so Enter never acts on a result that has gone.
  const [lastAnswer, setLastAnswer] = useState(answer);
  if (answer !== lastAnswer) {
    setLastAnswer(answer);
    setHighlighted(firstKey);
  }

  // cmdk always marks its input as expanded; say whether the list is open (F6).
  useLayoutEffect(() => {
    inputRef.current?.setAttribute("aria-expanded", String(isOpen));
  });

  // A click anywhere else closes the list (F5).
  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function openHit(hit: Hit) {
    setText("");
    setOpen(false);
    void navigate(hit.to);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      // The first Escape closes the list, the second clears the box (F5).
      event.preventDefault();
      if (isOpen) setOpen(false);
      else setText("");
    } else if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
    }
  }

  return (
    <div ref={rootRef} className="relative w-[400px] max-w-full">
      <Command
        shouldFilter={false}
        loop
        value={highlighted}
        onValueChange={setHighlighted}
        label={PLACEHOLDER}
      >
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Command.Input
            ref={inputRef}
            value={text}
            onValueChange={(value) => {
              setText(value);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            onFocus={() => setOpen(true)}
            placeholder={PLACEHOLDER}
            className="h-10 w-full rounded-full bg-panel pr-4 pl-10 text-[14px] text-ink outline-none placeholder:text-ink-muted focus-visible:shadow-[inset_0_0_0_2px_var(--color-cerulean)]"
          />
        </div>
        <div
          hidden={!isOpen}
          className="absolute top-full left-0 z-40 mt-2 w-full min-w-[440px] overflow-hidden rounded-[14px] bg-panel shadow-pop"
        >
          <Command.List label="Search results" className="max-h-[480px] overflow-y-auto p-1.5">
            {answer && count === 0 && (
              <p className="px-3 py-4 text-[14px] text-ink-muted">
                No matches for &ldquo;{answer.search}&rdquo;
              </p>
            )}
            {groups.map((group) => (
              <Command.Group key={group.heading} heading={group.heading} className={groupClass}>
                {group.hits.map((hit) => (
                  <Command.Item
                    key={hit.key}
                    value={hit.key}
                    onSelect={() => openHit(hit)}
                    className="flex cursor-pointer items-center gap-3 rounded-[10px] px-2.5 py-2 data-[selected=true]:bg-soft"
                  >
                    <group.icon size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="min-w-0">
                      <Name name={hit.name} search={answer?.search ?? ""} />
                      <Detail hit={hit} />
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
          </Command.List>
        </div>
      </Command>
      <p role="status" className="sr-only">
        {isOpen ? announcement(answer, count) : ""}
      </p>
    </div>
  );
}

const groupClass =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-ink-muted [&_[cmdk-group-heading]]:uppercase";
