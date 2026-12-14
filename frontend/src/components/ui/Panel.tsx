import type { HTMLAttributes, ReactNode } from "react";

export function Panel({ className = "", children, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <section className={`rounded-[18px] bg-panel px-6 py-[22px] ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  aside,
  action,
}: {
  title: ReactNode;
  aside?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <h2 className="text-[16px] font-semibold">{title}</h2>
      <div className="flex items-center gap-3">
        {aside && <span className="text-[12px] text-ink-muted">{aside}</span>}
        {action}
      </div>
    </div>
  );
}
