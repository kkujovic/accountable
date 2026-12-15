import type { ReactNode } from "react";
import { Link } from "react-router";
import { ApiError } from "../../lib/api";
import { plainDate, toPlainDate } from "../../lib/format";
import type { People, Person } from "../../lib/types";
import { Panel, PanelHeader } from "../ui/Panel";
import { PersonBadge } from "../ui/PersonBadge";

/** A record's people and times: what "Added by" and "Last changed by" show (U8). */
export type RecordHistory = People & { created_at: string; updated_at: string };

/** A label and value in a record page's header card. */
export interface Fact {
  label: string;
  value: ReactNode;
}

function PersonAndDate({ person, at }: { person: Person; at: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <PersonBadge person={person} />
      <span className="truncate">{person.name}</span>
      <time dateTime={at} className="num shrink-0 text-[13px] text-ink-muted">
        {plainDate(toPlainDate(new Date(at)))}
      </time>
    </span>
  );
}

/** "Added by", and "Last changed by" once the record has changed since (U8). */
export function historyFacts(record: RecordHistory): Fact[] {
  const added: Fact = {
    label: "Added by",
    value: record.created_by ? (
      <PersonAndDate person={record.created_by} at={record.created_at} />
    ) : (
      <span className="text-ink-muted">Added before sign-in</span>
    ),
  };
  const isChanged = new Date(record.updated_at) > new Date(record.created_at);
  if (!isChanged || !record.updated_by) return [added];
  return [
    added,
    {
      label: "Last changed by",
      value: <PersonAndDate person={record.updated_by} at={record.updated_at} />,
    },
  ];
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** The record's id from the URL, or null when it isn't a number. */
export function parseId(raw: string | undefined): number | null {
  return raw && /^\d+$/.test(raw) ? Number(raw) : null;
}

/** Linked records on the left, the timeline on the right. */
export function RecordColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-[18px]">
      <div className="flex flex-col gap-[18px]">{left}</div>
      <div className="flex flex-col gap-[18px]">{right}</div>
    </div>
  );
}

/** A card for one linked record: an organization or a main contact. */
export function LinkedCard({
  title,
  to,
  name,
  lines,
  empty,
  action,
}: {
  title: string;
  to?: string;
  name?: string | null;
  lines?: ReactNode[];
  empty: string;
  action?: ReactNode;
}) {
  return (
    <Panel aria-label={title}>
      <PanelHeader title={title} action={action} />
      {to && name ? (
        <div>
          <Link to={to} className="text-[16px] font-semibold text-ink hover:underline">
            {name}
          </Link>
          {lines?.filter(Boolean).map((line, i) => (
            <p key={i} className="mt-1 text-[13px] text-ink-muted">
              {line}
            </p>
          ))}
        </div>
      ) : (
        <p className="font-serif text-[18px] text-ink-muted italic">{empty}</p>
      )}
    </Panel>
  );
}

/** A simple list table inside a panel, rows linking to records. */
export function MiniTable<T>({
  rows,
  rowKey,
  cells,
  empty,
}: {
  rows: T[];
  rowKey: (row: T) => number;
  cells: ((row: T) => ReactNode)[];
  empty: string;
}) {
  if (rows.length === 0)
    return <p className="py-3 font-serif text-[18px] text-ink-muted italic">{empty}</p>;
  return (
    <table className="w-full text-left text-[14px]">
      <tbody className="[&>tr+tr]:shadow-[inset_0_1px_0_var(--color-hairline)]">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="h-12">
            {cells.map((cell, i) => (
              <td
                key={i}
                className={`pr-3 last:pr-0 ${i === cells.length - 1 ? "text-right" : ""}`}
              >
                {cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
