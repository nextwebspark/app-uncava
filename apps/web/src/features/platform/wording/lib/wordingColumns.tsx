import { createColumnHelper, tableFeatures, type ColumnPinningState, type ColumnVisibilityState } from "@tanstack/react-table";
import {
  DATA_GRID_FEATURES,
  DataGridCell,
  LOCAL_ROW_MODELS,
  type DataGridColumnLayout,
} from "../../../../components/ui/DataGrid";
import { formatInstantDate } from "../../../../lib/datetime/format";
import { compareDate, compareText } from "../../../../lib/gridSortFns";
import type { WordingEntry } from "../api/types";
import { WordingPill } from "../components/WordingPill";
import { WordingTextCell } from "../components/WordingText";
import { changedAtOf, changedByOf, KIND_LABELS, statusOf, SURFACE_LABELS } from "./wordingLabels";

interface WordingTableMeta {
  /** What the search holds, marked in the texts it found. */
  query: string;
  onOpen: (entry: WordingEntry) => void;
}

/** Every text arrives in one query, so the grid sorts and pages them itself. */
export const wordingTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  ...LOCAL_ROW_MODELS,
  columnMeta: {} as DataGridColumnLayout,
  tableMeta: {} as WordingTableMeta,
});

const helper = createColumnHelper<typeof wordingTableFeatures, WordingEntry>();

/** Never drawn: sorting by it keeps the rows as the search ranked them. */
export const BEST_MATCH = "match";

export const WORDING_COLUMNS = helper.columns([
  helper.accessor("servedText", {
    id: "text",
    header: "Text people read",
    enableHiding: false,
    meta: { share: 60, min: 340, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.servedText, b.original.servedText),
    cell: (info) => <WordingTextCell entry={info.row.original} query={info.table.options.meta?.query ?? ""} />,
  }),
  helper.accessor("page", {
    id: "page",
    header: "Page",
    meta: { share: 10, min: 130, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.page, b.original.page) || compareText(a.original.area, b.original.area),
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),
  helper.accessor("area", {
    id: "area",
    header: "Section",
    meta: { share: 12, min: 150, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.area, b.original.area),
    cell: (info) => <DataGridCell value={info.getValue()} muted />,
  }),
  helper.accessor("surface", {
    id: "surface",
    header: "Shown in",
    meta: { share: 0, min: 96, sortKind: "text" },
    sortFn: (a, b) => compareText(SURFACE_LABELS[a.original.surface], SURFACE_LABELS[b.original.surface]),
    cell: (info) => <DataGridCell value={SURFACE_LABELS[info.getValue()]} muted />,
  }),
  helper.accessor("kind", {
    id: "kind",
    header: "Kind",
    meta: { share: 0, min: 112, sortKind: "text" },
    sortFn: (a, b) => compareText(KIND_LABELS[a.original.kind], KIND_LABELS[b.original.kind]),
    cell: (info) => <DataGridCell value={KIND_LABELS[info.getValue()]} muted />,
  }),
  helper.display({
    id: "status",
    header: "Status",
    enableSorting: true,
    // Wide enough for "Shipped text changed".
    meta: { share: 0, min: 160, sortKind: "text" },
    sortFn: (a, b) => compareText(statusOf(a.original).label, statusOf(b.original).label),
    cell: (info) => {
      const { label, tone } = statusOf(info.row.original);
      return (
        <span className="flex">
          <WordingPill tone={tone}>{label}</WordingPill>
        </span>
      );
    },
  }),
  helper.accessor((entry) => changedAtOf(entry), {
    id: "changed",
    header: "Last change",
    meta: { share: 0, min: 104, sortKind: "date" },
    sortFn: (a, b) => compareDate(changedAtOf(a.original), changedAtOf(b.original)),
    cell: (info) => {
      const at = changedAtOf(info.row.original);
      return <DataGridCell value={at ? formatInstantDate(at) : null} muted />;
    },
  }),
  helper.accessor((entry) => changedByOf(entry), {
    id: "changedBy",
    header: "Changed by",
    meta: { share: 0, min: 140, sortKind: "text" },
    sortFn: (a, b) => compareText(changedByOf(a.original), changedByOf(b.original)),
    cell: (info) => <DataGridCell value={changedByOf(info.row.original)} muted />,
  }),
  helper.accessor("key", {
    id: "key",
    header: "Key",
    meta: { share: 16, min: 200, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.key, b.original.key),
    cell: (info) => <DataGridCell value={info.getValue()} muted />,
  }),
  helper.display({
    id: "actions",
    header: "",
    enableSorting: false,
    enableHiding: false,
    meta: { share: 0, min: 72, fixed: true },
    cell: (info) => (
      <button
        type="button"
        aria-label={`Edit ${info.row.original.page}, ${info.row.original.area}`}
        onClick={() => info.table.options.meta?.onOpen(info.row.original)}
        className="ml-auto block rounded-md border border-u-border-strong px-2.5 py-1 text-xs font-semibold text-u-text2 transition hover:border-u-text3 hover:bg-u-surface hover:text-u-text"
      >
        Edit
      </button>
    ),
  }),
  helper.display({
    id: BEST_MATCH,
    header: "Best match",
    enableSorting: true,
    enableHiding: false,
    meta: { share: 0, min: 96 },
    // Equal rows keep the order they were handed over in, which is the search's.
    sortFn: () => 0,
  }),
]);

export const WORDING_SORT_FIELDS = ["text", "page", "area", "surface", "kind", "status", "changed", "changedBy", "key"] as const;

export type WordingSortField = (typeof WORDING_SORT_FIELDS)[number];

/** The page already says Emails or Confidential reports, and the key is for whoever is asked about a text by it. */
export const WORDING_COLUMN_VISIBILITY: ColumnVisibilityState = { surface: false, key: false, changedBy: false };

export const WORDING_COLUMN_PINNING: ColumnPinningState = { start: ["text"], end: [] };
