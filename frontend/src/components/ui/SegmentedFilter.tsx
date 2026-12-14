export interface Segment<K extends string> {
  key: K;
  label: string;
  count?: number;
}

export function SegmentedFilter<K extends string>({
  segments,
  value,
  onChange,
  label,
}: {
  segments: Segment<K>[];
  value: K;
  onChange: (key: K) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex items-center gap-1 rounded-full bg-panel p-1 shadow-card"
    >
      {segments.map((s) => {
        const on = s.key === value;
        return (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(s.key)}
            className={`flex h-8 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium transition-colors ${on ? "bg-inverse text-on-inverse" : "text-ink-muted hover:bg-soft hover:text-ink"}`}
          >
            {s.label}
            {s.count !== undefined && (
              <span className={`num text-[12px] ${on ? "text-on-inverse-muted" : ""}`}>
                {s.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
