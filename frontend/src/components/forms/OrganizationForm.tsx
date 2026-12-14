import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveOrganization } from "../../api/organizations";
import type { Organization } from "../../lib/types";
import { Dialog } from "../ui/Dialog";
import { Field, TextArea, TextInput } from "../ui/Field";
import { FormActions, FormError } from "./FormParts";
import { blankToNull, organizationSchema, type OrganizationValues } from "./schemas";
import { applyServerErrors } from "./serverErrors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  onSaved?: (saved: Organization) => void;
}

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
    >
      <OrganizationFormBody
        organization={organization}
        onDone={(saved) => {
          onOpenChange(false);
          onSaved?.(saved);
        }}
        onCancel={() => onOpenChange(false)}
      />
    </Dialog>
  );
}

const FIELDS = ["name", "website", "industry", "notes"] as const;

function OrganizationFormBody({
  organization,
  onDone,
  onCancel,
}: {
  organization?: Organization;
  onDone: (o: Organization) => void;
  onCancel: () => void;
}) {
  const save = useSaveOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: organization?.id,
        input: {
          name: v.name,
          website: blankToNull(v.website),
          industry: blankToNull(v.industry),
          notes: blankToNull(v.notes),
        },
      });
      toast.success(organization ? "Organization saved" : "Organization added");
      onDone(saved);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
        <TextInput id="org-name" data-autofocus invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
          <TextInput id="org-industry" invalid={!!errors.industry} {...register("industry")} />
        </Field>
        <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
          <TextInput
            id="org-website"
            placeholder="example.com"
            invalid={!!errors.website}
            {...register("website")}
          />
        </Field>
      </div>
      <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
        <TextArea id="org-notes" invalid={!!errors.notes} {...register("notes")} />
      </Field>
      <FormError message={formError} />
      <FormActions onCancel={onCancel} busy={save.isPending} />
    </form>
  );
}
