import { Search, X } from "lucide-react";

export function SearchBox({
  value,
  onChange,
  placeholder,
  width = 300,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  width?: number;
}) {
  return (
    <label
      className="flex h-10 items-center gap-2 rounded-full bg-panel px-4 text-ink-muted shadow-card focus-within:shadow-[inset_0_0_0_2px_var(--color-cerulean)]"
      style={{ width }}
    >
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear the search box"
          onClick={() => onChange("")}
          className="grid h-6 w-6 place-items-center rounded-full hover:bg-soft"
        >
          <X size={14} />
        </button>
      )}
    </label>
  );
}
