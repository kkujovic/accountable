// A person on the team as a round initials badge, with their name in a tooltip and for screen
// readers (U8, U9). Filled like a tooltip, so it never reads as a stage or a contact.
import * as Tooltip from "@radix-ui/react-tooltip";
import type { Person } from "../../lib/types";

const SIZES = {
  small: "h-5 w-5 text-[9px]",
  large: "h-8 w-8 text-[12px]",
} as const;

export function Initials({ person, size }: { person: Person; size: keyof typeof SIZES }) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full bg-team font-sans leading-none font-semibold tracking-[0.02em] text-on-team ${SIZES[size]}`}
      aria-hidden="true"
    >
      {person.initials}
    </span>
  );
}

export function PersonBadge({
  person,
  size = "small",
}: {
  person: Person;
  size?: keyof typeof SIZES;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <span role="img" aria-label={person.name} className="inline-flex align-middle">
          <Initials person={person} size={size} />
        </span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 rounded-[10px] bg-inverse px-3 py-1.5 text-[13px] font-medium text-on-inverse shadow-pop"
        >
          {person.name}
          <Tooltip.Arrow className="fill-inverse" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
