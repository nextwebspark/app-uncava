import { createColumnHelper, tableFeatures, type ColumnPinningState, type ColumnVisibilityState } from "@tanstack/react-table";
import type { ReactNode } from "react";
import {
  DATA_GRID_FEATURES,
  DataGridCell,
  LOCAL_ROW_MODELS,
  type DataGridColumnLayout,
} from "../../../components/ui/DataGrid";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { cn } from "../../../lib/cn";
import { compareDate, compareNumber, compareText } from "../../../lib/gridSortFns";
import type { CompanyRelationship, CompanyRow } from "../api/types";
import { DecisionMakersCell, OffLimitsChip, OwnerCell, RelationshipChip } from "../components/CompanyChips";
import { companyContext, contactDate } from "./companyLabels";

export const companyTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  ...LOCAL_ROW_MODELS,
  columnMeta: {} as DataGridColumnLayout,
});

const helper = createColumnHelper<typeof companyTableFeatures, CompanyRow>();

export const COMPANY_SORT_FIELDS = [
  "name",
  "status",
  "owner",
  "decisionMakers",
  "lastContact",
  "meetings",
  "offLimits",
] as const;

export type CompanySortField = (typeof COMPANY_SORT_FIELDS)[number];

export const COMPANY_COLUMN_VISIBILITY: ColumnVisibilityState = {};
export const COMPANY_COLUMN_PINNING: ColumnPinningState = { start: ["name"], end: [] };

/** The firm's live clients first, then who it is after, then who it used to serve. */
const STATUS_RANK: Readonly<Record<CompanyRelationship, number>> = { ACTIVE_CLIENT: 0, PROSPECT: 1, PAST_CLIENT: 2 };

/** A live search has no date to sort by, so it goes after every company that has one. */
function offLimitsOrder(company: CompanyRow): string | null {
  return company.offLimits && (company.offLimits.until ?? "9999-01-01");
}

export function companyColumns(actions: (company: CompanyRow) => ReactNode) {
  return helper.columns([
    helper.accessor("name", {
      id: "name",
      header: "Company",
      enableHiding: false,
      meta: { share: 1, min: 220, sortKind: "text" },
      sortFn: (a, b) => compareText(a.original.name, b.original.name),
      cell: (info) => {
        const company = info.row.original;
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <CompanyLogo name={company.name} logo={company.logoUrl} size={28} />
            <span className="min-w-0">
              <TruncatedText value={company.name} className="block font-sans text-body font-semibold text-u-text" />
              <TruncatedText value={companyContext(company)} className="block font-sans text-meta text-u-text3" />
            </span>
          </span>
        );
      },
    }),
    helper.display({
      id: "actions",
      header: "Actions",
      enableSorting: false,
      enableHiding: false,
      meta: { share: 0, min: 64, fixed: true },
      cell: (info) => actions(info.row.original),
    }),
    helper.accessor("relationship", {
      id: "status",
      header: "Status",
      meta: { share: 0, min: 112 },
      sortFn: (a, b) => STATUS_RANK[a.original.relationship] - STATUS_RANK[b.original.relationship],
      cell: (info) => <RelationshipChip relationship={info.getValue()} />,
    }),
    helper.display({
      id: "owner",
      header: "Owner",
      enableSorting: true,
      meta: { share: 0, min: 136, sortKind: "text" },
      sortFn: (a, b) => compareText(a.original.owner?.name, b.original.owner?.name),
      cell: (info) => <OwnerCell owner={info.row.original.owner} />,
    }),
    helper.accessor("decisionMakerCount", {
      id: "decisionMakers",
      header: "Decision-makers",
      meta: { share: 0, min: 130, sortKind: "number" },
      sortFn: (a, b) => compareNumber(a.original.decisionMakerCount, b.original.decisionMakerCount),
      cell: (info) => <DecisionMakersCell company={info.row.original} />,
    }),
    helper.accessor((company) => company.lastContact?.at ?? null, {
      id: "lastContact",
      header: "Last contact",
      meta: { share: 0, min: 104, sortKind: "date" },
      sortFn: (a, b) => compareDate(a.original.lastContact?.at, b.original.lastContact?.at),
      cell: (info) => <LastContactCell company={info.row.original} />,
    }),
    helper.accessor("meetingsInYear", {
      id: "meetings",
      header: "Meetings 12m",
      meta: { share: 0, min: 110, sortKind: "number" },
      sortFn: (a, b) => compareNumber(a.original.meetingsInYear, b.original.meetingsInYear),
      cell: (info) => <DataGridCell value={String(info.getValue())} />,
    }),
    helper.accessor((company) => offLimitsOrder(company), {
      id: "offLimits",
      header: "Sourcing off-limits",
      meta: { share: 0, min: 150, sortKind: "date" },
      sortFn: (a, b) => compareDate(offLimitsOrder(a.original), offLimitsOrder(b.original)),
      cell: (info) => <OffLimitsChip offLimits={info.row.original.offLimits} />,
    }),
  ]);
}

function LastContactCell({ company }: { company: CompanyRow }) {
  return (
    <span
      className={cn("font-mono text-note", company.lastContact && !company.goneQuiet ? "text-u-text2" : "text-u-signal")}
    >
      {company.lastContact ? contactDate(company.lastContact.at) : "Never"}
    </span>
  );
}
