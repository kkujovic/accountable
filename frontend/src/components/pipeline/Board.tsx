import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { useMeta } from "../../api/meta";
import { useMoveDeal } from "../../api/pipeline";
import { todayPlain } from "../../lib/format";
import type { Deal, Pipeline, StageKey } from "../../lib/types";
import { DealForm } from "../forms/DealForm";
import { LostReasonDialog, type LostDeal } from "../forms/LostReasonDialog";
import { BoardColumn, columnId } from "./BoardColumn";
import { ColumnHeader } from "./ColumnHeader";
import { DealCard } from "./DealCard";

type Lists = Record<StageKey, number[]>;

const GRID = "grid grid-cols-[repeat(4,minmax(0,1fr))_repeat(2,minmax(0,0.9fr))] gap-3";

function matches(deal: Deal, needle: string): boolean {
  if (!needle) return true;
  return [deal.name, deal.organization_name, deal.main_contact_name].some((v) =>
    v?.toLowerCase().includes(needle),
  );
}

/**
 * Where a card dropped among the visible cards lands in the whole column, as the index
 * after removal (P3). With a search on, some cards are hidden; the card goes just before
 * the visible card it was dropped above, or just after the last visible one.
 */
export function indexInFullColumn(
  full: number[],
  visible: number[],
  position: number,
  dealId: number,
): number {
  const rest = full.filter((id) => id !== dealId);
  const shown = visible.filter((id) => id !== dealId);
  if (shown.length === 0) return 0;
  if (position < shown.length) return Math.max(0, rest.indexOf(shown[position]));
  return rest.indexOf(shown[shown.length - 1]) + 1;
}

