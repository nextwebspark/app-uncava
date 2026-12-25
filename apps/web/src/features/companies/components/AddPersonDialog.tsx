import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { ApiRequestError } from "../../../lib/apiClient";
import { isValidEmail } from "../../../lib/email";
import { codeOf } from "../../../lib/errorCodes";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import { PossibleDuplicateDialog } from "../../candidates/components/PossibleDuplicateDialog";
import * as directoryApi from "../api/companyDirectoryApi";
import type { AddCompanyPersonPayload, CompanyRow } from "../api/types";
import { DECISION_ROLES } from "../lib/companyLabels";
import { companyDirectoryWording } from "../wording";
import { ChoiceChips, DialogActions, DialogNote, FIELD_PAIR } from "./DialogParts";

/** Mirrors `AddCompanyPersonRequest`. */
const personSchema = z.object({
  fullName: z.string().trim().min(1, "Enter their name").max(200, { error: () => companyDirectoryWording.text("addPerson.nameTooLong") }),
  title: z.string().trim().max(200, { error: () => companyDirectoryWording.text("addPerson.titleTooLong") }),
  decisionRole: z.enum(["DECISION_MAKER", "CHAMPION", "INFLUENCER", "OTHER"]),
  email: z
    .string()
    .trim()
    .max(320, { error: () => companyDirectoryWording.text("addPerson.emailTooLong") })
    .refine((value) => value === "" || isValidEmail(value), { error: () => companyDirectoryWording.text("addPerson.emailNotValid") }),
  phone: z.string().trim().max(50, { error: () => companyDirectoryWording.text("addPerson.phoneTooLong") }),
});

type PersonFormValues = z.infer<typeof personSchema>;

const FIELD_NAMES: Record<string, keyof PersonFormValues> = {
  fullName: "fullName",
  title: "title",
  decisionRole: "decisionRole",
  email: "email",
  phone: "phone",
};

export function AddPersonDialog({
  company,
  onClose,
  onAdded,
}: {
  company: Pick<CompanyRow, "id" | "name">;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [refusal, setRefusal] = useState<string | null>(null);
  const [namesakes, setNamesakes] = useState<{ payload: AddCompanyPersonPayload; personIds: string[] } | null>(null);
  const form = useForm<PersonFormValues>({
    resolver: zodResolver(personSchema),
    defaultValues: { fullName: "", title: "", decisionRole: "DECISION_MAKER", email: "", phone: "" },
  });
  const { errors } = form.formState;

  const adding = useMutation({
    mutationFn: (payload: AddCompanyPersonPayload) => directoryApi.addCompanyPerson(company.id, payload),
    onSuccess: (person) => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(
        companyDirectoryWording.text("addPerson.addedToast", { name: person.fullName, company: company.name }),
      );
      onClose();
      onAdded?.();
    },
    onError: (error, payload) => {
      if (codeOf(error) === "CANDIDATE_POSSIBLE_DUPLICATE" && error instanceof ApiRequestError) {
        const personIds = error.problem.personIds ?? [];
        if (personIds.length > 0) {
          setNamesakes({ payload, personIds });
          return;
        }
      }
      setNamesakes(null);
      const { fields, formMessage } = fieldErrorsFrom(error, FIELD_NAMES);
      for (const [name, message] of Object.entries(fields)) form.setError(name as keyof PersonFormValues, { message });
      setRefusal(formMessage);
    },
  });
  const submit = form.handleSubmit((values) => {
    setRefusal(null);
    adding.mutate(values);
  });

  if (namesakes) {
    return (
      <PossibleDuplicateDialog
        fullName={namesakes.payload.fullName}
        employerName={company.name}
        personIds={namesakes.personIds}
        isSaving={adding.isPending}
        onUseExisting={(existingPersonId) => adding.mutate({ ...namesakes.payload, existingPersonId })}
        onAddAsNew={() => adding.mutate({ ...namesakes.payload, addAsNewPerson: true })}
        onClose={() => setNamesakes(null)}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Add a person · ${company.name}`}
      closeButton
      className="md:w-[560px]"
      onSubmit={() => void submit()}
      footer={<DialogActions action="Add person" saving={adding.isPending} onCancel={onClose} />}
    >
      <FormError message={refusal} />
      <div className={FIELD_PAIR}>
        <Field label="Full name" error={errors.fullName?.message}>
          <Input {...form.register("fullName")} invalid={!!errors.fullName} />
        </Field>
        <Field label="Job title · optional" error={errors.title?.message}>
          <Input {...form.register("title")} invalid={!!errors.title} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="decisionRole"
        render={({ field }) => (
          <ChoiceChips
            label="Their part in the decision"
            options={DECISION_ROLES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className={FIELD_PAIR}>
        <Field label="Work email · optional" error={errors.email?.message}>
          <Input {...form.register("email")} type="email" invalid={!!errors.email} placeholder="name@company.com" />
        </Field>
        <Field label="Phone · optional" error={errors.phone?.message}>
          <Input {...form.register("phone")} type="tel" invalid={!!errors.phone} />
        </Field>
      </div>
      <DialogNote>{companyDirectoryWording.text("addPerson.linkedNotDoubled")}</DialogNote>
    </Modal>
  );
}
