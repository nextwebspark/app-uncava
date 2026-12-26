import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Avatar, Drawer, DrawerSkeleton } from "../../../components/ui";
import { CompanyDrawerHeader } from "../../../components/ui/CompanyDrawerHeader";
import { PanelCloseButton } from "../../../components/ui/PanelCloseButton";
import { DetailPill } from "../../../components/ui/DetailList";
import { TabList, type TabOption } from "../../../components/ui/TabList";
import { tabPanelProps } from "../../../components/ui/tabPanelProps";
import { messageFor } from "../../../lib/errorCodes";
import { OVERVIEW_QUERY } from "../../../lib/overviewQueries";
import { toBrowsableUrl } from "../../../lib/url";
import * as clientsApi from "../../clients/api/clientsApi";
import type { ClientDetail } from "../../clients/api/types";
import { ClientDrawerActions } from "../../clients/components/ClientArchive";
import * as companiesApi from "../../strategy/api/companiesApi";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyDetail, CompanyPerson, CompanyRow, Placement } from "../api/types";
import { SectionEditButton } from "../../candidates/components/ProfileSectionForm";
import type { CompanySection } from "../lib/companyForm";
import { clientSinceLabel, RELATIONSHIPS } from "../lib/companyLabels";
import type { CompanyDialogKind } from "../lib/companyDialog";
import type { CompanyTab } from "../lib/companyTabs";
import { CompanyActivityTab } from "./CompanyActivityTab";
import { CompanyNotesTab } from "./CompanyNotesTab";
import { CompanyOverviewTab } from "./CompanyOverviewTab";
import { CompanyPeopleTab } from "./CompanyPeopleTab";
import { CompanyOwnerPicker, CompanyStatusPicker } from "./CompanyPickers";
import { CompanyPositionsTab } from "./CompanyPositionsTab";
import { CompanyRowActions } from "./CompanyRowActions";

const TAB_ID_PREFIX = "company-drawer";

export interface CompanyDrawerActions {
  onEdit: (section: CompanySection) => void;
  onEditDone: () => void;
  onDialog: (kind: CompanyDialogKind, placement?: Placement) => void;
  onOpenPerson: (personId: string) => void;
  onOpenCompany: (companyId: string) => void;
  onNewPosition: () => void;
}

/** A company as the agency knows it: its facts, its people, the work done there and every contact with it. */
export function CompanyDrawer({
  companyId,
  tab,
  editing,
  onTabChange,
  companies,
  people,
  actions,
  onClose,
}: {
  companyId: string | null;
  tab: CompanyTab;
  /** The section open for editing on Overview. */
  editing: CompanySection | null;
  onTabChange: (tab: CompanyTab) => void;
  companies: readonly CompanyRow[];
  people: readonly CompanyPerson[];
  actions: CompanyDrawerActions;
  onClose: () => void;
}) {
  const detail = useQuery({
    queryKey: directoryApi.COMPANY_DETAIL_KEY(companyId ?? ""),
    queryFn: ({ signal }) => directoryApi.companyDetail(companyId as string, signal),
    enabled: companyId !== null,
    meta: OVERVIEW_QUERY,
  });
  // The same row as the client record it has always been: its persona, its contacts who sign in and its positions.
  const client = useQuery({
    queryKey: clientsApi.clientKey(companyId ?? ""),
    queryFn: () => clientsApi.client(companyId as string),
    enabled: companyId !== null,
  });
  const failure = detail.error ?? client.error;
  // Held here so a half-written note outlives a look at another tab, or at a person whose panel covers this one.
  const [note, setNote] = useState<{ companyId: string; draft: string | null } | null>(null);

  return (
    <Drawer open={companyId !== null} onClose={onClose} wide label={detail.data?.company.name ?? "Company"}>
      {detail.data && client.data ? (
        <CompanyDrawerBody
          key={detail.data.company.id}
          detail={detail.data}
          client={client.data}
          tab={tab}
          editing={detail.data.company.archivedAt === null ? editing : null}
          onTabChange={onTabChange}
          companies={companies}
          people={people.filter((person) => person.companyId === companyId)}
          noteDraft={note?.companyId === detail.data.company.id ? note.draft : null}
          onNoteDraftChange={(draft) => setNote({ companyId: detail.data.company.id, draft })}
          actions={actions}
          onClose={onClose}
        />
      ) : (
        <div className="relative">
          <PanelCloseButton onClose={onClose} />
          {failure ? <p className="p-5 pe-12 text-note text-u-text3">{messageFor(failure)}</p> : <DrawerSkeleton />}
        </div>
      )}
    </Drawer>
  );
}

