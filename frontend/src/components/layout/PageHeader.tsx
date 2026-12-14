import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  /** One line in Instrument Serif; wrap figures in <Figure>. */
  summary?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, summary, actions }: PageHeaderProps) {
  return (
    <header className="mb-6">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <div className="mt-1.5 flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
          {summary && (
            <p className="mt-1 font-serif text-[24px] leading-snug text-ink-muted">{summary}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 gap-2.5">{actions}</div>}
      </div>
    </header>
  );
}

/** A figure inside a header summary: JetBrains Mono, in ink. */
export function Figure({ children }: { children: ReactNode }) {
  return <b className="font-mono text-[20px] font-semibold text-ink">{children}</b>;
}
