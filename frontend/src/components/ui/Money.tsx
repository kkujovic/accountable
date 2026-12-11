import { money } from "../../lib/format";

export function Money({ cents, usd = false, className = "" }: { cents: number; usd?: boolean; className?: string }) {
  return <span className={`num ${className}`}>{money(cents, { usd })}</span>;
}
