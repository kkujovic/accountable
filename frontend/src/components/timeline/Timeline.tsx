import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDeleteActivity, useSaveActivity } from "../../api/activities";
import { useMeta } from "../../api/meta";
import { localTime } from "../../lib/format";
import { stageLabel } from "../../lib/stages";
import type { TimelineEntry } from "../../lib/types";
import { ActivityForm, type ActivityTarget, type EditableActivity } from "../forms/ActivityForm";
import { Button } from "../ui/Button";
import { ConfirmDeleteDialog } from "../ui/ConfirmDeleteDialog";
import { EmptyState } from "../ui/EmptyState";
import { Panel, PanelHeader } from "../ui/Panel";
import { ACTIVITY_NOUN, ActivityEntry } from "./ActivityEntry";
import { StageChangeEntry } from "./StageChangeEntry";

/** A record's timeline: activities and stage changes, newest first (A3, A4, C5, D5). */
export function Timeline({
  entries,
  target,
  targetName,
}: {
  entries: TimelineEntry[] | undefined;
  target: ActivityTarget;
  targetName: string;
}) {
  const { data: meta } = useMeta();
  const save = useSaveActivity();
  const del = useDeleteActivity();
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<EditableActivity | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);

  async function toggleDone(entry: TimelineEntry, done: boolean): Promise<boolean> {
    try {
      await save.mutateAsync({ id: entry.id, input: { follow_up_done: done } });
      toast.success(done ? "Follow-up done" : "Follow-up open again");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? `Not saved. ${error.message}` : "The follow-up wasn't saved",
      );
      return false;
    }
  }

  function edit(entry: TimelineEntry) {
    setEditing({
      id: entry.id,
      type: entry.type ?? "note",
      description: entry.description ?? "",
      occurred_at: entry.at,
      follow_up_date: entry.follow_up_date,
      follow_up_done: entry.follow_up_done,
    });
  }

  return (
    <Panel aria-label="Timeline">
      <PanelHeader
        title="Timeline"
        action={
          <Button size="sm" icon={<Plus size={15} />} onClick={() => setLogging(true)}>
            Log activity
          </Button>
        }
      />
      {entries === undefined ? (
        <p className="py-6 text-[13px] text-ink-muted">Loading…</p>
      ) : entries.length === 0 ? (
        <EmptyState message="Nothing logged yet." />
      ) : (
        <ol className="[&>li+li]:shadow-[inset_0_1px_0_var(--color-hairline)]">
          {entries.map((entry) =>
            entry.kind === "stage_change" ? (
              <StageChangeEntry
                key={`s${entry.id}`}
                entry={entry}
                label={(s) => stageLabel(meta, s)}
              />
            ) : (
              <ActivityEntry
                key={`a${entry.id}`}
                entry={entry}
                onEdit={() => edit(entry)}
                onDelete={() => setDeleting(entry)}
                onToggleDone={(done) => toggleDone(entry, done)}
              />
            ),
          )}
        </ol>
      )}

      <ActivityForm
        open={logging}
        onOpenChange={setLogging}
        target={target}
        targetName={targetName}
      />
      <ActivityForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        target={target}
        targetName={targetName}
        activity={editing ?? undefined}
      />
      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={
          deleting
            ? `the ${ACTIVITY_NOUN[deleting.type ?? "note"].toLowerCase()} from ${localTime(deleting.at)}`
            : ""
        }
        impactKey={["impact", "activity", deleting?.id ?? 0]}
        describe={() => "The activity and its follow-up will be removed. This can't be undone."}
        onConfirm={async () => {
          try {
            await del.mutateAsync(deleting!.id);
            toast.success("Activity deleted");
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "The activity wasn't deleted");
            throw error;
          }
        }}
      />
    </Panel>
  );
}
