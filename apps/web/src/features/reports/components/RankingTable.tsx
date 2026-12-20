import { createColumnHelper, tableFeatures, type ColumnPinningState } from "@tanstack/react-table";
import { type ReactNode, useMemo, useState } from "react";
import { DATA_GRID_FEATURES, DataGrid, type DataGridColumnLayout } from "../../../components/ui/DataGrid";
import { GridFilterButton } from "../../../components/ui/GridFilters";
import { SelectionCheckbox } from "../../../components/ui/SelectionCheckbox";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { cn } from "../../../lib/cn";
import type { DataGridColumnFilter } from "../../../lib/gridFilters";
import { compareNumber, compareText } from "../../../lib/gridSortFns";
import { useDataGridTable } from "../../../lib/useDataGridTable";
import { layoutColumnsOf, useGridLayout } from "../../../lib/useGridLayout";
import type { GridSort } from "../../../lib/useGridSort";
import { CandidateAvatar } from "../../candidates/components/CandidateAvatar";
import type { RankedRow } from "../lib/ranking";
import { rankShiftLabel, signedPoints, unscoredLabel, wholeNumber } from "../lib/rankingWording";
import { reportsWording } from "../wording";

interface RankingTableMeta {
  projectId: string;
  onOpen: (candidateId: string) => void;
}

const rankingTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  columnMeta: {} as DataGridColumnLayout,
  tableMeta: {} as RankingTableMeta,
});

const helper = createColumnHelper<typeof rankingTableFeatures, RankedRow>();

const NUMBER_CELL = "font-u-num text-body tabular-nums";

const rankingColumns = () =>
  helper.columns([
  helper.accessor((row) => row.candidate.fullName, {
    id: "candidate",
    header: reportsWording.text("rankingTable.columnCandidate"),
    enableHiding: false,
    meta: { share: 2, min: 160, sortKind: "text" },
    cell: (info) => <CandidateCell row={info.row.original} meta={info.table.options.meta} />,
  }),
  helper.accessor((row) => row.rank, {
    id: "rank",
    header: reportsWording.text("rankingTable.columnRank"),
    enableHiding: false,
    meta: { share: 0, min: 64, fixed: true, sortKind: "number" },
    cell: (info) => <span className={cn(NUMBER_CELL, "text-u-text2")}>{info.row.original.rank}</span>,
  }),
  helper.accessor((row) => row.baselineTotal, {
    id: "baseline",
    header: reportsWording.text("rankingTable.columnBaseline"),
    enableHiding: false,
    meta: { share: 1, min: 76, sortKind: "number" },
    cell: (info) => <span className={cn(NUMBER_CELL, "text-u-text2")}>{wholeNumber(info.row.original.baselineTotal)}</span>,
  }),
  helper.accessor((row) => row.total, {
    id: "scenario",
    header: reportsWording.text("rankingTable.columnScenario"),
    enableHiding: false,
    meta: { share: 1, min: 80, sortKind: "number" },
    cell: (info) => (
      <span className={cn(NUMBER_CELL, "font-semibold text-u-inferred")}>{wholeNumber(info.row.original.total)}</span>
    ),
  }),
  helper.accessor((row) => row.rankShift, {
    id: "rankShift",
    header: reportsWording.text("rankingTable.columnRankShift"),
    enableHiding: false,
    meta: { share: 1, min: 84, sortKind: "number" },
    cell: (info) => <RankShift shift={info.row.original.rankShift} />,
  }),
  helper.accessor((row) => row.scoreShift, {
    id: "scoreShift",
    header: reportsWording.text("rankingTable.columnScoreShift"),
    enableHiding: false,
    meta: { share: 1, min: 88, sortKind: "number" },
    cell: (info) => <span className={cn(NUMBER_CELL, "text-u-text2")}>{signedPoints(Math.round(info.row.original.total) - Math.round(info.row.original.baselineTotal))}</span>,
  }),
]);

const PINNING: ColumnPinningState = { start: ["candidate"], end: [] };

type RankingSortField = "candidate" | "rank" | "baseline" | "scenario" | "rankShift" | "scoreShift";

const RANKING_ORDER: GridSort<RankingSortField> = { field: "scenario", direction: "desc" };

