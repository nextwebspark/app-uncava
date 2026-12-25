import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import * as clientsApi from "../../clients/api/clientsApi";
import { ArchiveClientDialog, useMayArchiveClients } from "../../clients/components/ClientArchive";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import {
  COMPANY_FORM_FIELDS,
  companyFormSchema,
  companyValuesOf,
  editPayloadOf,
  type CompanyFormValues,
} from "../lib/companyForm";
import { groupNamesOf } from "../lib/companyGroups";
import { companyDirectoryWording } from "../wording";
import { IndustryAndCityFields, OwnFactsFields, StandingFields } from "./CompanyFields";
import { DialogActions, DialogNote } from "./DialogParts";

export function EditCompanyDialog({
  company,
  companies,
  onClose,
  onArchived,
}: {
  company: CompanyRow;
  companies: readonly CompanyRow[];
  onClose: () => void;
  onArchived: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mayArchive = useMayArchiveClients();
  const [archiving, setArchiving] = useState(false);
  // The archive question names the positions still live there, so it waits for the record that lists them.
  const record = useQuery({
    queryKey: clientsApi.clientKey(company.id),
    queryFn: () => clientsApi.client(company.id),
    enabled: mayArchive,
  });
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: companyValuesOf(company),
  });
  const { errors } = form.formState;

  const saving = useMutation({
    mutationFn: (values: CompanyFormValues) => directoryApi.editCompany(company.id, editPayloadOf(values)),
    onSuccess: ({ company: saved }) => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("editCompany.savedToast", { name: saved.name }));
      onClose();
    },
    onError: (error) => {
      const { fields, formMessage } = fieldErrorsFrom(error, COMPANY_FORM_FIELDS);
      for (const [name, message] of Object.entries(fields)) form.setError(name as keyof CompanyFormValues, { message });
      setRefusal(formMessage);
    },
  });
  const submit = form.handleSubmit((values) => {
    setRefusal(null);
    saving.mutate(values);
  });

  if (archiving && record.data) {
    return <ArchiveClientDialog client={record.data} onClose={() => setArchiving(false)} onArchived={onArchived} />;
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${company.name}`}
      closeButton
      className="md:w-[560px]"
      onSubmit={() => void submit()}
      footer={
        <DialogActions
          action="Save"
          saving={saving.isPending}
          onCancel={onClose}
          lead={
            record.data && (
              <button
                type="button"
                onClick={() => setArchiving(true)}
                className="font-medium text-u-text2 hover:text-u-text hover:underline"
              >
                Archive company
              </button>
            )
          }
        />
      }
    >
      <FormError message={refusal} />
      <Field label="Name" error={errors.name?.message}>
        <Input {...form.register("name")} invalid={!!errors.name} />
      </Field>
      {company.apolloAccountId === null && <OwnFactsFields form={form} />}
      <IndustryAndCityFields form={form} />
      <StandingFields form={form} owner={company.owner} groupNames={groupNamesOf(companies)} />
      <DialogNote>{companyDirectoryWording.text("editCompany.statusChangesByItself")}</DialogNote>
    </Modal>
  );
}
