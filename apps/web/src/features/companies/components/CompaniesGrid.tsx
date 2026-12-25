import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "../../../components/ui";
import { ColumnPicker, hideableColumnsOf } from "../../../components/ui/ColumnPicker";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { DataGrid } from "../../../components/ui/DataGrid";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { useAddressedGridPaging } from "../../../lib/useGridPaging";
import { useColumnVisibility } from "../../../lib/useColumnVisibility";
import { useDataGridTable } from "../../../lib/useDataGridTable";
import { EMPTY_GRID_LAYOUT, layoutColumnsOf, useGridLayout } from "../../../lib/useGridLayout";
import { useGridSort, WORKSPACE_SCOPE } from "../../../lib/useGridSort";
import { isBelowTableWidth } from "../../../lib/viewport";
import type { CompanyRow } from "../api/types";
import {
  COMPANY_COLUMN_PINNING,
  COMPANY_COLUMN_VISIBILITY,
  COMPANY_SORT_FIELDS,
  companyColumns,
  companyTableFeatures,
  type CompanySortField,
} from "../lib/companyColumns";
import {
  COMPANY_PEOPLE_COLUMN_PINNING,
  COMPANY_PEOPLE_COLUMNS,
  COMPANY_PEOPLE_SORT_FIELDS,
  companyPeopleTableFeatures,
  type CompanyPeopleSortField,
} from "../lib/companyPeopleColumns";
import { contactDate, countedCompanies, countedPeople, lastContactLabel } from "../lib/companyLabels";
import type { CompanyDialogKind } from "../lib/companyDialog";
import type { PersonAtCompany } from "../lib/companyViews";
import { companyDirectoryWording } from "../wording";
import { RelationshipChip } from "./CompanyChips";
import { CompanyRowActions } from "./CompanyRowActions";

const HIDEABLE_COMPANY_COLUMNS = hideableColumnsOf(companyColumns(() => null));
const COMPANY_LAYOUT_COLUMNS = layoutColumnsOf(companyColumns(() => null));
const PEOPLE_LAYOUT_COLUMNS = layoutColumnsOf(COMPANY_PEOPLE_COLUMNS);

export interface ListFrame {
  /** The search and the Companies | People switch, drawn first in the list's own strip. */
  controls: ReactNode;
  /** Drawn in place of the rows when none match. */
  empty: ReactNode;
  /** What the rows answer: a change of it starts again at the first page. */
  question: string;
}

export function CompaniesGrid({
  frame,
  companies,
  onOpen,
  onDialog,
}: {
  frame: ListFrame;
  companies: CompanyRow[];
  onOpen: (companyId: string) => void;
  onDialog: (company: CompanyRow, kind: CompanyDialogKind) => void;
}) {
  const [sort, setSort] = useGridSort<CompanySortField>("companyDirectory", WORKSPACE_SCOPE, COMPANY_SORT_FIELDS, {
    field: "name",
    direction: "asc",
  });
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(
    "companyDirectory",
    WORKSPACE_SCOPE,
    COMPANY_COLUMN_VISIBILITY,
  );
  const [layout, setLayout] = useGridLayout("companyDirectory", COMPANY_LAYOUT_COLUMNS);
  const [asCards] = useState(isBelowTableWidth);
  const paging = usePagesOf(companies.length, `${frame.question}:${sort.field}:${sort.direction}`);
  const columns = useMemo(
    () => companyColumns((company) => <CompanyRowActions company={company} onDialog={(kind) => onDialog(company, kind)} />),
    [onDialog],
  );
  const table = useDataGridTable<typeof companyTableFeatures, CompanyRow, CompanySortField>({
    features: companyTableFeatures,
    columns,
    data: companies,
    getRowId: (company) => company.id,
    pinning: COMPANY_COLUMN_PINNING,
    sort,
    onSortChange: setSort,
    columnVisibility,
    onColumnVisibilityChange: setColumnVisibility,
    layout,
    onLayoutChange: setLayout,
    pagination: paging.pagination,
    onPaginationChange: paging.onPaginationChange,
  });

  return (
    <ListShell
      controls={frame.controls}
      count={countedCompanies(companies.length)}
      columns={
        <ColumnPicker
          variant="toolbar"
          columns={HIDEABLE_COMPANY_COLUMNS}
          visibility={columnVisibility}
          defaults={COMPANY_COLUMN_VISIBILITY}
          onChange={setColumnVisibility}
          onResetLayout={() => setLayout(EMPTY_GRID_LAYOUT)}
        />
      }
      footer={
        <PaginationBar
          page={paging.page}
          size={paging.size}
          totalCount={companies.length}
          onPage={paging.setPage}
          onSize={paging.setSize}
          autoHide
        />
      }
    >
      {companies.length === 0 ? (
        frame.empty
      ) : (
        <DataGrid
          table={table}
          label="Companies"
          layout={layout}
          onLayoutChange={setLayout}
          // The page answers the pending and refused reads before it draws this.
          loading={false}
          error={false}
          errorMessage={companyDirectoryWording.text("page.couldntLoad")}
          emptyMessage={null}
          onRowClick={(company) => onOpen(company.id)}
          renderCard={asCards ? (company) => <CompanyCard company={company} onOpen={() => onOpen(company.id)} /> : undefined}
        />
      )}
    </ListShell>
  );
}

