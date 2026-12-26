import { createColumnHelper, tableFeatures, type ColumnPinningState } from "@tanstack/react-table";
import {
  DATA_GRID_FEATURES,
  DataGridCell,
  LOCAL_ROW_MODELS,
  type DataGridColumnLayout,
} from "../../../components/ui/DataGrid";
import { Avatar } from "../../../components/ui";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { cn } from "../../../lib/cn";
import { compareDate, compareText } from "../../../lib/gridSortFns";
import type { CompanyPerson } from "../api/types";
import { OwnerCell, RelationshipChip } from "../components/CompanyChips";
import { decisionRoleLabel, lastContactLabel, RELATIONSHIPS } from "./companyLabels";
import type { PersonAtCompany } from "./companyViews";

export const companyPeopleTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  ...LOCAL_ROW_MODELS,
  columnMeta: {} as DataGridColumnLayout,
});

const helper = createColumnHelper<typeof companyPeopleTableFeatures, PersonAtCompany>();

export const COMPANY_PEOPLE_SORT_FIELDS = ["name", "company", "part", "status", "owner", "lastContact"] as const;

export type CompanyPeopleSortField = (typeof COMPANY_PEOPLE_SORT_FIELDS)[number];

export const COMPANY_PEOPLE_COLUMN_PINNING: ColumnPinningState = { start: ["name"], end: [] };

export function contactDetailsLabel(person: Pick<CompanyPerson, "hasEmail" | "hasPhone">): string {
  if (person.hasEmail && person.hasPhone) return "Email and phone";
  if (person.hasEmail) return "Email";
  return person.hasPhone ? "Phone" : "Not found";
}

export const COMPANY_PEOPLE_COLUMNS = helper.columns([
  helper.accessor((row) => row.person.fullName, {
    id: "name",
    header: "Person",
    enableHiding: false,
    meta: { share: 1, min: 270, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.person.fullName, b.original.person.fullName),
    cell: (info) => {
      const { person } = info.row.original;
      return (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar id={person.personId} name={person.fullName} size="lg" />
          <span className="min-w-0">
            <TruncatedText value={person.fullName} className="block font-sans text-body font-semibold text-u-text" />
            <TruncatedText
              value={[person.title, person.placedByUs && "placed by us"].filter(Boolean).join(" · ")}
              className="block font-sans text-meta text-u-text3"
            />
          </span>
        </span>
      );
    },
  }),
  helper.accessor((row) => row.company.name, {
    id: "company",
    header: "Company",
    meta: { share: 0, min: 190, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.company.name, b.original.company.name),
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),
  helper.accessor((row) => decisionRoleLabel(row.person.decisionRole), {
    id: "part",
    header: "Part",
    meta: { share: 0, min: 130, sortKind: "text" },
    sortFn: (a, b) =>
      compareText(decisionRoleLabel(a.original.person.decisionRole), decisionRoleLabel(b.original.person.decisionRole)),
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),
  helper.accessor((row) => row.company.relationship, {
    id: "status",
    header: "Company status",
    meta: { share: 0, min: 138, sortKind: "text" },
    sortFn: (a, b) =>
      compareText(
        RELATIONSHIPS[a.original.company.relationship].label,
        RELATIONSHIPS[b.original.company.relationship].label,
      ),
    cell: (info) => <RelationshipChip relationship={info.getValue()} />,
  }),
  helper.accessor((row) => row.company.owner?.name ?? null, {
    id: "owner",
    header: "Owner",
    meta: { share: 0, min: 158, sortKind: "text" },
    sortFn: (a, b) => compareText(a.original.company.owner?.name, b.original.company.owner?.name),
    cell: (info) => <OwnerCell owner={info.row.original.company.owner} />,
  }),
  helper.accessor((row) => row.person.lastContact?.at ?? null, {
    id: "lastContact",
    header: "Last contact",
    meta: { share: 0, min: 150, sortKind: "date" },
    sortFn: (a, b) => compareDate(a.original.person.lastContact?.at, b.original.person.lastContact?.at),
    cell: (info) => (
      <span
        className={cn("truncate text-note", info.row.original.person.lastContact ? "text-u-text2" : "text-u-signal")}
      >
        {lastContactLabel(info.row.original.person.lastContact)}
      </span>
    ),
  }),
  helper.display({
    id: "contact",
    header: "Contact details",
    enableSorting: false,
    meta: { share: 0, min: 150 },
    cell: (info) => {
      const { person } = info.row.original;
      if (person.doNotContact) return <span className="text-note font-medium text-u-offlimits">Do not contact</span>;
      return <DataGridCell value={contactDetailsLabel(person)} muted={!person.hasEmail && !person.hasPhone} />;
    },
  }),
]);
