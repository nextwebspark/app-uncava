import { Icon, ICONS } from "../../../components/layout/Icon";
import { Avatar } from "../../../components/ui";
import { DetailGrid, DetailTile, DrawerSection } from "../../../components/ui/DetailList";
import { cn } from "../../../lib/cn";
import { formatMonthYear } from "../../../lib/datetime";
import { countOf } from "../../../lib/format";
import type { ClientDetail } from "../../clients/api/types";
import { ClientArchivedNotice } from "../../clients/components/ClientArchive";
import { ClientPersonaSection } from "../../clients/components/ClientRecordParts";
import {
  CompanyAboutSection,
  CompanyScaleSection,
  type CompanyFacts,
} from "../../triage/components/CompanyFactsSections";
import type { CompanyColleague, CompanyDetail, CompanyRow } from "../api/types";
import type { CompanySection } from "../lib/companyForm";
import { groupOf } from "../lib/companyGroups";
import { contactDate } from "../lib/companyLabels";
import { offLimitsSentence } from "../lib/offLimitsSentence";
import { companyDirectoryWording } from "../wording";
import type { CompanyDrawerActions } from "./CompanyDrawer";
import { CompanySectionEditor } from "./CompanySectionEditor";

export function CompanyOverviewTab({
  detail,
  client,
  facts,
  companies,
  editing,
  actions,
}: {
  detail: CompanyDetail;
  client: ClientDetail;
  /** The company database's row; null for a company typed in by hand, or one the database has since dropped. */
  facts: CompanyFacts | null;
  companies: readonly CompanyRow[];
  editing: CompanySection | null;
  actions: CompanyDrawerActions;
}) {
  const { company, offLimitsTerm, colleagues } = detail;
  const archived = company.archivedAt !== null;
  const isClient = company.relationship !== "PROSPECT";
  return (
    <>
      <ClientArchivedNotice client={client} className="mt-4" />
      {editing === "details" && (
        <DrawerSection title="Details">
          <CompanySectionEditor
            section="details"
            company={company}
            companies={companies}
            onDone={actions.onEditDone}
          />
        </DrawerSection>
      )}
      {facts ? (
        <CompanyAboutSection company={facts} />
      ) : (
        company.apolloAccountId === null && (
          <DrawerSection title="About">
            <p className="text-note text-u-text3">{companyDirectoryWording.text("drawer.addedByHand")}</p>
          </DrawerSection>
        )
      )}

      <DrawerSection
        title="Off-limits"
        action={
          !archived && (
            <SectionAction label="Edit" aria-label="Edit off-limits" onClick={() => actions.onDialog("off-limits")} />
          )
        }
      >
        <div className="flex items-start gap-2.5 rounded-u-control bg-u-raised px-3.5 py-2.5 text-note text-u-text">
          <Icon d={ICONS.shield} size={14} className="mt-0.5 flex-none text-u-text2" />
          <span>
            {offLimitsSentence(detail)}
            {offLimitsTerm.reason && offLimitsTerm.mode !== "NONE" && (
              <span className="mt-1 block text-u-text3">Why: {offLimitsTerm.reason}</span>
            )}
          </span>
        </div>
      </DrawerSection>

      <WhoKnowsThem company={company} colleagues={colleagues} />
      {facts && <CompanyScaleSection company={facts} />}

      <DrawerSection
        title="Relationship"
        action={
          !archived &&
          isClient &&
          editing === null && (
            <SectionAction
              label="Edit"
              aria-label="Edit client since"
              onClick={() => actions.onEdit("relationship")}
            />
          )
        }
      >
        {isClient && editing === "relationship" && (
          <CompanySectionEditor
            section="relationship"
            company={company}
            companies={companies}
            onDone={actions.onEditDone}
          />
        )}
        <DetailGrid>
          <DetailTile label="Owner" value={company.owner?.name ?? null} emptyLabel="Nobody" />
          <DetailTile
            label="Last contact"
            value={company.lastContact && contactDate(company.lastContact.at)}
            emptyLabel="Never"
          />
          <DetailTile label="Meetings · 12 months" value={String(company.meetingsInYear)} />
          <DetailTile label="Client since" value={formatMonthYear(company.clientSince)} />
          <DetailTile
            label="Decision-makers"
            value={company.decisionMakerCount > 0 ? `${company.decisionMakerCount} mapped` : null}
            emptyLabel="None mapped"
          />
        </DetailGrid>
      </DrawerSection>

      <GroupStructure company={company} companies={companies} archived={archived} actions={actions} />
      {!archived && (
        <ClientPersonaSection
          client={client}
          hint={companyDirectoryWording.text("drawer.whatThisClientDoes")}
          summaryPlaceholder={companyDirectoryWording.text("drawer.personaExample")}
        />
      )}
    </>
  );
}