export function CompanyPeopleGrid({
  frame,
  people,
  onOpenPerson,
}: {
  frame: ListFrame;
  people: PersonAtCompany[];
  onOpenPerson: (personId: string) => void;
}) {
  const [sort, setSort] = useGridSort<CompanyPeopleSortField>(
    "companyPeople",
    WORKSPACE_SCOPE,
    COMPANY_PEOPLE_SORT_FIELDS,
    { field: "name", direction: "asc" },
  );
  const [layout, setLayout] = useGridLayout("companyPeople", PEOPLE_LAYOUT_COLUMNS);
  const [asCards] = useState(isBelowTableWidth);
  const paging = usePagesOf(people.length, `${frame.question}:${sort.field}:${sort.direction}`);
  const table = useDataGridTable<typeof companyPeopleTableFeatures, PersonAtCompany, CompanyPeopleSortField>({
    features: companyPeopleTableFeatures,
    columns: COMPANY_PEOPLE_COLUMNS,
    data: people,
    // One person can be listed at two companies.
    getRowId: ({ person }) => `${person.companyId}:${person.personId}`,
    pinning: COMPANY_PEOPLE_COLUMN_PINNING,
    sort,
    onSortChange: setSort,
    layout,
    onLayoutChange: setLayout,
    pagination: paging.pagination,
    onPaginationChange: paging.onPaginationChange,
  });

  return (
    <ListShell
      controls={frame.controls}
      count={countedPeople(people.length)}
      footer={
        <PaginationBar
          page={paging.page}
          size={paging.size}
          totalCount={people.length}
          onPage={paging.setPage}
          onSize={paging.setSize}
          autoHide
        />
      }
    >
      {people.length === 0 ? (
        frame.empty
      ) : (
        <DataGrid
          table={table}
          label="People"
          layout={layout}
          onLayoutChange={setLayout}
          loading={false}
          error={false}
          errorMessage={companyDirectoryWording.text("page.couldntLoad")}
          emptyMessage={null}
          onRowClick={({ person }) => onOpenPerson(person.personId)}
          renderCard={asCards ? (row) => <PersonCard row={row} onOpen={() => onOpenPerson(row.person.personId)} /> : undefined}
        />
      )}
    </ListShell>
  );
}

/** Asking something else goes back to the first page, and a list that shrank is pulled onto its last one. */
function usePagesOf(rowCount: number, question: string) {
  const paging = useAddressedGridPaging();
  const { reset, clampTo } = paging;
  useEffect(() => reset(), [reset, question]);
  useEffect(() => clampTo(rowCount), [clampTo, rowCount]);
  return paging;
}

function ListShell({
  controls,
  columns,
  count,
  footer,
  children,
}: {
  controls: ReactNode;
  columns?: ReactNode;
  count: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-none flex-wrap items-center gap-2">
        {controls}
        <div className="ms-auto flex items-center gap-3">
          {/* A phone draws cards, which have no columns to choose. */}
          <span className="hidden md:contents">{columns}</span>
          <span className="text-note text-u-text3">{count}</span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {footer}
    </>
  );
}

const CARD =
  "flex w-full items-center gap-2.5 rounded-u-card border border-u-border-strong bg-u-surface p-3 text-start transition hover:bg-u-raised";

function CompanyCard({ company, onOpen }: { company: CompanyRow; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={CARD}>
      <CompanyLogo name={company.name} logo={company.logoUrl} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-u-text">{company.name}</span>
        <span className="block truncate text-meta text-u-text3">
          {[company.industry, company.city ?? company.country].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="flex flex-none flex-col items-end gap-1">
        <RelationshipChip relationship={company.relationship} />
        <span className="font-mono text-meta text-u-text3">
          {company.lastContact ? contactDate(company.lastContact.at) : "Never"}
        </span>
      </span>
    </button>
  );
}

function PersonCard({ row: { person, company }, onOpen }: { row: PersonAtCompany; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={CARD}>
      <Avatar id={person.personId} name={person.fullName} size="lg" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-u-text">{person.fullName}</span>
        <span className="block truncate text-meta text-u-text3">
          {[person.title, company.name].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="flex-none text-meta text-u-text3">{lastContactLabel(person.lastContact)}</span>
    </button>
  );
}
