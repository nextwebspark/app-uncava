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
import { clientSinceLabel, RELATIONSHIPS } from "../lib/companyLabels";
import type { CompanyDialogKind } from "../lib/companyDialog";
import type { CompanyTab } from "../lib/companyTabs";
import { CompanyActivityTab } from "./CompanyActivityTab";
import { CompanyNotesTab } from "./CompanyNotesTab";
import { CompanyOverviewTab } from "./CompanyOverviewTab";
import { CompanyPeopleTab } from "./CompanyPeopleTab";
import { CompanyPositionsTab } from "./CompanyPositionsTab";

const TAB_ID_PREFIX = "company-drawer";

export interface CompanyDrawerActions {
  onDialog: (kind: CompanyDialogKind, placement?: Placement) => void;
  onOpenPerson: (personId: string) => void;
  onOpenCompany: (companyId: string) => void;
  onNewPosition: () => void;
}

/** A company as the agency knows it: its facts, its people, the work done there and every contact with it. */
export function CompanyDrawer({
  companyId,
  tab,
  onTabChange,
  companies,
  people,
  actions,
  onClose,
}: {
  companyId: string | null;
  tab: CompanyTab;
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
        context={[company.industry, company.city, company.country]}
        badges={
          <span className="flex basis-full flex-wrap gap-1.5">
            <DetailPill
              label={RELATIONSHIPS[company.relationship].label}
              className={RELATIONSHIPS[company.relationship].className}
            />
            {company.offLimits && <DetailPill label="No sourcing" className="bg-u-raised text-u-text2" />}
          </span>
        }
        byline={<Byline company={company} />}
        cornerActions={
          !archived && (
            <>
              <CornerButton icon="userPlus" label="Add a person" onClick={() => actions.onDialog("person")} />
              <CornerButton icon="pencil" label="Edit company" onClick={() => actions.onDialog("edit")} />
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
        {tab === "overview" && (
          <CompanyOverviewTab detail={detail} client={client} facts={facts} companies={companies} actions={actions} />
        )}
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

function Byline({ company }: { company: CompanyRow }) {
  const since = clientSinceLabel(company.clientSince);
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-note text-u-text3">
      {company.owner ? (
        <>
          <Avatar id={company.owner.userId} name={company.owner.name} src={company.owner.avatarUrl} size="xs" />
          Owned by <b className="font-semibold text-u-text">{company.owner.name}</b>
        </>
      ) : (
        "No owner yet"
      )}
      {since && <span>· {since}</span>}
    </span>
  );
}

function CornerButton({ icon, label, onClick }: { icon: keyof typeof ICONS; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-md p-1.5 text-u-text3 transition hover:bg-u-raised hover:text-u-text"
    >
      <Icon d={ICONS[icon]} size={16} />
    </button>
  );
}
