import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import type { KeyboardEvent } from "react";
import { money } from "../../lib/format";
import type { Deal, StageKey } from "../../lib/types";
import { DealCard } from "./DealCard";

export const columnId = (stage: StageKey) => `column-${stage}`;

export function BoardColumn({
  stage,
  label,
  isOpen,
  deals,
  index,
  onAdd,
  onOpen,
}: {
  stage: StageKey;
  label: string;
  isOpen: boolean;
  deals: Deal[];
  index: number;
  onAdd: () => void;
  onOpen: (deal: Deal) => void;
}) {
  const { setNodeRef } = useDroppable({ id: columnId(stage), data: { stage } });
  return (
    <div className="flex h-[calc(100dvh-var(--board-rows-top,330px)-var(--board-below,48px))] min-h-[300px] min-w-0 flex-col">
      {isOpen && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Add deal to ${label}`}
          className="mb-2.5 flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-panel/60 text-[13px] font-medium text-ink-muted transition-colors hover:bg-panel hover:text-ink"
        >
          <Plus size={14} aria-hidden="true" />
          Add deal
        </button>
      )}
      <SortableContext
        id={columnId(stage)}
        items={deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        {/* No scrollbar, as in mockup C: an always-on one takes 11px from the narrow Won and Lost
            cards. The column still scrolls by wheel, trackpad and keyboard focus, and the card cut
            off at the bottom shows there is more. */}
        <ul
          ref={setNodeRef}
          aria-label={`${label} deals`}
          data-stage-index={index}
          className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-[14px] pb-6 [scrollbar-width:none]"
        >
          {deals.map((deal) => (
            <SortableCard key={deal.id} deal={deal} onOpen={onOpen} />
          ))}
        </ul>
      </SortableContext>
    </div>
  );
}

function SortableCard({ deal, onOpen }: { deal: Deal; onOpen: (deal: Deal) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id, data: { stage: deal.stage } });
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onOpen(deal);
      return;
    }
    listeners?.onKeyDown?.(e);
  };
  return (
    <li
      ref={setNodeRef}
      data-deal-id={deal.id}
      className="relative shrink-0"
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {/* The button is inside the list item, so a column is still a list to screen readers. */}
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onClick={() => onOpen(deal)}
        aria-label={`${deal.name}, ${deal.organization_name ?? "no organization"}, ${money(deal.value_cents)}${deal.is_late ? ", late" : ""}`}
        className="cursor-grab touch-none rounded-[14px] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-cerulean)] active:cursor-grabbing"
      >
        {/* While dragged, the card leaves a Cerulean outlined gap where it will land. */}
        <div className={isDragging ? "invisible" : undefined}>
          <DealCard deal={deal} />
        </div>
        {isDragging && (
          <div
            className="absolute inset-0 rounded-[14px] bg-cerulean/[0.06] shadow-[inset_0_0_0_2px_var(--color-cerulean)]"
            aria-hidden="true"
          />
        )}
      </div>
    </li>
  );
}