function CompanyDrawerBody({
  detail,
  client,
  tab,
  editing,
  onTabChange,
  companies,
  people,
  noteDraft,
  onNoteDraftChange,
  actions,
  onClose,
}: {
  detail: CompanyDetail;
  client: ClientDetail;
  tab: CompanyTab;
  editing: CompanySection | null;
  onTabChange: (tab: CompanyTab) => void;
  companies: readonly CompanyRow[];
  people: readonly CompanyPerson[];
  noteDraft: string | null;
  onNoteDraftChange: (draft: string | null) => void;
  actions: CompanyDrawerActions;
  onClose: () => void;
}) {
  const { company } = detail;
  const archived = company.archivedAt !== null;
  const accountId = company.apolloAccountId;
  const universe = useQuery({
    queryKey: companiesApi.COMPANY_KEY(accountId ?? ""),
    queryFn: ({ signal }) => companiesApi.getCompany(accountId as string, signal),
    enabled: accountId !== null,
  });
  // The record's own snapshot stands in while the database row loads, and for good if it has left.
  const facts = universe.data ?? null;
  const tabs: TabOption<CompanyTab>[] = [
    { value: "overview", label: "Overview" },
    { value: "notes", label: "Notes" },
    { value: "people", label: "People", count: people.length },
    { value: "positions", label: "Positions", count: client.mandates.length },
    { value: "activity", label: "Activity" },
  ];

  return (
    <div className="flex h-full flex-col">
      <CompanyDrawerHeader
        companyName={company.name}
        logoUrl={facts?.logoUrl ?? company.logoUrl}
        website={facts?.website ?? toBrowsableUrl(company.domain)}
        linkedinUrl={facts?.companyLinkedinUrl ?? null}
        nameAction={
          !archived &&
          editing !== "details" && (
            <SectionEditButton
              label="details"
              disabled={editing !== null}
              onClick={() => actions.onEdit("details")}
            />
          )
        }
        context={[company.industry, company.city, company.country]}
        byline={archived ? <ArchivedStanding company={company} /> : <Standing company={company} />}
        cornerActions={
          !archived && (
            <>
              <AddPersonButton onClick={() => actions.onDialog("person")} />
              <CompanyRowActions
                company={company}
                onEdit={() => actions.onEdit("details")}
                onDialog={(kind) => actions.onDialog(kind)}
              />
            </>
          )
        }
        onClose={onClose}
      />
      <TabList
        label="Company"
        idPrefix={TAB_ID_PREFIX}
        tabs={tabs}
        value={tab}
        onChange={onTabChange}
        className="flex-none border-b border-u-border px-5 pt-3"
      />
      <div {...tabPanelProps(TAB_ID_PREFIX, tab)} className="min-h-0 flex-1 overflow-y-auto px-5">
        {/* Kept mounted, so details half typed outlive a look at another tab. */}
        <div hidden={tab !== "overview"}>
          <CompanyOverviewTab
            detail={detail}
            client={client}
            facts={facts}
            companies={companies}
            editing={editing}
            actions={actions}
          />
        </div>
        {tab === "notes" && (
          <CompanyNotesTab client={client} unsaved={noteDraft} onUnsavedChange={onNoteDraftChange} readOnly={archived} />
        )}
        {tab === "people" && <CompanyPeopleTab company={company} client={client} people={people} actions={actions} />}
        {tab === "positions" && <CompanyPositionsTab detail={detail} client={client} actions={actions} />}
        {tab === "activity" && <CompanyActivityTab company={company} onOpenPerson={actions.onOpenPerson} />}
      </div>
      {archived && <ClientDrawerActions client={client} onClose={onClose} onNewMandate={actions.onNewPosition} />}
    </div>
  );
}

/** Where the company stands, each fact its own dropdown, as a person's panel has them. */
function Standing({ company }: { company: CompanyRow }) {
  const since = clientSinceLabel(company.clientSince);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <CompanyStatusPicker company={company} />
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="type-label text-u-text3">Owner</span>
        <CompanyOwnerPicker company={company} />
      </span>
      {company.offLimits && <DetailPill label="No sourcing" className="bg-u-raised text-u-text2" />}
      {since && <span className="text-note text-u-text3">{since}</span>}
    </div>
  );
}

function ArchivedStanding({ company }: { company: CompanyRow }) {
  const { label, className } = RELATIONSHIPS[company.relationship];
  return (
    <div className="flex flex-wrap items-center gap-2 text-note text-u-text3">
      <DetailPill label={label} className={className} />
      {company.owner && (
        <span className="flex items-center gap-1.5">
          <Avatar id={company.owner.userId} name={company.owner.name} src={company.owner.avatarUrl} size="xs" />
          Owned by <b className="font-semibold text-u-text">{company.owner.name}</b>
        </span>
      )}
      {clientSinceLabel(company.clientSince)}
    </div>
  );
}

function AddPersonButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Add a person"
      title="Add a person"
      onClick={onClick}
      className="rounded-md p-1.5 text-u-text3 transition hover:bg-u-raised hover:text-u-text"
    >
      <Icon d={ICONS.userPlus} size={16} />
    </button>
  );
}
