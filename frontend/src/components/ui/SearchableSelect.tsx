import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import { useId, useState } from "react";
import { inputClass } from "./Field";

export interface Option {
  value: number;
  label: string;
  hint?: string | null;
  group?: string;
}

export interface SearchableSelectProps {
  id: string;
  value: number | null;
  options: Option[];
  onChange: (value: number | null) => void;
  placeholder: string;
  /** Text of the "no choice" item, for optional fields. Omit for required fields. */
  noneLabel?: string;
  invalid?: boolean;
  searchPlaceholder?: string;
}

/** A searchable select: Radix Popover with cmdk inside (Radix has no combobox). */
export function SearchableSelect({
  id,
  value,
  options,
  onChange,
  placeholder,
  noneLabel,
  invalid,
  searchPlaceholder = "Search…",
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const popupId = useId();
  const selected = options.find((o) => o.value === value);
  const groups = Array.from(new Set(options.map((o) => o.group ?? "")));

  function pick(v: number | null) {
    onChange(v);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          aria-invalid={invalid || undefined}
          className={`${inputClass} flex items-center justify-between text-left`}
        >
          <span className={selected ? "" : "text-ink-muted"}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown size={15} className="text-ink-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          id={popupId}
          align="start"
          sideOffset={6}
          className="z-[60] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-[14px] bg-menu shadow-pop"
        >
          <Command loop>
            <Command.Input
              placeholder={searchPlaceholder}
              className="h-11 w-full border-0 px-3.5 text-[14px] outline-none placeholder:text-ink-muted"
            />
            <Command.List className="max-h-[260px] overflow-y-auto px-1.5 pb-1.5">
              <Command.Empty className="px-3 py-4 text-[13px] text-ink-muted">
                Nothing matches.
              </Command.Empty>
              {noneLabel && (
                <Command.Item
                  value={`__none ${noneLabel}`}
                  onSelect={() => pick(null)}
                  className={itemClass}
                >
                  <span className="text-ink-muted">{noneLabel}</span>
                  {value === null && <Check size={15} className="text-sea-ink" />}
                </Command.Item>
              )}
              {groups.map((group) => (
                <Command.Group
                  key={group || "all"}
                  heading={group || undefined}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-ink-muted [&_[cmdk-group-heading]]:uppercase"
                >
                  {options
                    .filter((o) => (o.group ?? "") === group)
                    .map((o) => (
                      <Command.Item
                        key={o.value}
                        value={`${o.label} ${o.hint ?? ""} #${o.value}`}
                        onSelect={() => pick(o.value)}
                        className={itemClass}
                      >
                        <span>
                          {o.label}
                          {o.hint && (
                            <span className="ml-2 text-[12px] text-ink-muted">{o.hint}</span>
                          )}
                        </span>
                        {o.value === value && <Check size={15} className="text-sea-ink" />}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const itemClass =
  "flex cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-[14px] data-[selected=true]:bg-menu-hover";
