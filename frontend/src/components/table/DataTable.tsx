// The one table component (G3): search, sortable headings, row click, Edit and Delete on
// hover and focus, and the empty search state. Rows come in as a prop, so data loading
// stays outside (Concern 12).
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Button, IconButton } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { SearchBox } from "../ui/SearchBox";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
});

export interface Column<T> {
  id: string;
  header: string;
  /** The value used to sort and search. */
  value: (row: T) => string | number | null | undefined;
  /** How the cell looks; defaults to the value. */
  cell?: (row: T) => ReactNode;
  /** Numbers sort as numbers and sit right-aligned in JetBrains Mono. */
  numeric?: boolean;
  /** Included in the search box. */
  searchable?: boolean;
  width?: string;
  /** Long text past this width ends in an ellipsis, with the whole text on hover. */
  maxWidth?: string;
}

export interface DataTableProps<T extends RowData> {
  rows: T[];
  columns: Column<T>[];
  rowId: (row: T) => number;
  /** "contacts", for "No contacts match ‘xyz’". */
  noun: string;
  searchPlaceholder: string;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  rowLabel: (row: T) => string;
  toolbar?: ReactNode;
  emptyMessage?: ReactNode;
  initialSort?: SortingState;
}

export function DataTable<T extends RowData>({
  rows,
  columns,
  rowId,
  noun,
  searchPlaceholder,
  onOpen,
  onEdit,
  onDelete,
  rowLabel,
  toolbar,
  emptyMessage,
  initialSort = [],
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [search, setSearch] = useState("");

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const columnDefs = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>();
    return helper.columns(
      columns.map((c) =>
        helper.accessor(
          (row: T) => {
            const v = c.value(row);
            return v === null || v === "" ? undefined : v;
          },
          {
            id: c.id,
            header: c.header,
            sortFn: c.numeric ? "basic" : "text",
            sortUndefined: "last",
            sortDescFirst: false,
          },
        ),
      ),
    );
  }, [columns]);

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    getRowId: (row: T) => String(rowId(row)),
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    onGlobalFilterChange: (updater: unknown) =>
      setSearch((prev) =>
        typeof updater === "function"
          ? (updater as (p: string) => string)(prev)
          : String(updater ?? ""),
      ),
    enableSortingRemoval: false,
    getColumnCanGlobalFilter: (column: { id: string }) => !!byId.get(column.id)?.searchable,
    globalFilterFn: (
      row: { getValue: (id: string) => unknown },
      columnId: string,
      filter: unknown,
    ) => {
      const needle = String(filter ?? "")
        .trim()
        .toLowerCase();
      if (!needle) return true;
      const v = row.getValue(columnId);
      return v != null && String(v).toLowerCase().includes(needle);
    },
  } as never) as unknown as TableApi<T>;

  const visible = table.getRowModel().rows;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <SearchBox value={search} onChange={setSearch} placeholder={searchPlaceholder} />
        {toolbar}
      </div>
      <div className="overflow-x-auto rounded-[18px] bg-panel">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {columns.map((c) => {
                const column = table.getColumn(c.id);
                const sorted = column?.getIsSorted() ?? false;
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={
                      sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"
                    }
                    className={`h-12 px-1.5 text-[12px] min-[1400px]:px-3 font-semibold whitespace-nowrap text-ink-muted first:pl-5 min-[1400px]:first:pl-6 ${c.numeric ? "text-right" : ""}`}
                    style={{ width: c.width }}
                  >
                    <button
                      type="button"
                      onClick={() => column?.toggleSorting(sorted === "asc")}
                      className={`inline-flex items-center gap-1 rounded-md hover:text-ink ${sorted ? "text-ink" : ""} ${c.numeric ? "flex-row-reverse" : ""}`}
                    >
                      {c.header}
                      {sorted === "asc" && <ArrowUp size={13} aria-label="sorted ascending" />}
                      {sorted === "desc" && <ArrowDown size={13} aria-label="sorted descending" />}
                    </button>
                  </th>
                );
              })}
              <th className="w-[76px] min-[1400px]:w-[88px]">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const row = r.original;
              return (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onClick={() => onOpen(row)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget) onOpen(row);
                  }}
                  className="group h-[52px] cursor-pointer outline-none hover:bg-soft focus-visible:bg-soft [&+tr]:shadow-[inset_0_1px_0_var(--color-hairline)]"
                >
                  {columns.map((c) => (
                    <td
                      key={c.id}
                      className={`px-1.5 text-[14px] whitespace-nowrap first:pl-5 min-[1400px]:px-3 min-[1400px]:first:pl-6 ${c.numeric ? "num text-right" : ""}`}
                    >
                      {c.maxWidth ? (
                        <div
                          className="max-w-(--max) truncate"
                          style={{ "--max": c.maxWidth } as CSSProperties}
                          title={String(c.value(row) ?? "")}
                        >
                          {c.cell
                            ? c.cell(row)
                            : (c.value(row) ?? <span className="text-ink-muted">—</span>)}
                        </div>
                      ) : c.cell ? (
                        c.cell(row)
                      ) : (
                        (c.value(row) ?? <span className="text-ink-muted">—</span>)
                      )}
                    </td>
                  ))}
                  <td className="pr-3 text-right min-[1400px]:pr-4">
                    <div className="inline-flex gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-within:opacity-100">
                      <IconButton
                        label={`Edit ${rowLabel(row)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(row);
                        }}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton
                        label={`Delete ${rowLabel(row)}`}
                        tone="danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(row);
                        }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 &&
          (search.trim() ? (
            <EmptyState
              message={
                <>
                  No {noun} match ‘{search.trim()}’
                </>
              }
              action={
                <Button variant="ghost" size="sm" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState message={emptyMessage ?? <>No {noun} yet.</>} />
          ))}
      </div>
    </div>
  );
}

// The slice of the v9 table API this component uses, so its generics stay in here.
interface TableApi<T> {
  getRowModel: () => { rows: { id: string; original: T }[] };
  getColumn: (
    id: string,
  ) =>
    | { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (desc?: boolean) => void }
    | undefined;
}
