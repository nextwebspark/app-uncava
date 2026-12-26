import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import { useAuth } from "../../auth/AuthProvider";
import { companyLocation } from "../../clients/lib/companyPick";
import type { CompanySuggestion } from "../../strategy/api/types";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import {
  addPayloadOf,
  COMPANY_FORM_FIELDS,
  companyFormSchema,
  newCompanyValues,
  type CompanyFormValues,
} from "../lib/companyForm";
import { groupNamesOf } from "../lib/companyGroups";
import { companyDirectoryWording } from "../wording";
import { CompanySearch } from "./CompanySearch";
import { IndustryAndCityFields, OwnFactsFields, StandingFields } from "./CompanyFields";
import { DialogActions } from "./DialogParts";

type Source = { kind: "searching"; query: string } | { kind: "picked"; company: CompanySuggestion } | { kind: "by-hand" };

export function AddCompanyDialog({
  companies,
  initialQuery,
  onClose,
  onOpenCompany,
}: {
  companies: readonly CompanyRow[];
  /** What the page's search was looking for when it found nothing. */
  initialQuery: string;
  onClose: () => void;
  onOpenCompany: (companyId: string) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [source, setSource] = useState<Source>({ kind: "searching", query: initialQuery });
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: newCompanyValues(user?.id ?? ""),
  });

  const adding = useMutation({
    mutationFn: (values: CompanyFormValues) =>
      directoryApi.addCompany(addPayloadOf(values, source.kind === "picked" ? source.company : null)),
    onSuccess: ({ company }) => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("addCompany.addedToast", { name: company.name }));
      onClose();
      onOpenCompany(company.id);
    },
    onError: (error) => {
      const { fields, formMessage } = fieldErrorsFrom(error, COMPANY_FORM_FIELDS);
      for (const [name, message] of Object.entries(fields)) form.setError(name as keyof CompanyFormValues, { message });
      setRefusal(formMessage);
    },
  });

  const pick = (company: CompanySuggestion) => {
    // A pick draws none of these fields, so a bad website typed before it would refuse the form with nothing to see.
    form.reset({ ...form.getValues(), name: company.companyName, website: "", industry: "", city: "", country: "" });
    setSource({ kind: "picked", company });
  };
  const typeIn = (name: string) => {
    form.setValue("name", name);
    setSource({ kind: "by-hand" });
  };
  const searchAgain = () => {
    setRefusal(null);
    setSource({ kind: "searching", query: form.getValues("name") });
  };
  const submit = form.handleSubmit((values) => {
    setRefusal(null);
    adding.mutate(values);
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Add company"
      closeButton
      className="md:w-[560px]"
      onSubmit={() => void (source.kind !== "searching" && submit())}
      footer={
        <DialogActions
          action="Add company"
          saving={adding.isPending}
          missing={source.kind === "searching" ? companyDirectoryWording.text("addCompany.chooseOrAddByHand") : null}
          onCancel={onClose}
        />
      }
    >
      <FormError message={refusal} />
      {source.kind === "searching" ? (
        <CompanySearch
          companies={companies}
          initialQuery={source.query}
          onPick={pick}
          onByHand={typeIn}
          onOpenHeld={(companyId) => {
            onClose();
            onOpenCompany(companyId);
          }}
        />
      ) : (
        <>
          {source.kind === "picked" ? (
            <PickedCompany company={source.company} onChange={searchAgain} />
          ) : (
            <>
              {/* Beside the field, not its `action`: a button inside the label is what a click on the label presses. */}
              <div className="relative">
                <Field label="Company" error={form.formState.errors.name?.message}>
                  <Input {...form.register("name")} invalid={!!form.formState.errors.name} />
                </Field>
                <span className="absolute end-0 top-0">
                  <SearchAgain onClick={searchAgain} />
                </span>
              </div>
              <OwnFactsFields form={form} />
              <IndustryAndCityFields form={form} />
            </>
          )}
          <StandingFields form={form} owner={null} groupNames={groupNamesOf(companies)} />
        </>
      )}
    </Modal>
  );
}

function SearchAgain({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-note font-medium text-u-accent hover:underline">
      Search instead
    </button>
  );
}

function PickedCompany({ company, onChange }: { company: CompanySuggestion; onChange: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-u-control border border-u-border bg-u-raised px-3 py-2.5">
      <CompanyLogo name={company.companyName} logo={company.logoUrl} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-u-text">{company.companyName}</span>
        <span className="block truncate text-meta text-u-text3">
          {[company.industry, companyLocation(company)].filter(Boolean).join(" · ")}
        </span>
      </span>
      <button type="button" onClick={onChange} className="text-note font-medium text-u-accent hover:underline">
        Change
      </button>
    </div>
  );
}
