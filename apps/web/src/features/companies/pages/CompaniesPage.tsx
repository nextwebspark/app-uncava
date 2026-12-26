import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, EmptyState, TableSkeleton } from "../../../components/ui";
import { ColumnPicker, hideableColumnsOf } from "../../../components/ui/ColumnPicker";
import { OVERVIEW_QUERY } from "../../../lib/overviewQueries";
import { useAddressedPanel } from "../../../lib/useAddressedPanel";
import { useAddressedSearch } from "../../../lib/useAddressedSearch";
import { useColumnVisibility } from "../../../lib/useColumnVisibility";
import { EMPTY_GRID_LAYOUT, layoutColumnsOf, useGridLayout } from "../../../lib/useGridLayout";
import { WORKSPACE_SCOPE } from "../../../lib/useGridSort";
import { useAuth } from "../../auth/AuthProvider";
import { PersonDrawer } from "../../candidates/components/pool/PersonDrawer";
import {
  drawerTabOf,
  rememberDrawerTab,
  rememberedDrawerTab,
  WORKSPACE_TABS,
  type DrawerTab,
} from "../../candidates/lib/drawerTabs";
import * as clientsApi from "../../clients/api/clientsApi";
import { liveClients } from "../../clients/lib/filtering";
import { NewProjectModal } from "../../projects/components/NewProjectModal";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import { AddCompanyDialog } from "../components/AddCompanyDialog";
import { CompaniesGrid, CompanyPeopleGrid, type ListFrame } from "../components/CompaniesGrid";
import { CompaniesToolbar, type Listed } from "../components/CompaniesToolbar";
import { CompanyDialogs } from "../components/CompanyDialogs";
import { CompanyDrawer } from "../components/CompanyDrawer";
import { CompanyViewChips, CompanyViewRail } from "../components/CompanyViewRail";
import { COMPANY_COLUMN_VISIBILITY, COMPANY_COLUMNS } from "../lib/companyColumns";
import type { CompanyDialogTarget } from "../lib/companyDialog";
import { companySectionOf } from "../lib/companyForm";
import { companyTabOf, type CompanyTab } from "../lib/companyTabs";
import {
  COMPANY_VIEW_KEYS,
  COMPANY_VIEWS,
  companyViewOf,
  inView,
  peopleAt,
  searchCompanyRows,
  viewCounts,
  type CompanyViewKey,
} from "../lib/companyViews";
import { companyDirectoryWording } from "../wording";

const HIDEABLE_COMPANY_COLUMNS = hideableColumnsOf(COMPANY_COLUMNS);
const COMPANY_LAYOUT_COLUMNS = layoutColumnsOf(COMPANY_COLUMNS);

const NO_COMPANIES: CompanyRow[] = [];

/**
 * An agency's Companies (docs/business-development.md): every prospect, client and past client, and the people who
 * decide at them. The view, search, page and open panel live in the address, so Back returns to the list as left.
 */
