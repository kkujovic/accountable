import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "../ui/Button";
import { historyFacts, type Fact, type RecordHistory } from "./RecordParts";

/** A record page's header card: name, pills, key facts, Edit and Delete. */
export function RecordHeader({
  back,
  eyebrow,
  title,
  badges,
  facts,
  history,
  onEdit,
  onDelete,
  children,
}: {
  back: { to: string; label: string };
  eyebrow: string;
  title: string;
  badges?: ReactNode;
  facts: Fact[];
  /** Who added the record and who last changed it, shown after the facts (U8). */
  history: RecordHistory;
  onEdit: () => void;
  onDelete: () => void;
  children?: ReactNode;
}) {
  return (
    <>
      <Link
        to={back.to}
        className="mb-3 inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        {back.label}
      </Link>
      <section className="mb-[18px] rounded-[18px] bg-panel px-7 py-6">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="eyebrow">{eyebrow}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.015em]">
                {title}
              </h1>
              {badges}
            </div>
          </div>
          <div className="flex shrink-0 gap-2.5">
            <Button variant="ghost" icon={<Pencil size={15} />} onClick={onEdit}>
              Edit
            </Button>
            <Button
              variant="ghost"
              icon={<Trash2 size={15} />}
              onClick={onDelete}
              className="hover:!bg-raspberry-tint hover:!text-raspberry-ink"
            >
              Delete
            </Button>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-8 gap-y-4">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-[12px] font-medium text-ink-muted">{f.label}</dt>
              <dd className="mt-1 truncate text-[15px]">
                {f.value ?? <span className="text-ink-muted">—</span>}
              </dd>
            </div>
          ))}
        </dl>
        {/* On a row of its own, so a person's name shows in full and the facts keep their room. */}
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
          {historyFacts(history).map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-[12px] font-medium text-ink-muted">{f.label}</dt>
              <dd className="mt-1 text-[15px]">{f.value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </section>
    </>
  );
}

/** A loading or failed record page. */
export function RecordStatus({ error }: { error: unknown }) {
  return (
    <p className="py-10 text-[14px] text-ink-muted">
      {error ? (error instanceof Error ? error.message : "Something went wrong") : "Loading…"}
    </p>
  );
}
