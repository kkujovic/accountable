import {
  Briefcase,
  Building2,
  LayoutDashboard,
  SquareKanban,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink } from "react-router";
import { useSummary } from "../../api/summary";
import type { Summary } from "../../lib/types";
import { ThemeSwitch } from "./ThemeSwitch";
import { TodayCard } from "./TodayCard";

interface Section {
  to: string;
  label: string;
  icon: LucideIcon;
  count?: (s: Summary) => number;
}

const SECTIONS: Section[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/organizations", label: "Organizations", icon: Building2, count: (s) => s.organizations },
  { to: "/contacts", label: "Contacts", icon: Users, count: (s) => s.contacts },
  { to: "/deals", label: "Deals", icon: Briefcase, count: (s) => s.deals },
  { to: "/pipeline", label: "Pipeline", icon: SquareKanban, count: (s) => s.open_deals },
];

export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5 px-3 pb-1.5 text-[19px] font-bold">
      <span
        aria-hidden
        className="mr-1.5 h-3 w-3 rounded-[4px] bg-sea shadow-[8px_8px_0_var(--color-marigold)]"
      />
      Accountable
    </div>
  );
}

export function Sidebar() {
  const { data: summary } = useSummary();
  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col gap-0.5 overflow-y-auto px-[18px] py-[26px]">
      <Wordmark />
      <p className="px-3 pb-[26px] font-serif text-[17px] text-ink-muted italic">
        Sales, kept in order
      </p>
      <nav aria-label="Sections" className="flex flex-col gap-0.5">
        {SECTIONS.map(({ to, label, icon: Icon, count }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                isActive
                  ? "bg-panel font-semibold text-ink shadow-card"
                  : "font-medium text-ink-muted hover:bg-panel/60 hover:text-ink"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden
                  className={isActive ? "text-sea-ink" : undefined}
                />
                {label}
                {count && (
                  <span
                    className="ml-auto font-mono text-[12px] font-medium"
                    aria-label={summary ? `${count(summary)} ${label.toLowerCase()}` : undefined}
                  >
                    {summary ? count(summary) : ""}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <TodayCard summary={summary} />
      <ThemeSwitch />
    </aside>
  );
}
