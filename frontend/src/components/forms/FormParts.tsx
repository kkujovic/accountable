import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../ui/Button";
import { DialogActions } from "../ui/Dialog";

/** The message a failed save leaves at the bottom of a form (G5). */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-5 flex items-center gap-2 rounded-[12px] bg-raspberry-tint px-3.5 py-2.5 text-[13px] font-medium text-raspberry-ink"
    >
      <AlertCircle size={15} aria-hidden="true" />
      {message}
    </p>
  );
}

export function FormActions({
  onCancel,
  busy,
  saveLabel = "Save",
}: {
  onCancel: () => void;
  busy: boolean;
  saveLabel?: ReactNode;
}) {
  return (
    <DialogActions>
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : saveLabel}
      </Button>
    </DialogActions>
  );
}
