import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, FullscreenButton } from "../../../../components/ui";
import { ColumnPicker, hideableColumnsOf } from "../../../../components/ui/ColumnPicker";
import { DataGrid } from "../../../../components/ui/DataGrid";
import { GridFilterButton } from "../../../../components/ui/GridFilters";
import { PaginationBar } from "../../../../components/ui/PaginationBar";
import { ToolbarSearch } from "../../../../components/ui/Toolbar";
import { cn } from "../../../../lib/cn";
import type { DataGridTextFilter } from "../../../../lib/gridFilters";
import { useAddressedPanel } from "../../../../lib/useAddressedPanel";
import { useColumnVisibility } from "../../../../lib/useColumnVisibility";
import { useDataGridTable } from "../../../../lib/useDataGridTable";
import { FULLSCREEN_PANEL, useFullscreen } from "../../../../lib/useFullscreen";
import { EMPTY_GRID_LAYOUT, layoutColumnsOf, useGridLayout } from "../../../../lib/useGridLayout";
import { useGridPaging } from "../../../../lib/useGridPaging";
import { useGridSort, WORKSPACE_SCOPE, type GridSort } from "../../../../lib/useGridSort";
import { filterSpec, useLocalGridFilters } from "../../../../lib/useLocalGridFilters";
import { isBelowTableWidth } from "../../../../lib/viewport";
import { useWording } from "../../../../lib/wording/useWording";
import type { WordingEntry, WordingKind, WordingSurface } from "../api/types";
import {
  BEST_MATCH,
  WORDING_COLUMN_PINNING,
  WORDING_COLUMN_VISIBILITY,
  WORDING_COLUMNS,
  WORDING_SORT_FIELDS,
  wordingTableFeatures,
  type WordingSortField,
} from "../lib/wordingColumns";
import { changedByOf, KIND_LABELS, statusLabelsOf, SURFACE_LABELS } from "../lib/wordingLabels";
import { holdsPhrase, indexWording, searchWording } from "../lib/wordingSearch";
import { platformWording } from "../wording";
import { WordingCard } from "./WordingCard";
import { WordingEditorDrawer } from "./WordingEditorDrawer";
import { WordingToolbar, type WordingToolbarState } from "./WordingToolbar";

const TEXTS = ["noMatch", "notRewordable", "hiddenByFilters", "closestOnly"] as const;

const NAMESPACE = "platform-wording";
const LAYOUT_COLUMNS = layoutColumnsOf(WORDING_COLUMNS);
const HIDEABLE_COLUMNS = hideableColumnsOf(WORDING_COLUMNS);
const DEFAULT_SORT = { field: "page", direction: "asc" } as const;
const BEST_MATCH_FIRST = { field: BEST_MATCH, direction: "asc" } as const;
const NO_ENTRIES: WordingEntry[] = [];
/** Longer than any text, so a whole dialog can be pasted. */
const LONGEST_SEARCH = 1000;

const CHECK_FILTERS = [
  filterSpec<WordingEntry, string>({ id: "page", label: "Page", valuesOf: (entry) => [entry.page] }),
  filterSpec<WordingEntry, WordingSurface>({
    id: "surface",
    label: "Shown in",
    valuesOf: (entry) => [entry.surface],
    labelOf: (surface) => SURFACE_LABELS[surface],
  }),
  filterSpec<WordingEntry, WordingKind>({
    id: "kind",
    label: "Kind",
    valuesOf: (entry) => [entry.kind],
    labelOf: (kind) => KIND_LABELS[kind],
  }),
  filterSpec<WordingEntry, string>({ id: "status", label: "Status", valuesOf: statusLabelsOf }),
  filterSpec<WordingEntry, string>({
    id: "changedBy",
    label: "Changed by",
    valuesOf: (entry) => {
      const name = changedByOf(entry);
      return name ? [name] : [];
    },
  }),
];

const PHRASE_FILTERS = [
  { id: "text", label: "Text people read", valueOf: (entry: WordingEntry) => entry.servedText },
  { id: "area", label: "Section", valueOf: (entry: WordingEntry) => entry.area },
  { id: "key", label: "Key", valueOf: (entry: WordingEntry) => entry.key },
];

