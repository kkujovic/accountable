import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch, type Control, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { useContacts } from "../../api/contacts";
import { useSaveDeal } from "../../api/deals";
import { useMeta } from "../../api/meta";
import { useOrganizations } from "../../api/organizations";
import { fieldsAfterStageChange } from "../../lib/dealRules";
import { addDays, money, todayPlain } from "../../lib/format";
import { isOpenStage } from "../../lib/stages";
import type { Deal, Stage, StageKey } from "../../lib/types";
import { Dialog } from "../ui/Dialog";
import { Field, Select, TextArea, TextInput } from "../ui/Field";
import { SearchableSelect, type Option } from "../ui/SearchableSelect";
import { FormActions, FormError } from "./FormParts";
import { LostReasonDialog, type LostDeal } from "./LostReasonDialog";
import { dealSchema, dollarsToCents, type DealOutput, type DealValues } from "./schemas";
import { applyServerErrors } from "./serverErrors";

export interface DealDefaults {
  organization_id?: number | null;
  main_contact_id?: number | null;
  stage?: StageKey;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  defaults?: DealDefaults;
  onSaved?: (saved: Deal) => void;
}

/** The deal form, and the lost reason dialog after a save that makes a deal Lost (D11, Concern 14). */
export function DealForm({ open, onOpenChange, deal, defaults, onSaved }: Props) {
  const [lost, setLost] = useState<LostDeal | null>(null);
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} title={deal ? "Edit deal" : "Add deal"}>
        <DealFormBody
          deal={deal}
          defaults={defaults}
          onCancel={() => onOpenChange(false)}
          onDone={(saved) => {
            onOpenChange(false);
            if (saved.stage === "lost" && deal?.stage !== "lost") setLost(saved);
            onSaved?.(saved);
          }}
        />
      </Dialog>
      <LostReasonDialog deal={lost} onClose={() => setLost(null)} />
    </>
  );
}

const FIELDS = [
  "name",
  "organization_id",
  "main_contact_id",
  "stage",
  "value",
  "probability",
  "close_date",
  "lost_reason",
] as const;

/** What the form opens with: the deal being edited, or a new deal's defaults (D1). */
function startingDealValues(
  deal: Deal | undefined,
  defaults: DealDefaults | undefined,
  stages: Stage[],
  today: string,
): DealValues {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      main_contact_id: deal.main_contact_id,
      stage: deal.stage,
      value: String(deal.value_cents / 100),
      probability: String(deal.probability),
      close_date: deal.close_date,
      lost_reason: deal.lost_reason ?? "",
    };
  }
  const stage = defaults?.stage ?? "new";
  const start = fieldsAfterStageChange(
    {
      stage: "new",
      probability: stages.find((s) => s.key === "new")?.probability ?? 10,
      close_date: addDays(today, 30),
      lost_reason: null,
    },
    stage,
    stages,
    today,
  );
  return {
    name: "",
    organization_id: defaults?.organization_id ?? null,
    main_contact_id: defaults?.main_contact_id ?? null,
    stage,
    value: "",
    probability: String(start.probability),
    close_date: start.close_date,
    lost_reason: "",
  };
}

function stageHint(stage: StageKey, startingStage: StageKey) {
  if (stage === "lost" && startingStage !== "lost") return "You can give a reason after saving.";
}

function probabilityHint(stage: StageKey, closed: boolean) {
  if (!closed) return "Set by the stage. You can change it.";
  return stage === "won" ? "Always 100% for Won deals." : "Always 0% for Lost deals.";
}

function closeDateHint(stage: StageKey, startingStage: StageKey, closed: boolean) {
  if (closed && stage !== startingStage) return "Set to today for Won and Lost.";
}