/** The pipeline board (P1–P9): one DndContext, a sortable list per column. */
export function Board({ pipeline, search }: { pipeline: Pipeline; search: string }) {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const stages = meta?.stages ?? [];
  const move = useMoveDeal({ today: todayPlain(), stages });
  const [preview, setPreview] = useState<Lists | null>(null);
  const [dropped, setDropped] = useState(false);
  const [shownPipeline, setShownPipeline] = useState(pipeline);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [origin, setOrigin] = useState<{ stage: StageKey; index: number } | null>(null);
  const [lost, setLost] = useState<LostDeal | null>(null);
  const [adding, setAdding] = useState<StageKey | null>(null);

  const needle = search.trim().toLowerCase();
  const dealsById = useMemo(
    () => new Map(pipeline.columns.flatMap((c) => c.deals).map((d) => [d.id, d])),
    [pipeline],
  );
  const visibleLists = useMemo(() => {
    const lists = {} as Lists;
    for (const c of pipeline.columns)
      lists[c.stage] = c.deals.filter((d) => matches(d, needle)).map((d) => d.id);
    return lists;
  }, [pipeline, needle]);
  const lists = preview ?? visibleLists;

  // After a drop, the preview stays until the board in the cache changes (the optimistic
  // move), so the card never flickers back to where it came from. Adjusted during render, not
  // in an effect, so the new board is never drawn with the old preview.
  if (pipeline !== shownPipeline) {
    setShownPipeline(pipeline);
    if (dropped) {
      setPreview(null);
      setDropped(false);
    }
  }

  // Left and Right go to the next column, at the same place in the list where there is one.
  // dnd-kit's own getter picks the nearest card to the right, which can be in the same
  // column, so it is used only for Up and Down.
  // The keyboard sensor keeps the getter from the render where the drag began, so the getter
  // reads the lists from a ref.
  const listsRef = useRef(lists);
  useLayoutEffect(() => {
    listsRef.current = lists;
  });
  const stageOrder = pipeline.columns.map((c) => c.stage);
  const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
    const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
    if (step === 0) return sortableKeyboardCoordinates(event, args);
    event.preventDefault();
    const { active, droppableRects } = args.context;
    if (!active) return undefined;
    const current = listsRef.current;
    const from = stageOf(active.id, current);
    const to = from && stageOrder[stageOrder.indexOf(from) + step];
    if (!from || !to) return undefined;
    const target = current[to];
    const position = current[from].indexOf(active.id as number);
    if (target.length === 0) {
      const rect = droppableRects.get(columnId(to));
      return rect ? { x: rect.left, y: rect.top } : undefined;
    }
    const card = droppableRects.get(target[Math.min(position, target.length - 1)]);
    if (!card) return undefined;
    // Past the end of the target column: just below its last card.
    return position < target.length
      ? { x: card.left, y: card.top }
      : { x: card.left, y: card.bottom + 10 };
  };

  // The column is found by x alone (under the pointer, or under the middle of a card moved by
  // keyboard); the place in it is the nearest card. Collision by corners across the whole board
  // flips back and forth between neighbouring columns as a mouse drag changes their layout, and
  // passes over a tall empty column, whose far bottom corners lose to the next column's cards.
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const collisionDetection: CollisionDetection = (args) => {
    const x = args.pointerCoordinates?.x ?? args.collisionRect.left + args.collisionRect.width / 2;
    const stage = stageOrder.find((s) => {
      const rect = args.droppableRects.get(columnId(s));
      return rect && x >= rect.left && x <= rect.right;
    });
    // In the gap between two columns, stay where it was.
    if (!stage) return lastOver.current === null ? [] : [{ id: lastOver.current }];
    const ids = new Set<UniqueIdentifier>([columnId(stage), ...lists[stage]]);
    const hits = closestCorners({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => ids.has(c.id)),
    });
    lastOver.current = hits[0]?.id ?? null;
    return hits;
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  function stageOf(id: UniqueIdentifier, from: Lists): StageKey | null {
    if (typeof id === "string" && id.startsWith("column-"))
      return id.slice("column-".length) as StageKey;
    for (const [stage, ids] of Object.entries(from) as [StageKey, number[]][])
      if (ids.includes(id as number)) return stage;
    return null;
  }

  function onDragStart({ active }: DragStartEvent) {
    const id = active.id as number;
    const deal = dealsById.get(id)!;
    const column = pipeline.columns.find((c) => c.stage === deal.stage)!;
    lastOver.current = null;
    setActiveId(id);
    setOrigin({ stage: deal.stage, index: column.deals.findIndex((d) => d.id === id) });
    setPreview(visibleLists);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !preview) return;
    const from = stageOf(active.id, preview);
    const to = stageOf(over.id, preview);
    if (!from || !to || from === to) return;
    const target = preview[to];
    let at = target.length;
    if (typeof over.id === "number") {
      const overIndex = target.indexOf(over.id);
      const translated = active.rect.current.translated;
      const below = translated && translated.top > over.rect.top + over.rect.height / 2;
      at = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
    }
    setPreview({
      ...preview,
      [from]: preview[from].filter((id) => id !== active.id),
      [to]: [...target.slice(0, at), active.id as number, ...target.slice(at)],
    });
  }

  function reset() {
    setActiveId(null);
    setOrigin(null);
    setPreview(null);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!preview || !origin) return reset();
    const id = active.id as number;
    const stage = stageOf(id, preview);
    if (!stage || !over) return reset();

    let lists = preview;
    if (typeof over.id === "number" && stageOf(over.id, preview) === stage) {
      const ids = preview[stage];
      lists = { ...preview, [stage]: arrayMove(ids, ids.indexOf(id), ids.indexOf(over.id)) };
    }
    const fullColumn = pipeline.columns.find((c) => c.stage === stage)!.deals.map((d) => d.id);
    const index = indexInFullColumn(fullColumn, lists[stage], lists[stage].indexOf(id), id);

    setActiveId(null);
    setOrigin(null);
    if (stage === origin.stage && index === origin.index) return setPreview(null);

    setPreview(lists);
    setDropped(true);
    const deal = dealsById.get(id)!;
    // P4, Concern 8: the move happens first, then the reason is asked for. If the move
    // fails the deal isn't Lost, so the question goes away with the card.
    const losing = stage === "lost" && origin.stage !== "lost";
    move.mutate(
      { dealId: id, stage, index },
      {
        onError: () => {
          if (losing) setLost(null);
        },
      },
    );
    if (losing) setLost({ id, name: deal.name });
  }

  const labelOf = (stage: StageKey | null) =>
    pipeline.columns.find((c) => c.stage === stage)?.label ?? "";
  const nameOf = (id: UniqueIdentifier) => dealsById.get(id as number)?.name ?? "the deal";
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${labelOf(stageOf(over.id, lists))}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped in ${labelOf(stageOf(active.id, lists))}.`
        : `${nameOf(active.id)} put back.`,
    onDragCancel: ({ active }) =>
      `Moving ${nameOf(active.id)} was cancelled. It went back to where it was.`,
  };

  const active = activeId === null ? null : dealsById.get(activeId);
  const { boardRef, rowRef, fit } = useFitToWindow();

  return (
    <>
      <div ref={boardRef} className="overflow-x-auto pb-2" data-testid="board" style={fit}>
        <div className="min-w-[1128px]">
          <div className={`${GRID} mb-3.5`}>
            {pipeline.columns.map((c, i) => (
              <ColumnHeader key={c.stage} column={c} first={i === 0} />
            ))}
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={collisionDetection}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={reset}
            accessibility={{
              announcements,
              screenReaderInstructions: {
                draggable:
                  "To move a deal, press Space to pick it up, the arrow keys to move it, and Space again to drop it. Press Enter to open it.",
              },
            }}
          >
            <div ref={rowRef} className={`${GRID} items-start`}>
              {pipeline.columns.map((c, i) => (
                <BoardColumn
                  key={c.stage}
                  index={i}
                  stage={c.stage}
                  label={c.label}
                  isOpen={c.is_open}
                  deals={lists[c.stage].map((id) => dealsById.get(id)!).filter(Boolean)}
                  onAdd={() => setAdding(c.stage)}
                  onOpen={(d) => navigate(`/deals/${d.id}`)}
                />
              ))}
            </div>
            <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
              {active && (
                <div className="rotate-2 cursor-grabbing rounded-[14px] shadow-lift">
                  <DealCard deal={active} />
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </div>
      </div>
      <DealForm
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
        defaults={{ stage: adding ?? "new" }}
      />
      <LostReasonDialog deal={lost} onClose={() => setLost(null)} waiting={move.isPending} />
    </>
  );
}

/**
 * Concern 7: each column scrolls on its own, so the columns end at the bottom of the window
 * and the page itself doesn't scroll. The height left depends on what is above the board
 * (the header's summary, the fonts once loaded), so it is measured, not guessed.
 * Gives --board-rows-top (where the columns start, from the top of the page) and
 * --board-below (the main area's bottom padding, the board's own padding and its scrollbar).
 */
function useFitToWindow() {
  const boardRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState<{ top: number; below: number }>();

  useLayoutEffect(() => {
    const board = boardRef.current;
    const row = rowRef.current;
    if (!board || !row) return;
    const measure = () => {
      const main = board.closest("main");
      const top = Math.round(row.getBoundingClientRect().top + window.scrollY);
      const below = Math.ceil(
        parseFloat(getComputedStyle(board).paddingBottom) +
          (board.offsetHeight - board.clientHeight) +
          (main ? parseFloat(getComputedStyle(main).paddingBottom) : 0),
      );
      setSpace((old) => (old?.top === top && old.below === below ? old : { top, below }));
    };
    measure();
    void document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, []);

  const fit =
    space &&
    ({
      "--board-rows-top": `${space.top}px`,
      "--board-below": `${space.below}px`,
    } as CSSProperties);
  return { boardRef, rowRef, fit };
}