/** Ascending only, as `gridSortFns` asks; a tie keeps the ranking's own order, since the sort is stable. */
const COMPARE: Record<RankingSortField, (left: RankedRow, right: RankedRow) => number> = {
  candidate: (left, right) => compareText(left.candidate.fullName, right.candidate.fullName),
  rank: (left, right) => compareNumber(left.rank, right.rank),
  baseline: (left, right) => compareNumber(left.baselineTotal, right.baselineTotal),
  scenario: (left, right) => compareNumber(left.total, right.total),
  rankShift: (left, right) => compareNumber(left.rankShift, right.rankShift),
  scoreShift: (left, right) => compareNumber(left.scoreShift, right.scoreShift),
};

const isRankingOrder = (sort: GridSort<RankingSortField>) =>
  sort.field === RANKING_ORDER.field && sort.direction === RANKING_ORDER.direction;

function sortedRows(rows: readonly RankedRow[], sort: GridSort<RankingSortField>): readonly RankedRow[] {
  if (isRankingOrder(sort)) return rows;
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => direction * COMPARE[sort.field](left, right));
}

function matches(row: RankedRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const { fullName, title, companyName } = row.candidate;
  return [fullName, title, companyName].some((value) => value?.toLowerCase().includes(needle));
}

/**
 * "How the shortlist changes": the pool in the scenario's order beside where the baseline put each one. Drawn on the
 * page rather than in a report card, since the grid's own frame is the card.
 */
export function RankingTable({
  projectId,
  rows,
  selectedIds,
  notAssessedCount,
  onToggle,
  onClearSelection,
  onOpen,
  filters,
}: {
  projectId: string;
  rows: readonly RankedRow[];
  selectedIds: readonly string[];
  notAssessedCount: number;
  onToggle: (candidateId: string) => void;
  onClearSelection: () => void;
  onOpen: (candidateId: string) => void;
  /** The pool's own filters, at the card's right like every report card's scope controls. */
  filters?: ReactNode;
}) {
  const columns = useMemo(rankingColumns, []);
  const layoutColumns = useMemo(() => layoutColumnsOf(columns), [columns]);
  const [layout, setLayout] = useGridLayout("report.ranking.v2", layoutColumns);
  const [sort, setSort] = useState(RANKING_ORDER);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => sortedRows(rows.filter((row) => matches(row, query)), sort), [rows, query, sort]);
  const table = useDataGridTable<typeof rankingTableFeatures, RankedRow, RankingSortField>({
    features: rankingTableFeatures,
    columns,
    data: shown,
    getRowId: (row) => row.candidate.candidateId,
    pinning: PINNING,
    sort,
    onSortChange: setSort,
    layout,
    onLayoutChange: setLayout,
    meta: { projectId, onOpen },
  });

  const columnFilters: Record<string, DataGridColumnFilter> = {
    candidate: {
      label: reportsWording.text("rankingTable.candidate"),
      value: query,
      onChange: setQuery,
      placeholder: reportsWording.text("rankingTable.nameTitleOrCompany"),
      "aria-label": reportsWording.text("rankingTable.filterByCandidate"),
    },
  };

  const selected = rows.filter((row) => selectedIds.includes(row.candidate.candidateId));
  const selectionText =
    selected.length === 2
      ? reportsWording.text("rankingTable.fullNameFullName2ComparedBelow", {
        fullName: selected[0].candidate.fullName,
        fullName2: selected[1].candidate.fullName,
      })
      : selected.length === 1
        ? reportsWording.text("rankingTable.tickOneMoreToCompare", { fullName: selected[0].candidate.fullName })
        : reportsWording.text("rankingTable.tickTwoCandidatesToCompare");
  const checkbox = (row: RankedRow) => (
    <SelectionCheckbox
      checked={selectedIds.includes(row.candidate.candidateId)}
      label={reportsWording.text("rankingTable.compareFullName", { fullName: row.candidate.fullName })}
      onChange={() => onToggle(row.candidate.candidateId)}
    />
  );

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-start justify-between gap-3.5">
        <div>
          <h2 className="text-lead font-bold">{reportsWording.text("rankingTable.howTheShortlistChanges")}</h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-note text-u-text3">
            <span>
              {reportsWording.text("rankingTable.summary", {
                filtered: shown.length < rows.length ? "yes" : "no",
                shown: shown.length,
                total: rows.length,
                notAssessed: notAssessedCount,
              })}
            </span>
            {!isRankingOrder(sort) && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setSort(RANKING_ORDER)}
                  className="text-u-accent underline-offset-2 transition hover:underline"
                >
                  {reportsWording.text("rankingTable.backToRankingOrder")}
                </button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GridFilterButton filters={columnFilters} resultLabel={reportsWording.text("rankingTable.shownCountOfRowsCountCandidates", {
            shownCount: shown.length,
            rowsCount: rows.length,
          })} />
          {filters}
        </div>
      </div>
      <div className="mt-3.5">
        <DataGrid
          table={table}
          label={reportsWording.text("rankingTable.candidateRanking")}
          fit="content"
          layout={layout}
          onLayoutChange={setLayout}
          loading={false}
          error={false}
          errorMessage={reportsWording.text("rankingTable.theRankingCouldNotBe")}
          emptyMessage={reportsWording.text("rankingTable.noCandidateMatchesTheseFilters")}
          columnFilters={columnFilters}
          headerLead={<span aria-hidden="true" className="size-4 flex-none" />}
          rowLead={checkbox}
          renderCard={(row) => <RankingCard row={row} checkbox={checkbox(row)} meta={{ projectId, onOpen }} />}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-note">
        <span className="font-semibold text-u-inferred">
          {reportsWording.text("rankingTable.selectedCountSelected", {
            selectedCount: selected.length,
          })}
        </span>
        <span className="flex-1 text-u-text3">{selectionText}</span>
        {selected.length > 0 && (
          <button type="button" onClick={onClearSelection} className="text-u-text2 transition hover:text-u-text">
            {reportsWording.text("rankingTable.clearSelection")}
          </button>
        )}
      </div>
      <p className="mt-3 border-t border-dashed border-u-border-strong pt-3 text-note italic leading-relaxed text-u-text2">
        {reportsWording.text("rankingTable.bothLevelsOfWeightingAre")}
      </p>
    </section>
  );
}