function DealFormBody({
  deal,
  defaults,
  onDone,
  onCancel,
}: {
  deal?: Deal;
  defaults?: DealDefaults;
  onDone: (d: Deal) => void;
  onCancel: () => void;
}) {
  const save = useSaveDeal();
  const { data: meta } = useMeta();
  const [formError, setFormError] = useState<string | null>(null);
  const stages = meta?.stages ?? [];
  const today = todayPlain();
  // The form starts once; later changes to the lists don't reset what's typed.
  const [initial] = useState(() => startingDealValues(deal, defaults, stages, today));

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = useForm<DealValues, unknown, DealOutput>({
    resolver: zodResolver(dealSchema),
    defaultValues: initial,
  });
  const stage = useWatch({ control, name: "stage" });
  const closed = !isOpenStage(meta, stage);

  // D13: a new stage brings its probability, and Won or Lost bring today's close date, on
  // screen at once. Going back to the stage the deal started at restores what it had.
  function changeStage(next: StageKey) {
    const current = getValues();
    const from = {
      stage: current.stage,
      probability: Number(current.probability) || 0,
      close_date: current.close_date,
      lost_reason: current.lost_reason || null,
    };
    const start = {
      stage: initial.stage,
      probability: Number(initial.probability),
      close_date: initial.close_date,
      lost_reason: initial.lost_reason || null,
    };
    let after = next === initial.stage ? start : fieldsAfterStageChange(from, next, stages, today);
    // Leaving a Won or Lost picked in this form puts back the close date it replaced.
    const isLeavingPickedClose =
      current.stage !== initial.stage && !isOpenStage(meta, current.stage);
    if (isLeavingPickedClose && isOpenStage(meta, next)) {
      after = { ...after, close_date: initial.close_date };
    }
    setValue("stage", next, { shouldDirty: true });
    setValue("probability", String(after.probability), { shouldDirty: true, shouldValidate: true });
    setValue("close_date", after.close_date, { shouldDirty: true, shouldValidate: true });
    setValue("lost_reason", after.lost_reason ?? "", { shouldDirty: true });
  }

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: deal?.id,
        input: {
          name: v.name,
          organization_id: v.organization_id,
          main_contact_id: v.main_contact_id,
          stage: v.stage,
          value_cents: dollarsToCents(v.value),
          probability: Number(v.probability),
          close_date: v.close_date,
          lost_reason: v.stage === "lost" ? v.lost_reason.trim() || null : null,
        },
      });
      toast.success(deal ? "Deal saved" : "Deal added");
      onDone(saved);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS, { value_cents: "value" }));
    }
  });

  const showReason = stage === "lost" && initial.stage === "lost";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
        <TextInput
          id="deal-name"
          data-autofocus
          invalid={!!errors.name}
          placeholder="Annual subscription"
          {...register("name")}
        />
      </Field>
      <OrganizationAndContactFields control={control} errors={errors} deal={deal} />
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Stage"
          htmlFor="deal-stage"
          required
          error={errors.stage?.message}
          hint={stageHint(stage, initial.stage)}
        >
          <Select
            id="deal-stage"
            value={stage}
            invalid={!!errors.stage}
            onChange={(e) => changeStage(e.target.value as StageKey)}
          >
            {stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Value (USD)" htmlFor="deal-value" required error={errors.value?.message}>
          <div className="relative">
            <span
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-ink-muted"
              aria-hidden="true"
            >
              $
            </span>
            <TextInput
              id="deal-value"
              inputMode="decimal"
              className="pl-7 font-mono"
              invalid={!!errors.value}
              placeholder="25000"
              {...register("value")}
            />
          </div>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Probability (%)"
          htmlFor="deal-probability"
          required
          error={errors.probability?.message}
          hint={probabilityHint(stage, closed)}
        >
          <TextInput
            id="deal-probability"
            inputMode="numeric"
            className="font-mono"
            readOnly={closed}
            aria-readonly={closed || undefined}
            invalid={!!errors.probability}
            {...register("probability")}
          />
        </Field>
        <Field
          label="Close date"
          htmlFor="deal-close"
          required
          error={errors.close_date?.message}
          hint={closeDateHint(stage, initial.stage, closed)}
        >
          <TextInput
            id="deal-close"
            type="date"
            className="font-mono"
            invalid={!!errors.close_date}
            {...register("close_date")}
          />
        </Field>
      </div>
      {showReason && (
        <Field label="Lost reason" htmlFor="deal-reason" error={errors.lost_reason?.message}>
          <TextArea
            id="deal-reason"
            className="min-h-[64px]"
            invalid={!!errors.lost_reason}
            {...register("lost_reason")}
          />
        </Field>
      )}
      <ExpectedLine control={control} />
      <FormError message={formError} />
      <FormActions onCancel={onCancel} busy={save.isPending} />
    </form>
  );
}

function OrganizationAndContactFields({
  control,
  errors,
  deal,
}: {
  control: Control<DealValues, unknown, DealOutput>;
  errors: FieldErrors<DealValues>;
  deal?: Deal;
}) {
  const { data: organizations = [] } = useOrganizations();
  const { data: contacts = [] } = useContacts();
  const organizationId = useWatch({ control, name: "organization_id" });

  // D1: the organization's contacts first.
  const contactOptions = useMemo<Option[]>(() => {
    const orgName = organizations.find((o) => o.id === organizationId)?.name;
    const atOrg =
      organizationId == null ? [] : contacts.filter((c) => c.organization_id === organizationId);
    const others = contacts.filter(
      (c) => organizationId == null || c.organization_id !== organizationId,
    );
    const toOption =
      (group: string) =>
      (c: (typeof contacts)[number]): Option => ({
        value: c.id,
        label: c.full_name,
        hint: c.organization_name,
        group,
      });
    return [
      ...atOrg.map(toOption(`At ${orgName ?? "this organization"}`)),
      ...others.map(toOption(atOrg.length ? "Other contacts" : "")),
    ];
  }, [contacts, organizations, organizationId]);

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field
        label="Organization"
        htmlFor="deal-org"
        required
        error={errors.organization_id?.message}
      >
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <SearchableSelect
              id="deal-org"
              value={field.value}
              onChange={(v) => field.onChange(v)}
              placeholder={
                deal && deal.organization_id === null ? "No organization" : "Choose an organization"
              }
              searchPlaceholder="Search organizations"
              invalid={!!errors.organization_id}
              options={organizations.map((o) => ({
                value: o.id,
                label: o.name,
                hint: o.industry,
              }))}
            />
          )}
        />
      </Field>
      <Field label="Main contact" htmlFor="deal-contact" error={errors.main_contact_id?.message}>
        <Controller
          control={control}
          name="main_contact_id"
          render={({ field }) => (
            <SearchableSelect
              id="deal-contact"
              value={field.value}
              onChange={field.onChange}
              placeholder="No main contact"
              noneLabel="No main contact"
              searchPlaceholder="Search contacts"
              invalid={!!errors.main_contact_id}
              options={contactOptions}
            />
          )}
        />
      </Field>
    </div>
  );
}

function ExpectedLine({ control }: { control: Control<DealValues, unknown, DealOutput> }) {
  const [value, probability] = useWatch({ control, name: ["value", "probability"] });
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) || !/^\d+$/.test(probability)) return null;
  const cents = Math.round((dollarsToCents(cleaned) * Number(probability)) / 100);
  return (
    <p className="text-[13px] text-ink-muted">
      Expected revenue: <span className="num font-semibold text-ink">{money(cents)}</span>
    </p>
  );
}
