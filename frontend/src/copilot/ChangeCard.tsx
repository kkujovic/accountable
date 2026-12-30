import { CircleAlert } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Link } from "react-router";

import type { Stage } from "../crm/queries";
import type { Card, Cell } from "./changes";
import type { CardEntry } from "./conversation";

/** Draws a stage as the app's chip, which App.tsx hands in, since the chip is the CRM's. */
export type StageChipFor = (stage: Stage) => ReactNode;

const SETTLED: Partial<Record<CardEntry["status"], string>> = {
  saved: "Saved.",
  cancelled: "Cancelled. Nothing was saved.",
};

/** In ink beside a Raspberry icon, because Raspberry text on the page color is too faint in light mode. */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 flex-none text-raspberry" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Value({ cell, stageChip }: { cell: Cell | null; stageChip: StageChipFor }) {
  if (cell === null) return <span className="text-muted">None</span>;
  if (cell.stage) return stageChip(cell.stage);
  return <span className={cell.figure ? "num" : "whitespace-pre-wrap"}>{cell.text}</span>;
}

const CELL = "py-1 pr-2 align-top break-words last:pr-0";

function Changes({ card, stageChip }: { card: Card; stageChip: StageChipFor }) {
  const adds = card.id === null;
  const columns = adds ? ["Field", "Value"] : ["Field", "Now", "After"];
  return (
    <table className="mt-2 w-full table-fixed text-left text-[13px] leading-[18px]">
      <thead>
        <tr>
          {columns.map((column, place) => (
            <th key={column} scope="col" className={`${CELL} font-semibold text-muted ${place === 0 ? "w-[30%]" : ""}`}>
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {card.rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" className={`${CELL} font-medium`}>
              {row.label}
            </th>
            {!adds && (
              <td className={CELL}>
                <Value cell={row.now} stageChip={stageChip} />
              </td>
            )}
            <td className={CELL}>
              <Value cell={row.after} stageChip={stageChip} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Props = {
  entry: CardEntry;
  stageChip: StageChipFor;
  onConfirm: () => void;
  onCancel: () => void;
};

/** One change waiting for the person, and then how it ended (Z13 to Z18). */
export function ChangeCard({ entry, stageChip, onConfirm, onCancel }: Props) {
  const { card, status, note } = entry;
  const self = useRef<HTMLElement>(null);
  const open = status === "waiting" || status === "saving";

  /** The buttons go once the card is settled, so focus moves to the card first, keeping the person's place. */
  function settle(how: () => void) {
    self.current?.focus();
    how();
  }

  return (
    <article ref={self} tabIndex={-1} aria-label={`${card.title} ${card.name}`} className="rounded-card bg-page p-3">
      <p className="text-[13px] leading-[18px] font-semibold text-muted">{card.title}</p>
      <p className="font-semibold break-words">
        {card.href ? (
          <Link to={card.href} className="link">
            {card.name}
          </Link>
        ) : (
          card.name
        )}
      </p>
      <Changes card={card} stageChip={stageChip} />
      {card.also.map((effect) => (
        <p key={effect} className="mt-1">
          {effect}
        </p>
      ))}
      {note && (
        <div className="mt-2">
          <Alert>{note}</Alert>
        </div>
      )}
      {open ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={status === "saving"}
            onClick={() => settle(onConfirm)}
          >
            Confirm
          </button>
          <button
            type="button"
            className="btn bg-raised"
            disabled={status === "saving"}
            onClick={() => settle(onCancel)}
          >
            Cancel
          </button>
        </div>
      ) : (
        SETTLED[status] && <p className="mt-2 text-muted">{SETTLED[status]}</p>
      )}
    </article>
  );
}
