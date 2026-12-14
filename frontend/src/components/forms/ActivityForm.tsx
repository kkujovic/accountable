import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useSaveActivity, type ActivityInput } from "../../api/activities";
import { fromLocalInput, toLocalInput } from "../../lib/format";
import { ACTIVITY_STYLE } from "../../lib/stages";
import type { ActivityType } from "../../lib/types";
import { Dialog } from "../ui/Dialog";
import { Field, TextArea, TextInput } from "../ui/Field";
import { FormActions, FormError } from "./FormParts";
import { activitySchema, type ActivityOutput, type ActivityValues } from "./schemas";
import { applyServerErrors } from "./serverErrors";

/** Where an activity is logged: exactly one of a contact or a deal (A1). */
export type ActivityTarget =
  { contact_id: number; deal_id?: never } | { deal_id: number; contact_id?: never };

export interface EditableActivity {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ActivityTarget;
  /** "Maya Chen" or "Tidewater renewal", for the title. */
  targetName: string;
  activity?: EditableActivity;
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string; icon: LucideIcon }[] = [
  { key: "note", label: "Note", icon: StickyNote },
  { key: "call", label: "Call", icon: Phone },
  { key: "email", label: "Email", icon: Mail },
];

export function ActivityForm({ open, onOpenChange, target, targetName, activity }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : `Log activity for ${targetName}`}
    >
      <ActivityFormBody target={target} activity={activity} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

const FIELDS = ["type", "description", "occurred_at", "follow_up_date", "follow_up_done"] as const;

function ActivityFormBody({
  target,
  activity,
  onDone,
}: {
  target: ActivityTarget;
  activity?: EditableActivity;
  onDone: () => void;
}) {
  const save = useSaveActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, dirtyFields },
  } = useForm<ActivityValues, unknown, ActivityOutput>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: activity?.type ?? "",
      description: activity?.description ?? "",
      occurred_at: toLocalInput(activity ? new Date(activity.occurred_at) : new Date()),
      follow_up_date: activity?.follow_up_date ?? "",
      follow_up_done: activity?.follow_up_done ?? false,
    },
  });
  const followUp = useWatch({ control, name: "follow_up_date" });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const input: Partial<ActivityInput> = {
      type: v.type as ActivityType,
      description: v.description,
      follow_up_date: v.follow_up_date || null,
      follow_up_done: v.follow_up_date ? v.follow_up_done : false,
    };
    // An untouched time keeps its seconds; the input only shows minutes.
    if (!activity || dirtyFields.occurred_at)
      input.occurred_at = fromLocalInput(v.occurred_at).toISOString();
    if (!activity) Object.assign(input, target);
    try {
      await save.mutateAsync({ id: activity?.id, input });
      toast.success(activity ? "Activity saved" : "Activity logged");
      onDone();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Type" htmlFor="activity-type" required error={errors.type?.message}>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div
              id="activity-type"
              role="radiogroup"
              aria-label="Type"
              aria-describedby={errors.type ? "activity-type-error" : undefined}
              aria-invalid={!!errors.type || undefined}
              className="flex gap-2"
            >
              {ACTIVITY_TYPES.map(({ key, label, icon: Icon }, i) => {
                const on = field.value === key;
                const style = ACTIVITY_STYLE[key];
                return (
                  <button
                    key={key}
                    id={`activity-type-${key}`}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on || (!field.value && i === 0) ? 0 : -1}
                    onClick={() => field.onChange(key)}
                    onKeyDown={(e) => {
                      const step =
                        e.key === "ArrowRight" || e.key === "ArrowDown"
                          ? 1
                          : e.key === "ArrowLeft" || e.key === "ArrowUp"
                            ? -1
                            : 0;
                      if (!step) return;
                      e.preventDefault();
                      const next =
                        ACTIVITY_TYPES[(i + step + ACTIVITY_TYPES.length) % ACTIVITY_TYPES.length];
                      field.onChange(next.key);
                      document.getElementById(`activity-type-${next.key}`)?.focus();
                    }}
                    className={`flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors ${
                      on ? "" : "bg-soft text-ink-muted hover:text-ink"
                    } ${errors.type ? "shadow-[inset_0_0_0_2px_var(--color-raspberry-ink)]" : ""}`}
                    style={
                      on
                        ? {
                            background: style.tint,
                            color: style.ink,
                            boxShadow: `inset 0 0 0 2px ${style.ink}`,
                          }
                        : undefined
                    }
                  >
                    <Icon size={16} aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        />
      </Field>
      <Field
        label="Description"
        htmlFor="activity-description"
        required
        error={errors.description?.message}
      >
        <TextArea
          id="activity-description"
          data-autofocus
          invalid={!!errors.description}
          placeholder="What was said or agreed"
          {...register("description")}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="When" htmlFor="activity-when" required error={errors.occurred_at?.message}>
          <TextInput
            id="activity-when"
            type="datetime-local"
            className="font-mono text-[13px]"
            max={toLocalInput(new Date())}
            invalid={!!errors.occurred_at}
            {...register("occurred_at")}
          />
        </Field>
        <Field
          label="Follow-up date"
          htmlFor="activity-follow-up"
          error={errors.follow_up_date?.message}
        >
          <TextInput
            id="activity-follow-up"
            type="date"
            className="font-mono text-[13px]"
            invalid={!!errors.follow_up_date}
            {...register("follow_up_date", {
              onChange: (e) => {
                if (!e.target.value) setValue("follow_up_done", false);
              },
            })}
          />
        </Field>
      </div>
      {followUp && (
        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[14px]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-sea-ink"
            {...register("follow_up_done")}
          />
          Follow-up done
        </label>
      )}
      <FormError message={formError} />
      <FormActions onCancel={onDone} busy={save.isPending} />
    </form>
  );
}
