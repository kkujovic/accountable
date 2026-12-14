import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveContact } from "../../api/contacts";
import { useMeta } from "../../api/meta";
import { useOrganizations } from "../../api/organizations";
import type { Contact, ContactListItem, ContactStatus } from "../../lib/types";
import { Dialog } from "../ui/Dialog";
import { Field, Select, TextInput } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { FormActions, FormError } from "./FormParts";
import { blankToNull, contactSchema, type ContactValues } from "./schemas";
import { applyServerErrors } from "./serverErrors";

export interface ContactDefaults {
  organization_id?: number | null;
  status?: ContactStatus;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  defaults?: ContactDefaults;
  onSaved?: (saved: ContactListItem) => void;
}

export function ContactForm({ open, onOpenChange, contact, defaults, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
    >
      <ContactFormBody
        contact={contact}
        defaults={defaults}
        onDone={(saved) => {
          onOpenChange(false);
          onSaved?.(saved);
        }}
        onCancel={() => onOpenChange(false)}
      />
    </Dialog>
  );
}

const FIELDS = [
  "first_name",
  "last_name",
  "email",
  "phone",
  "job_title",
  "organization_id",
  "status",
] as const;

function startingContactValues(contact?: Contact, defaults?: ContactDefaults): ContactValues {
  if (!contact) {
    return {
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      job_title: "",
      organization_id: defaults?.organization_id ?? null,
      status: defaults?.status ?? "lead",
    };
  }
  return {
    first_name: contact.first_name,
    last_name: contact.last_name,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    job_title: contact.job_title ?? "",
    organization_id: contact.organization_id,
    status: contact.status,
  };
}

function ContactFormBody({
  contact,
  defaults,
  onDone,
  onCancel,
}: {
  contact?: Contact;
  defaults?: ContactDefaults;
  onDone: (c: ContactListItem) => void;
  onCancel: () => void;
}) {
  const save = useSaveContact();
  const { data: meta } = useMeta();
  const { data: organizations = [] } = useOrganizations();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: startingContactValues(contact, defaults),
  });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: contact?.id,
        input: {
          first_name: v.first_name,
          last_name: v.last_name,
          email: blankToNull(v.email),
          phone: blankToNull(v.phone),
          job_title: blankToNull(v.job_title),
          organization_id: v.organization_id,
          status: v.status,
        },
      });
      toast.success(contact ? "Contact saved" : "Contact added");
      onDone(saved);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, FIELDS));
    }
  });

  const statuses = meta?.contact_statuses ?? [
    { key: "lead", label: "Lead" },
    { key: "qualified", label: "Qualified" },
    { key: "customer", label: "Customer" },
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="First name"
          htmlFor="contact-first"
          required
          error={errors.first_name?.message}
        >
          <TextInput
            id="contact-first"
            data-autofocus
            invalid={!!errors.first_name}
            {...register("first_name")}
          />
        </Field>
        <Field label="Last name" htmlFor="contact-last" required error={errors.last_name?.message}>
          <TextInput id="contact-last" invalid={!!errors.last_name} {...register("last_name")} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <TextInput
            id="contact-email"
            type="email"
            invalid={!!errors.email}
            {...register("email")}
          />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <TextInput
            id="contact-phone"
            type="tel"
            invalid={!!errors.phone}
            {...register("phone")}
          />
        </Field>
      </div>
      <Field label="Job title" htmlFor="contact-title" error={errors.job_title?.message}>
        <TextInput id="contact-title" invalid={!!errors.job_title} {...register("job_title")} />
      </Field>
      <div className="grid grid-cols-[1fr_180px] gap-4">
        <Field label="Organization" htmlFor="contact-org" error={errors.organization_id?.message}>
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <SearchableSelect
                id="contact-org"
                value={field.value}
                onChange={field.onChange}
                placeholder="No organization"
                noneLabel="No organization"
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
        <Field label="Status" htmlFor="contact-status" required error={errors.status?.message}>
          <Select id="contact-status" invalid={!!errors.status} {...register("status")}>
            {statuses.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <FormError message={formError} />
      <FormActions onCancel={onCancel} busy={save.isPending} />
    </form>
  );
}
