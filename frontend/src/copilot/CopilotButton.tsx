import { MessageSquareText } from "lucide-react";
import type { ComponentProps } from "react";

/** The top bar's button for the panel. */
export function CopilotButton({ open, ...button }: ComponentProps<"button"> & { open: boolean }) {
  return (
    <button
      {...button}
      type="button"
      aria-label="Copilot"
      title="Copilot"
      className={`inline-flex size-8 flex-none items-center justify-center rounded-full ${
        open ? "bg-sea-green text-midnight" : "bg-page"
      }`}
    >
      <MessageSquareText size={16} aria-hidden="true" />
    </button>
  );
}
