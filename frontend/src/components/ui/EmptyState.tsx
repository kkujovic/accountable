import type { ReactNode } from "react";

export function EmptyState({ message, action }: { message: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className="font-serif text-[22px] leading-snug text-ink-muted">{message}</p>
      {action}
    </div>
  );
}