function WhoKnowsThem({ company, colleagues }: { company: CompanyRow; colleagues: readonly CompanyColleague[] }) {
  return (
    <DrawerSection title={`Who knows ${company.name}`}>
      {colleagues.length === 0 ? (
        <p className="text-note text-u-text3">{companyDirectoryWording.text("drawer.nobodyKnowsThem")}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {colleagues.map(({ colleague, meetings, lastContactAt }) => (
            <li key={colleague.userId} className="flex items-center gap-2.5">
              <Avatar id={colleague.userId} name={colleague.name} src={colleague.avatarUrl} size="lg" />
              <span className="min-w-0">
                <span className="block truncate text-body font-medium text-u-text">{colleague.name}</span>
                <span className="block text-meta text-u-text3">
                  {[meetings > 0 && countOf(meetings, "meeting"), `last contact ${contactDate(lastContactAt)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </DrawerSection>
  );
}

function GroupStructure({
  company,
  companies,
  archived,
  actions,
}: {
  company: CompanyRow;
  companies: readonly CompanyRow[];
  archived: boolean;
  actions: CompanyDrawerActions;
}) {
  return (
    <DrawerSection
      title="Group structure"
      action={!archived && <SectionAction label="Link a company" onClick={() => actions.onDialog("group")} />}
    >
      {company.groupName === null ? (
        <p className="text-note text-u-text3">{companyDirectoryWording.text("group.notPartOfOne")}</p>
      ) : (
        <>
          <p className="flex items-center gap-2 py-1 text-note text-u-text2">
            <Dot className="bg-u-text2" />
            {company.groupName}
          </p>
          <ul className="ps-4">
            {groupOf(company, companies).map((member) => {
              const isThis = member.id === company.id;
              return (
                <li key={member.id} className="flex items-center gap-2 py-1 text-note">
                  <Dot className={isThis ? "bg-u-accent" : "bg-u-border-strong"} />
                  {isThis ? (
                    <b className="min-w-0 truncate font-semibold text-u-text">{member.name} (this company)</b>
                  ) : (
                    <button
                      type="button"
                      onClick={() => actions.onOpenCompany(member.id)}
                      className="min-w-0 truncate text-u-text2 hover:text-u-text hover:underline"
                    >
                      {member.name}
                    </button>
                  )}
                  {member.offLimits && <span className="ms-auto flex-none text-meta text-u-text3">No sourcing</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-meta text-u-text3">{companyDirectoryWording.text("group.followsTheGroup")}</p>
        </>
      )}
    </DrawerSection>
  );
}

function Dot({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("size-1.5 flex-none rounded-full", className)} />;
}

export function SectionAction({
  label,
  onClick,
  "aria-label": ariaLabel,
}: {
  label: string;
  onClick: () => void;
  /** Says what it edits, where the label is only "Edit" and the heading beside it says the rest. */
  "aria-label"?: string;
}) {
  return (
    <button type="button" aria-label={ariaLabel} onClick={onClick} className="text-note font-medium text-u-accent hover:underline">
      {label}
    </button>
  );
}
