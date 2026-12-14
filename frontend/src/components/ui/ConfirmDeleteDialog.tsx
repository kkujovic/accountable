import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./Button";
import { Dialog, DialogActions } from "./Dialog";

export interface ConfirmDeleteProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Acme Corp", "the call on 3 Dec". */
  name: string;
  /** Loads the delete impact (G4), keyed so it reloads each time. */
  impactKey: readonly unknown[];
  loadImpact?: () => Promise<T>;
  /** Says what happens to linked records, from the impact. */
  describe: (impact: T | undefined) => string;
  onConfirm: () => Promise<unknown>;
}

export function ConfirmDeleteDialog<T>({
  open,
  onOpenChange,
  name,
  impactKey,
  loadImpact,
  describe,
  onConfirm,
}: ConfirmDeleteProps<T>) {
  const [busy, setBusy] = useState(false);
  const impact = useQuery({
    queryKey: impactKey,
    queryFn: loadImpact ?? (async () => undefined as T),
    enabled: open && !!loadImpact,
    gcTime: 0,
    staleTime: 0,
  });
  const ready = !loadImpact || impact.isSuccess;

  function description() {
    if (impact.isError) return "Couldn't check what's linked to it. Close this and try again.";
    return ready ? describe(impact.data) : "Checking what's linked to it…";
  }

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      // The caller shows the error; keep the dialog open.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${name}?`}
      width={440}
      description={description()}
    >
      <DialogActions>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} disabled={!ready || busy}>
          {busy ? "Deleting…" : "Delete"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Runs a delete, with a toast either way (G6). Rethrows so the dialog stays open on failure. */
export async function deleteWithToast(run: () => Promise<unknown>, done: string): Promise<void> {
  try {
    await run();
    toast.success(done);
  } catch (error) {
    toast.error(error instanceof Error ? `Not deleted. ${error.message}` : "Not deleted");
    throw error;
  }
}