export function CompaniesPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { query, setQuery, flushQuery, chip: view, setChip: setView } = useAddressedSearch<CompanyViewKey>(
    "view",
    COMPANY_VIEW_KEYS,
    "all",
  );
  const companyPanel = useAddressedPanel("company", ["tab", "edit"]);
  const personPanel = useAddressedPanel("person", ["personTab"]);
  const listed: Listed = params.get("show") === "people" ? "people" : "companies";
  const [dialog, setDialog] = useState<CompanyDialogTarget | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [newPositionFor, setNewPositionFor] = useState<string | null>(null);
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(
    "companyDirectory",
    WORKSPACE_SCOPE,
    COMPANY_COLUMN_VISIBILITY,
  );
  const [layout, setLayout] = useGridLayout("companyDirectory", COMPANY_LAYOUT_COLUMNS);

  const directory = useQuery({
    queryKey: directoryApi.COMPANIES_KEY,
    queryFn: ({ signal }) => directoryApi.companies(signal),
    meta: OVERVIEW_QUERY,
  });
  const contacts = useQuery({
    queryKey: directoryApi.COMPANY_PEOPLE_KEY,
    queryFn: ({ signal }) => directoryApi.companyPeople(signal),
    meta: OVERVIEW_QUERY,
  });
  const clients = useQuery({ queryKey: clientsApi.CLIENTS_KEY, queryFn: clientsApi.clients });

  const companies = directory.data ?? NO_COMPANIES;
  const counts = useMemo(() => viewCounts(companies, user?.id), [companies, user?.id]);
  const inThisView = useMemo(
    () => companies.filter((company) => inView(company, view, user?.id)),
    [companies, view, user?.id],
  );
  const shownCompanies = useMemo(() => searchCompanyRows(inThisView, query), [inThisView, query]);
  const shownPeople = useMemo(
    () => peopleAt(contacts.data ?? [], inThisView, query),
    [contacts.data, inThisView, query],
  );
  const views = COMPANY_VIEWS.filter((offered) => offered.key !== "archived" || counts.archived > 0 || view === "archived");

  const adjustAddress = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace: true, state: location.state },
    );
  const switchTo = (next: Listed) =>
    adjustAddress((address) => {
      if (next === "people") address.set("show", "people");
      else address.delete("show");
      address.delete("page");
    });
  const personTabParam = params.get("personTab");
  const personTab = personTabParam
    ? drawerTabOf(personTabParam, WORKSPACE_TABS)
    : rememberedDrawerTab("workspace", WORKSPACE_TABS);
  const changePersonTab = (next: DrawerTab) => {
    rememberDrawerTab("workspace", next);
    adjustAddress((address) => address.set("personTab", next));
  };
  const changeCompanyTab = (next: CompanyTab) => adjustAddress((address) => address.set("tab", next));

  const heading = <h1 className="sr-only">Companies</h1>;
  const toolbar = (onAdd?: () => void) => (
    <CompaniesToolbar
      listed={listed}
      onListedChange={switchTo}
      query={query}
      onQuery={setQuery}
      onQueryBlur={flushQuery}
      columns={
        listed === "companies" && (
          <ColumnPicker
            variant="toolbar"
            columns={HIDEABLE_COMPANY_COLUMNS}
            visibility={columnVisibility}
            defaults={COMPANY_COLUMN_VISIBILITY}
            onChange={setColumnVisibility}
            onResetLayout={() => setLayout(EMPTY_GRID_LAYOUT)}
          />
        )
      }
      onAdd={onAdd}
    />
  );
  const startAdding = () => setAdding("");

  if (directory.isPending || contacts.isPending) {
    return (
      <>
        {heading}
        {toolbar(startAdding)}
        <div className="p-2">
          <TableSkeleton columns={["Company", "Status", "Owner", "Decision-makers", "Last contact"]} />
        </div>
      </>
    );
  }
  if (directory.isError || contacts.isError) {
    return (
      <>
        {heading}
        {toolbar()}
        <EmptyState
          icon={<Icon d={ICONS.building} size={24} />}
          title={companyDirectoryWording.text("page.couldntLoadTitle")}
          body={companyDirectoryWording.text("page.couldntLoad")}
        >
          <Button
            variant="secondary"
            onClick={() => {
              void directory.refetch();
              void contacts.refetch();
            }}
          >
            Try again
          </Button>
        </EmptyState>
      </>
    );
  }

  const current = companyViewOf(view);
  const search = query.trim();
  const frame: ListFrame = {
    question: `${view}:${listed}:${search}`,
    empty:
      listed === "people" ? (
        <NobodyShown query={search} />
      ) : (
        <NothingShown query={search} attention={current.needsAttention} onAdd={() => setAdding(search)} />
      ),
  };

  return (
    <>
      {heading}
      {companies.length === 0 ? (
        <EmptyState
          icon={<Icon d={ICONS.building} size={24} />}
          title={companyDirectoryWording.text("page.noCompaniesYetTitle")}
          body={companyDirectoryWording.text("page.noCompaniesYet")}
        >
          <Button onClick={startAdding}>
            <Icon d={ICONS.plus} size={15} />
            Add company
          </Button>
        </EmptyState>
      ) : (
        <>
          {toolbar(startAdding)}
          <div className="flex min-h-0 flex-1">
            <CompanyViewRail views={views} counts={counts} active={view} onChange={setView} />
            <section aria-label={current.label} className="flex min-w-0 flex-1 flex-col gap-3 p-2">
              <CompanyViewChips views={views} counts={counts} active={view} onChange={setView} />
              {listed === "people" ? (
                <CompanyPeopleGrid frame={frame} people={shownPeople} onOpenPerson={personPanel.open} />
              ) : (
                <CompaniesGrid
                  frame={frame}
                  companies={shownCompanies}
                  columnVisibility={columnVisibility}
                  onColumnVisibilityChange={setColumnVisibility}
                  layout={layout}
                  onLayoutChange={setLayout}
                  onOpen={companyPanel.open}
                  onEdit={(company) => companyPanel.open(company.id, { edit: "details" })}
                  onDialog={(company, kind) => setDialog({ kind, companyId: company.id })}
                />
              )}
            </section>
          </div>
        </>
      )}

      {/* One panel at a time: a person opened from a company's drawer covers it, and closing them returns to it. */}
      <CompanyDrawer
        companyId={personPanel.value === null ? companyPanel.value : null}
        tab={companyTabOf(params.get("tab"))}
        editing={companySectionOf(params.get("edit"))}
        onTabChange={changeCompanyTab}
        companies={companies}
        people={contacts.data}
        actions={{
          onEdit: (section) =>
            adjustAddress((address) => {
              address.delete("tab");
              address.set("edit", section);
            }),
          onEditDone: () => adjustAddress((address) => address.delete("edit")),
          onDialog: (kind, placement) =>
            companyPanel.value && setDialog({ kind, companyId: companyPanel.value, placement }),
          onOpenPerson: personPanel.open,
          onOpenCompany: companyPanel.open,
          onNewPosition: () => setNewPositionFor(companyPanel.value),
        }}
        onClose={companyPanel.close}
      />
      <PersonDrawer
        personId={personPanel.value}
        tab={personTab}
        onTabChange={changePersonTab}
        onClose={personPanel.close}
      />

      <CompanyDialogs
        target={dialog}
        companies={companies}
        people={contacts.data}
        onClose={() => setDialog(null)}
      />
      {adding !== null && (
        <AddCompanyDialog
          companies={companies}
          initialQuery={adding}
          onClose={() => setAdding(null)}
          onOpenCompany={companyPanel.open}
        />
      )}
      {newPositionFor && (
        <NewProjectModal
          open
          onClose={() => setNewPositionFor(null)}
          clients={liveClients(clients.data ?? [])}
          lockedClientId={newPositionFor}
        />
      )}
    </>
  );
}

function NothingShown({ query, attention, onAdd }: { query: string; attention: boolean; onAdd: () => void }) {
  if (query) {
    return (
      <EmptyState
        icon={<Icon d={ICONS.search} size={24} />}
        title={companyDirectoryWording.text("page.noCompanyMatchesTitle", { query })}
        body={companyDirectoryWording.text("page.itMayNotBeHere")}
      >
        <Button variant="secondary" onClick={onAdd}>
          <Icon d={ICONS.plus} size={15} />
          Add this company
        </Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState
      icon={<Icon d={ICONS.building} size={24} />}
      title={companyDirectoryWording.text("page.nothingHereTitle")}
      body={companyDirectoryWording.text(attention ? "page.companiesAppearHere" : "page.noCompaniesInThisView")}
    />
  );
}

function NobodyShown({ query }: { query: string }) {
  return (
    <EmptyState
      icon={<Icon d={ICONS.candidates} size={24} />}
      title={
        query
          ? companyDirectoryWording.text("page.nobodyMatchesTitle", { query })
          : companyDirectoryWording.text("page.noPeopleTitle")
      }
      body={companyDirectoryWording.text(query ? "page.trySearchingByCompany" : "page.openACompanyToAdd")}
    />
  );
}
