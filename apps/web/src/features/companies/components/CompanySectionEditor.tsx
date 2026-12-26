import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, Input, useToast } from "../../../components/ui";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import { ProfileSectionForm } from "../../candidates/components/ProfileSectionForm";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import {
  companyFormSchema,
  companyValuesOf,
  fieldsOfSection,
  sectionPayloadOf,
  type CompanyFormValues,
  type CompanySection,
} from "../lib/companyForm";
import { groupNamesOf } from "../lib/companyGroups";
import { companyDirectoryWording } from "../wording";
import { ClientSinceField, GroupField, IndustryAndCityFields, OwnFactsFields } from "./CompanyFields";
import { FIELD_PAIR } from "./DialogParts";

/** One section of the company's panel edited where it is read, in the frame a person's profile uses. */
export function CompanySectionEditor({
  section,
  company,
  companies,
  onDone,
}: {
  section: CompanySection;
  company: CompanyRow;
  companies: readonly CompanyRow[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: companyValuesOf(company),
  });
  const { errors } = form.formState;

  const saving = useMutation({
    mutationFn: (values: CompanyFormValues) =>
      directoryApi.editCompany(company.id, sectionPayloadOf(company, section, values)),
    onSuccess: (saved) => {
      directoryApi.holdCompany(queryClient, saved);
      toast.success(companyDirectoryWording.text("editCompany.savedToast", { name: saved.company.name }));
      onDone();
    },
    onError: (error) => {
      const { fields, formMessage } = fieldErrorsFrom(error, fieldsOfSection(section));
      for (const [name, message] of Object.entries(fields)) form.setError(name as keyof CompanyFormValues, { message });
      setRefusal(formMessage);
    },
  });

  return (
    <ProfileSectionForm
      onSubmit={form.handleSubmit((values) => {
        setRefusal(null);
        saving.mutate(values);
      })}
      onCancel={onDone}
      saving={saving.isPending}
      error={refusal}
    >
      {section === "details" ? (
        <>
          <Field label="Name" error={errors.name?.message}>
            <Input {...form.register("name")} invalid={!!errors.name} />
          </Field>
          {company.apolloAccountId === null && <OwnFactsFields form={form} />}
          <IndustryAndCityFields form={form} />
          <GroupField form={form} groupNames={groupNamesOf(companies)} />
        </>
      ) : (
        <div className={FIELD_PAIR}>
          <ClientSinceField form={form} />
        </div>
      )}
    </ProfileSectionForm>
  );
}