function CandidateCell({ row, meta }: { row: RankedRow; meta?: RankingTableMeta }) {
  const { candidate } = row;
  const flags = flagsOf(row);
  const subtitle = flags || [candidate.title, candidate.companyName].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 items-center gap-2">
      {meta && (
        <CandidateAvatar
          projectId={meta.projectId}
          candidate={{ id: candidate.candidateId, fullName: candidate.fullName, enrichedAt: candidate.enrichedAt }}
          size="md"
        />
      )}
      <button
        type="button"
        onClick={() => meta?.onOpen(candidate.candidateId)}
        title={reportsWording.text("common.openAssessment")}
        className="flex w-full min-w-0 flex-col text-start transition hover:text-u-accent"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <TruncatedText value={candidate.fullName} className="block min-w-0 font-sans text-body font-medium" />
          {candidate.assessment.status !== "reviewed" && (
            <span className="flex-none rounded bg-u-raised px-1.5 py-px text-meta font-medium text-u-text2">
              {reportsWording.text("rankingTable.draft")}
            </span>
          )}
        </span>
        {subtitle && (
          <TruncatedText
            value={subtitle}
            className={cn("block font-sans text-meta", flags ? "text-u-signal" : "text-u-text3")}
          />
        )}
      </button>
    </span>
  );
}

/** What stands against reading the total at face value, said in place of the role line where there is any. */
function flagsOf(row: RankedRow): string {
  const { processingRestricted, outOfProcess } = row.candidate;
  return [
    row.unscoredCount > 0 ? unscoredLabel(row.unscoredCount, row.candidate.assessment.unconfirmedCount) : null,
    outOfProcess ? reportsWording.text("rankingTable.outOfProcess") : null,
    processingRestricted ? reportsWording.text("rankingTable.processingRestricted") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function RankShift({ shift }: { shift: number }) {
  return (
    <span className={cn("text-body", shift > 0 ? "text-u-direct" : shift < 0 ? "text-u-signal" : "text-u-text3")}>
      {rankShiftLabel(shift)}
    </span>
  );
}

function RankingCard({ row, checkbox, meta }: { row: RankedRow; checkbox: ReactNode; meta: RankingTableMeta }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-u-border-strong bg-u-surface p-3.5">
      {checkbox}
      <div className="min-w-0 flex-1">
        <CandidateCell row={row} meta={meta} />
      </div>
      <div className="flex flex-col items-end gap-0.5">
        <span className={cn(NUMBER_CELL, "font-semibold text-u-inferred")}>{wholeNumber(row.total)}</span>
        <RankShift shift={row.rankShift} />
      </div>
    </div>
  );
}
