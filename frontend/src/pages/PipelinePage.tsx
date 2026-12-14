import { Plus } from "lucide-react";
import { useState } from "react";
import { usePipeline } from "../api/pipeline";
import { DealForm } from "../components/forms/DealForm";
import { Figure, PageHeader } from "../components/layout/PageHeader";
import { RecordStatus } from "../components/layout/RecordHeader";
import { Board } from "../components/pipeline/Board";
import { Button } from "../components/ui/Button";
import { SearchBox } from "../components/ui/SearchBox";
import { money, plural } from "../lib/format";

export function PipelinePage() {
  const { data, error } = usePipeline();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const totals = data?.totals;

  return (
    <>
      <PageHeader
        eyebrow={totals ? plural(totals.count, "open deal") : "Pipeline"}
        title="Pipeline"
        summary={
          totals && (
            <span data-testid="board-totals">
              <Figure>{money(totals.value_cents, { usd: true })}</Figure> open,{" "}
              <Figure>{money(totals.expected_cents, { usd: true })}</Figure> expected.
            </span>
          )
        }
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      <div className="mb-[18px]">
        <SearchBox value={search} onChange={setSearch} placeholder="Search deals" />
      </div>
      {data ? <Board pipeline={data} search={search} /> : <RecordStatus error={error} />}
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  );
}
