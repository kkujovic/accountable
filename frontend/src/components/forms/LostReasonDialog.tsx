import { useState } from "react";
import { toast } from "sonner";
import { useSaveDeal } from "../../api/deals";
import { ApiError } from "../../lib/api";
import { Button } from "../ui/Button";
import { Dialog, DialogActions } from "../ui/Dialog";
import { Field, TextArea } from "../ui/Field";

export interface LostDeal {
  id: number;
  name: string;
  lost_reason?: string | null;
}

/**
 * Asks why a deal was lost, after the move or save that lost it (Concern 8). Closing it is
 * the same as Skip: the deal stays Lost with no reason. `waiting` holds "Save reason" back
 * while the move to Lost is still being saved, so the reason never reaches a deal that
 * isn't Lost yet.
 */
export function LostReasonDialog({
  deal,
  onClose,
  waiting = false,
}: {
  deal: LostDeal | null;
  onClose: () => void;
  waiting?: boolean;
}) {
  return (
    <Dialog
      open={deal !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Why was it lost?"
      width={480}
      description={
        deal ? (
          <>{deal.name} is now Lost. A reason helps when you look back. It's optional.</>
        ) : undefined
      }
    >
      {deal && <LostReasonBody deal={deal} onClose={onClose} waiting={waiting} />}
    </Dialog>
  );
}

function LostReasonBody({
  deal,
  onClose,
  waiting,
}: {
  deal: LostDeal;
  onClose: () => void;
  waiting: boolean;
}) {
  const save = useSaveDeal();
  const [reason, setReason] = useState(deal.lost_reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const tooLong = reason.trim().length > 200;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tooLong || waiting) return;
    setError(null);
    try {
      await save.mutateAsync({ id: deal.id, input: { lost_reason: reason.trim() || null } });
      toast.success("Reason saved");
      onClose();
    } catch (err) {
      const message = err instanceof ApiError ? (err.fieldErrors.lost_reason ?? err.message) : null;
      setError(message ? `Not saved. ${message}` : "The reason wasn't saved");
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field
        label="Lost reason"
        htmlFor="lost-reason"
        error={tooLong ? "Keep the reason to 200 characters or fewer" : (error ?? undefined)}
        hint={`${reason.trim().length} of 200 characters`}
      >
        <TextArea
          id="lost-reason"
          data-autofocus
          value={reason}
          invalid={tooLong}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Went with a cheaper supplier"
        />
      </Field>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          Skip
        </Button>
        <Button type="submit" disabled={save.isPending || tooLong || waiting}>
          {save.isPending ? "Saving…" : "Save reason"}
        </Button>
      </DialogActions>
    </form>
  );
}
