import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ICONS } from "../../../components/layout/Icon";
import { Avatar, useToast } from "../../../components/ui";
import { ActionMenu, MenuItem, MenuSeparator } from "../../../components/ui/ActionMenu";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { DrawerSection } from "../../../components/ui/DetailList";
import { messageFor } from "../../../lib/errorCodes";
import type { ClientDetail } from "../../clients/api/types";
import { Representatives } from "../../clients/components/ClientRecordParts";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyPerson, CompanyRow, DecisionRole } from "../api/types";
import { DECISION_ROLES, decisionRoleLabel, lastContactLabel } from "../lib/companyLabels";
import { companyDirectoryWording } from "../wording";
import type { CompanyDrawerActions } from "./CompanyDrawer";
import { SectionAction } from "./CompanyOverviewTab";

/** Who decides there, then the contacts who sign in to read their positions: two lists, since neither implies the other. */
export function CompanyPeopleTab({
  company,
  client,
  people,
  actions,
}: {
  company: CompanyRow;
  client: ClientDetail;
  people: readonly CompanyPerson[];
  actions: CompanyDrawerActions;
}) {
  const archived = company.archivedAt !== null;
  return (
    <>
      <DrawerSection
        title="People"
        action={!archived && <SectionAction label="Add a person" onClick={() => actions.onDialog("person")} />}
      >
        {people.length === 0 ? (
          <p className="text-note text-u-text3">{companyDirectoryWording.text("drawer.nobodyMapped")}</p>
        ) : (
          <ul className="divide-y divide-u-border">
            {people.map((person) => (
              <PersonRow
                key={person.personId}
                company={company}
                person={person}
                readOnly={archived}
                onOpen={() => actions.onOpenPerson(person.personId)}
              />
            ))}
          </ul>
        )}
      </DrawerSection>
      {!archived && (
        <section className="pb-4">
          <Representatives client={client} />
        </section>
      )}
    </>
  );
}

function PersonRow({
  company,
  person,
  readOnly,
  onOpen,
}: {
  company: CompanyRow;
  person: CompanyPerson;
  readOnly: boolean;
  onOpen: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [removing, setRemoving] = useState(false);
  const changing = useMutation({
    mutationFn: (decisionRole: DecisionRole) => directoryApi.setDecisionRole(company.id, person.personId, decisionRole),
    onSuccess: () => directoryApi.refreshCompanies(queryClient),
    onError: (error) => toast.error(messageFor(error)),
  });
  const removal = useMutation({
    mutationFn: () => directoryApi.removeCompanyPerson(company.id, person.personId),
    onSuccess: () => {
      setRemoving(false);
      directoryApi.refreshCompanies(queryClient);
      toast.success(
        companyDirectoryWording.text("drawer.removedPersonToast", { name: person.fullName, company: company.name }),
      );
    },
    onError: (error) => toast.error(messageFor(error)),
  });

  return (
    <li className="flex items-center gap-2 py-2.5">
      <button type="button" onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-2.5 text-start">
        <Avatar id={person.personId} name={person.fullName} size="lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-u-text group-hover:underline">{person.fullName}</span>
          <span className="block truncate text-meta text-u-text3">
            {[person.title, person.placedByUs && "placed by us"].filter(Boolean).join(" · ") || "No job title"}
          </span>
        </span>
        <span className="flex-none text-end text-meta text-u-text3">
          <span className="block text-u-text2">{decisionRoleLabel(person.decisionRole)}</span>
          {lastContactLabel(person.lastContact)}
        </span>
      </button>
      {!readOnly && (
        <ActionMenu label={`${person.fullName} options`}>
          {(close) => (
            <>
              {DECISION_ROLES.filter((role) => role.value !== person.decisionRole).map((role) => (
                <MenuItem
                  key={role.value}
                  icon={ICONS.profile}
                  onSelect={() => {
                    close();
                    changing.mutate(role.value);
                  }}
                >
                  Make them {role.value === "INFLUENCER" || role.value === "OTHER" ? "an" : "a"} {role.label.toLowerCase()}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem
                icon={ICONS.userX}
                tone="danger"
                onSelect={() => {
                  close();
                  setRemoving(true);
                }}
              >
                Remove from company
              </MenuItem>
            </>
          )}
        </ActionMenu>
      )}
      <ConfirmDialog
        open={removing}
        title={`Remove ${person.fullName} from ${company.name}?`}
        confirmLabel="Remove"
        pending={removal.isPending}
        onConfirm={() => removal.mutate()}
        onClose={() => setRemoving(false)}
      >
        <p>{companyDirectoryWording.text("drawer.removingAPerson")}</p>
      </ConfirmDialog>
    </li>
  );
}