/** Every text in the shared grid: found by what a reader saw, filtered by any column, opened to be reworded. */
export function WordingTexts({
  entries = NO_ENTRIES,
  loading,
  readFailed,
  toolbar,
  otherApprovers,
  onApprove,
}: {
  entries: WordingEntry[] | undefined;
  loading: boolean;
  readFailed: ReactNode;
  toolbar: WordingToolbarState;
  otherApprovers: number;
  /** Opens the review on one draft; absent for someone who may not publish. */
  onApprove?: (key: string) => void;
}) {
  const words = useWording(platformWording, TEXTS);
  const panel = useAddressedPanel("text");
  const [query, setQuery] = useState("");
  const [phrases, setPhrases] = useState<Record<string, string>>({});
  const [sort, setSort] = useGridSort<WordingSortField>(NAMESPACE, WORKSPACE_SCOPE, WORDING_SORT_FIELDS, DEFAULT_SORT);
  // A sort picked while searching holds while that search is typed on; another one starts at its best match again.
  const [searchSort, setSearchSort] = useState<GridSort<WordingSortField> | null>(null);
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(NAMESPACE, WORKSPACE_SCOPE, WORDING_COLUMN_VISIBILITY);
  const [layout, setLayout] = useGridLayout(NAMESPACE, LAYOUT_COLUMNS);
  const paging = useGridPaging();
  const [isFullscreen, toggleFullscreen] = useFullscreen();
  const [drawsCards] = useState(isBelowTableWidth);

  const index = useMemo(() => indexWording(entries), [entries]);
  const found = useMemo(() => searchWording(index, query), [index, query]);
  const holding = useMemo(
    () =>
      found.entries.filter((entry) =>
        PHRASE_FILTERS.every(({ id, valueOf }) => !phrases[id] || holdsPhrase(valueOf(entry), phrases[id])),
      ),
    [found, phrases],
  );
  const { rows, filters: checkFilters, key: checkKey, clear: clearChecks } = useLocalGridFilters(holding, CHECK_FILTERS);
  const filters = {
    ...Object.fromEntries(
      PHRASE_FILTERS.map(({ id, label }): [string, DataGridTextFilter] => [
        id,
        {
          label,
          value: phrases[id] ?? "",
          onChange: (value) => setPhrases((held) => ({ ...held, [id]: value })),
          placeholder: "Contains...",
          "aria-label": `Filter by ${label.toLowerCase()}`,
        },
      ]),
    ),
    ...checkFilters,
  };
  const isSearching = query.trim() !== "";
  const shownSort: GridSort<WordingSortField | typeof BEST_MATCH> = isSearching ? (searchSort ?? BEST_MATCH_FIRST) : sort;
  const visibility = useMemo(() => ({ ...columnVisibility, [BEST_MATCH]: false }), [columnVisibility]);

  const { reset: resetPage, clampTo } = paging;
  useEffect(() => {
    resetPage();
  }, [resetPage, query, phrases, sort, searchSort, checkKey]);
  useEffect(() => {
    clampTo(rows.length);
  }, [clampTo, rows.length]);

  const handleOpen = (entry: WordingEntry) => panel.open(entry.key);
  const handleSearch = (next: string) => {
    setQuery(next);
    const isTypedOn = next.trim() !== "" && (next.startsWith(query) || query.startsWith(next));
    if (!isTypedOn) setSearchSort(null);
  };
  const handleSort = (next: GridSort<WordingSortField | typeof BEST_MATCH>) => {
    const { field, direction } = next;
    if (field === BEST_MATCH) return;
    if (isSearching) setSearchSort({ field, direction });
    else setSort({ field, direction });
  };

  const table = useDataGridTable<typeof wordingTableFeatures, WordingEntry, WordingSortField | typeof BEST_MATCH>({
    features: wordingTableFeatures,
    columns: WORDING_COLUMNS,
    data: rows,
    getRowId: (entry) => entry.key,
    pinning: WORDING_COLUMN_PINNING,
    sort: shownSort,
    onSortChange: handleSort,
    columnVisibility: visibility,
    onColumnVisibilityChange: setColumnVisibility,
    layout,
    onLayoutChange: setLayout,
    pagination: paging.pagination,
    onPaginationChange: paging.onPaginationChange,
    meta: { query, onOpen: handleOpen },
  });

  const open = entries.find((entry) => entry.key === panel.value) ?? null;
  const sameText = open ? entries.filter((entry) => entry.key !== open.key && entry.servedText === open.servedText) : [];
  const isHiddenByFilters = isSearching && found.entries.length > 0;
  const showsAll = isSearching && !isHiddenByFilters;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", isFullscreen && FULLSCREEN_PANEL)}>
      <WordingToolbar
        {...toolbar}
        search={
          <>
            <ToolbarSearch
              value={query}
              onChange={handleSearch}
              label="Search wording"
              placeholder="Paste or type what you read..."
              maxLength={LONGEST_SEARCH}
              onEnter={() => {
                const [first] = table.getRowModel().rows;
                if (isSearching && first) handleOpen(first.original);
              }}
              className="flex-[1_1_320px] sm:max-w-[400px]"
            />
            <GridFilterButton
              filters={filters}
              resultLabel={`${rows.length.toLocaleString("en-GB")} of ${textCount(found.entries.length)}`}
            />
          </>
        }
        columns={
          // Below `md` the texts are cards, which have no columns to pick.
          <div className="hidden md:block">
            <ColumnPicker
              variant="toolbar"
              columns={HIDEABLE_COLUMNS}
              visibility={columnVisibility}
              defaults={WORDING_COLUMN_VISIBILITY}
              onChange={setColumnVisibility}
              onResetLayout={() => setLayout(EMPTY_GRID_LAYOUT)}
            />
          </div>
        }
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3 max-md:overflow-y-auto sm:p-5">
        <p role="status" className={found.isClosest && rows.length > 0 ? "flex-none text-body text-u-text2" : "sr-only"}>
          {found.isClosest && rows.length > 0 ? words.closestOnly() : isSearching ? `${textCount(rows.length)} found` : ""}
        </p>
        <DataGrid
          table={table}
          label="Wording"
          layout={layout}
          onLayoutChange={setLayout}
          loading={loading}
          error={!!readFailed}
          errorMessage={readFailed}
          emptyMessage={
            <div className="mx-auto max-w-[520px] font-sans">
              {isHiddenByFilters
                ? words.hiddenByFilters({ texts: textCount(found.entries.length) })
                : isSearching
                  ? words.notRewordable()
                  : words.noMatch()}
              <Button
                size="xs"
                variant="secondary"
                className="mx-auto mt-3"
                onClick={() => {
                  setPhrases({});
                  clearChecks();
                  // Kept when it does find texts elsewhere: those are what clearing the filters is for.
                  if (showsAll) handleSearch("");
                }}
              >
                {showsAll ? "Show all texts" : "Clear filters"}
              </Button>
            </div>
          }
          onRowClick={handleOpen}
          activeRowId={panel.value}
          columnFilters={filters}
          renderCard={drawsCards ? (entry) => <WordingCard entry={entry} query={query} onOpen={handleOpen} /> : undefined}
        />
        <PaginationBar
          page={paging.page}
          size={paging.size}
          totalCount={loading || readFailed ? undefined : rows.length}
          onPage={paging.setPage}
          onSize={paging.setSize}
          trailing={<FullscreenButton active={isFullscreen} onToggle={toggleFullscreen} />}
        />
      </div>

      {open && (
        <WordingEditorDrawer
          key={open.key}
          entry={open}
          sameText={sameText}
          onOpen={panel.step}
          otherApprovers={otherApprovers}
          onApprove={onApprove}
          onClose={panel.close}
        />
      )}
    </div>
  );
}

function textCount(count: number): string {
  return `${count.toLocaleString("en-GB")} ${count === 1 ? "text" : "texts"}`;
}
