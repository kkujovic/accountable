// The menu under the signed-in person's initials: who they are, the theme and Sign out (U9).
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useId } from "react";
import { useMe } from "../../api/me";
import { useAuth } from "../../lib/AuthProvider";
import { setThemeChoice, useThemeChoice, type ThemeChoice } from "../../lib/theme";
import { Initials } from "../ui/PersonBadge";

const CHOICES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const itemFocus = "outline-none data-[highlighted]:shadow-[inset_0_0_0_2px_var(--color-cerulean)]";

export function UserMenu() {
  const { data: me } = useMe();
  const { signOut } = useAuth();
  const choice = useThemeChoice();
  const themeLabel = useId();
  if (!me) return <span className="h-8 w-8" aria-hidden="true" />;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Account and settings for ${me.name}`}
          className="rounded-full outline-none focus-visible:shadow-[0_0_0_2px_var(--color-page),0_0_0_4px_var(--color-cerulean)]"
        >
          <Initials person={me} size="large" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[240px] rounded-[14px] bg-panel p-2 text-ink shadow-pop"
        >
          <div className="px-2.5 pt-1.5 pb-3">
            <p className="truncate text-[14px] font-semibold">{me.name}</p>
            {me.email !== me.name && (
              <p className="truncate text-[13px] text-ink-muted">{me.email}</p>
            )}
          </div>
          <DropdownMenu.Label
            id={themeLabel}
            className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-[0.06em] text-ink-muted uppercase"
          >
            Theme
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            aria-labelledby={themeLabel}
            value={choice}
            onValueChange={(value) => setThemeChoice(value as ThemeChoice)}
            className="grid grid-cols-3 gap-1 rounded-[12px] bg-soft p-1"
          >
            {CHOICES.map(({ value, label, icon: Icon }) => (
              <DropdownMenu.RadioItem
                key={value}
                value={value}
                onSelect={(event) => event.preventDefault()}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-[9px] py-2 text-[12px] font-medium text-ink-muted data-[state=checked]:bg-panel data-[state=checked]:text-ink ${itemFocus}`}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item
            onSelect={() => void signOut()}
            className={`mt-3 flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[14px] data-[highlighted]:bg-soft ${itemFocus}`}
          >
            <LogOut size={15} className="text-ink-muted" aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
