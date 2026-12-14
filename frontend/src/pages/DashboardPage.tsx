import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { useDashboard } from "../api/dashboard";
import { DealsWonChart } from "../components/dashboard/DealsWonChart";
import { FollowUps } from "../components/dashboard/FollowUps";
import { Funnel } from "../components/dashboard/Funnel";
import { HeadlineFigures } from "../components/dashboard/HeadlineFigures";
import { PipelineRing } from "../components/dashboard/PipelineRing";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { RevenueChart } from "../components/dashboard/RevenueChart";
import { DealForm } from "../components/forms/DealForm";
import { Figure, PageHeader } from "../components/layout/PageHeader";
import { RecordStatus } from "../components/layout/RecordHeader";
import { Button } from "../components/ui/Button";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { longDay, money, monthName, plural } from "../lib/format";
import type { Dashboard } from "../lib/types";

function Summary({ data }: { data: Dashboard }) {
  const month = monthName(data.today.slice(0, 7), true);
  const h = data.headline;
  if (h.deals_won_this_month === 0) return <>{month} so far: nothing won yet.</>;
  return (
    <span data-testid="dashboard-summary">
      {month} so far: <Figure>{money(h.revenue_won_this_month_cents, { usd: true })}</Figure> won
      from {plural(h.deals_won_this_month, "deal")}.
    </span>
  );
}

/** The dashboard (H1–H8). Its query refetches whenever the page opens and after any change. */
export function DashboardPage() {
  const { data, error } = useDashboard();
  const [adding, setAdding] = useState(false);
  const overdue = data?.follow_ups.filter((f) => f.is_overdue).length ?? 0;
  const { hash } = useLocation();
  const loaded = data !== undefined;

  // The Today card links to #follow-ups; the panel only exists once the data is in.
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [loaded, hash]);

  return (
    <>
      <PageHeader
        eyebrow={data ? longDay(data.today) : "Today"}
        title="Dashboard"
        summary={data && <Summary data={data} />}
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      {!data ? (
        <RecordStatus error={error} />
      ) : (
        <div className="grid grid-cols-12 gap-[18px]">
          <HeadlineFigures data={data} />
          <Panel className="col-span-7" aria-label="Revenue won by month">
            <PanelHeader title="Revenue won by month" aside="Last 6 months · USD" />
            <RevenueChart months={data.months} />
          </Panel>
          <Panel className="col-span-5" aria-label="Deals won by month">
            <PanelHeader title="Deals won by month" aside="count · revenue" />
            <DealsWonChart months={data.months} />
          </Panel>
          <Panel className="col-span-12" aria-label="Sales funnel">
            <PanelHeader
              title="Sales funnel"
              aside={`Value reaching each stage, last 6 months${data.funnel_won_pct === null ? "" : ` · ${data.funnel_won_pct}% of it was won`}`}
            />
            <Funnel steps={data.funnel} />
          </Panel>
          <Panel className="col-span-4" aria-label="Open pipeline">
            <PanelHeader
              title="Open pipeline"
              aside={plural(data.headline.open_deal_count, "deal")}
            />
            <PipelineRing stages={data.pipeline} />
          </Panel>
          <Panel className="col-span-4 scroll-mt-6" id="follow-ups" aria-label="Follow-ups">
            <PanelHeader
              title="Follow-ups"
              aside={overdue ? `${overdue} overdue` : plural(data.follow_ups.length, "due", "due")}
            />
            <FollowUps items={data.follow_ups} />
          </Panel>
          <Panel className="col-span-4" aria-label="Recent activity">
            <PanelHeader title="Recent activity" />
            <RecentActivity entries={data.recent_activity} />
          </Panel>
        </div>
      )}
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  );
}
