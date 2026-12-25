import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import { groupOf } from "../lib/companyGroups";
import { companyDirectoryWording } from "../wording";
import { DialogActions, DialogNote, LabelledGroup } from "./DialogParts";

const MATCHES_SHOWN = 5;

/** The whole group at once: its name, and every company in it. One taken out of the list leaves the group on Save. */
export function LinkGroupDialog({
  company,
  companies,
  onClose,
}: {
  company: CompanyRow;
  companies: readonly CompanyRow[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [groupName, setGroupName] = useState(company.groupName ?? "");
  const [members, setMembers] = useState(() => groupOf(company, companies).slice(1));
  const [query, setQuery] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [refusal, setRefusal] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const matches = needle
    ? companies
        .filter(
          (other) =>
            other.id !== company.id &&
            !other.archivedAt &&
            !members.some((member) => member.id === other.id) &&
            other.name.toLowerCase().includes(needle),
        )
        .slice(0, MATCHES_SHOWN)
    : [];

  const saving = useMutation({
    mutationFn: () =>
      directoryApi.linkGroup(company.id, {
        groupName: groupName.trim(),
        companyIds: members.map((member) => member.id),
      }),
    onSuccess: () => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("group.savedToast"));
      onClose();
    },
    onError: (error) => {
      const { fields, formMessage } = fieldErrorsFrom(error, { groupName: "groupName" } as const);
      setNameError(fields.groupName);
      setRefusal(formMessage);
    },
  });
  const submit = () => {
    const unnamed = !groupName.trim() && members.length > 0;
    setNameError(unnamed ? companyDirectoryWording.text("group.nameIt") : undefined);
    setRefusal(null);
    if (!unnamed) saving.mutate();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={company.groupName ? `Group · ${company.groupName}` : "Link to a group"}
      closeButton
      className="md:w-[500px]"
      onSubmit={submit}
      footer={<DialogActions action="Save group" saving={saving.isPending} onCancel={onClose} />}
    >
      <FormError message={refusal} />
      <Field label="Group name" error={nameError}>
        <Input
          value={groupName}
          maxLength={160}
          onChange={(event) => setGroupName(event.target.value)}
          invalid={!!nameError}
          placeholder="Parent company"
        />
      </Field>
      <LabelledGroup label={`Companies in this group · ${members.length + 1}`}>
        <ul className="divide-y divide-u-border rounded-u-control border border-u-border text-note">
          <li className="flex items-center justify-between gap-3 px-3 py-2.5">
            <span className="truncate font-medium text-u-text">{company.name}</span>
            <span className="flex-none text-u-text3">This company</span>
          </li>
          {members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="truncate font-medium text-u-text">{member.name}</span>
              <button
                type="button"
                aria-label={`Remove ${member.name}`}
                onClick={() => setMembers((current) => current.filter((held) => held.id !== member.id))}
                className="flex-none text-u-text2 hover:text-u-text hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </LabelledGroup>
      <Field label="Add a company">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Company name" />
      </Field>
      {needle && (
        <ul className="-mt-2 mb-4 divide-y divide-u-border rounded-u-control border border-u-border text-note">
          {matches.length === 0 && (
            <li className="px-3 py-2.5 text-u-text3">{companyDirectoryWording.text("group.noOtherCompany")}</li>
          )}
          {matches.map((match) => (
            <li key={match.id}>
              <button
                type="button"
                onClick={() => {
                  setMembers((current) => [...current, match]);
                  setQuery("");
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-u-raised"
              >
                <span className="truncate font-medium text-u-text">{match.name}</span>
                <span className="flex-none text-u-text3">
                  {match.groupName ? `now in ${match.groupName}` : "Add"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <DialogNote icon="shield">{companyDirectoryWording.text("group.coversEveryCompany")}</DialogNote>
    </Modal>
  );
}
