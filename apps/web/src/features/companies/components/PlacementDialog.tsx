import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { ConsentCheckbox, Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { DateInput } from "../../../components/ui/DateInput";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import { PossibleDuplicateDialog } from "../../candidates/components/PossibleDuplicateDialog";
import * as directoryApi from "../api/companyDirectoryApi";
import type { AddPlacementPayload, CompanyPerson, CompanyRow, Placement } from "../api/types";
import { namesakesIn } from "../lib/namesakes";
import { companyDirectoryWording } from "../wording";
import { DialogActions, DialogNote, FIELD_PAIR } from "./DialogParts";
import { PlacedPersonField, type PlacedPerson } from "./PlacedPersonField";

const GUARANTEE_MAX_MONTHS = 60;

/** Mirrors `AddPlacementRequest` and `EditPlacementRequest`. */
const placementSchema = z.object({
  roleTitle: z.string().trim().min(1, "Enter the role").max(160, { error: () => companyDirectoryWording.text("addPlacement.roleTooLong") }),
  startDate: z.string().min(1, { error: () => companyDirectoryWording.text("addPlacement.chooseStartDate") }),
  guaranteeMonths: z
    .string()
    .trim()
    .regex(/^\d+$/, { error: () => companyDirectoryWording.text("addPlacement.enterMonths") })
    .refine((value) => Number(value) <= GUARANTEE_MAX_MONTHS, { error: () => companyDirectoryWording.text("addPlacement.upToMonths", { max: GUARANTEE_MAX_MONTHS }) }),
  setOffLimits: z.boolean(),
});

type PlacementFormValues = z.infer<typeof placementSchema>;
type WhoWasPlaced = Pick<AddPlacementPayload, "personId" | "personName" | "addAsNewPerson">;

const FIELD_NAMES: Record<string, keyof PlacementFormValues | "person"> = {
  roleTitle: "roleTitle",
  startDate: "startDate",
  guaranteeMonths: "guaranteeMonths",
  personName: "person",
  personId: "person",
};

/** An earlier placement written down, or one already held corrected: who was placed never changes, only the terms. */
export function PlacementDialog({
  company,
  people,
  placement,
  onClose,
}: {
  company: Pick<CompanyRow, "id" | "name">;
  people: readonly CompanyPerson[];
  placement: Placement | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [person, setPerson] = useState<PlacedPerson>({ personId: null, name: "" });
  const [personError, setPersonError] = useState<string | undefined>();
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<PlacementFormValues>({
    resolver: zodResolver(placementSchema),
    defaultValues: {
      roleTitle: placement?.roleTitle ?? "",
      startDate: placement?.startDate ?? "",
      guaranteeMonths: String(placement?.guaranteeMonths ?? 12),
      setOffLimits: false,
    },
  });
  const { errors } = form.formState;

  const [namesakes, setNamesakes] = useState<{ values: PlacementFormValues; personIds: string[] } | null>(null);
  const saving = useMutation({
    mutationFn: ({ values, who }: { values: PlacementFormValues; who: WhoWasPlaced }) => {
      const { setOffLimits, ...own } = values;
      const terms = { ...own, guaranteeMonths: Number(own.guaranteeMonths) };
      return placement
        ? directoryApi.editPlacement(company.id, placement.id, terms)
        : directoryApi.addPlacement(company.id, { ...terms, ...who, setOffLimits });
    },
    onSuccess: () => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("addPlacement.savedToast"));
      onClose();
    },
    onError: (error, { values }) => {
      const personIds = namesakesIn(error);
      setNamesakes(personIds.length > 0 ? { values, personIds } : null);
      if (personIds.length > 0) return;
      const { fields, formMessage } = fieldErrorsFrom(error, FIELD_NAMES);
      const { person: refusedPerson, ...own } = fields;
      setPersonError(refusedPerson);
      for (const [name, message] of Object.entries(own)) form.setError(name as keyof PlacementFormValues, { message });
      setRefusal(formMessage);
    },
  });
  const submit = () => {
    const unnamed = placement === null && !person.personId && !person.name.trim();
    setPersonError(unnamed ? companyDirectoryWording.text("addPlacement.choosePerson") : undefined);
    setRefusal(null);
    void form.handleSubmit((values) => {
      if (!unnamed) {
        saving.mutate({ values, who: person.personId ? { personId: person.personId } : { personName: person.name.trim() } });
      }
    })();
  };

  if (namesakes) {
    const { values, personIds } = namesakes;
    const personName = person.name.trim();
    return (
      <PossibleDuplicateDialog
        fullName={personName}
        employerName={company.name}
        personIds={personIds}
        isSaving={saving.isPending}
        onUseExisting={(personId) => saving.mutate({ values, who: { personId } })}
        onAddAsNew={() => saving.mutate({ values, who: { personName, addAsNewPerson: true } })}
        onClose={() => setNamesakes(null)}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`${placement ? "Edit" : "Add a"} placement · ${company.name}`}
      closeButton
      className="md:w-[560px]"
      onSubmit={submit}
      footer={<DialogActions action={placement ? "Save" : "Add placement"} saving={saving.isPending} onCancel={onClose} />}
    >
      <FormError message={refusal} />
      {!placement && <DialogNote>{companyDirectoryWording.text("addPlacement.addedForYou")}</DialogNote>}
      <div className={FIELD_PAIR}>
        {placement ? (
          <Field label="Person">
            <Input value={placement.personName ?? companyDirectoryWording.text("addPlacement.personNoLongerHere")} disabled readOnly />
          </Field>
        ) : (
          <PlacedPersonField value={person} people={people} error={personError} onChange={setPerson} />
        )}
        <Field label="Role" error={errors.roleTitle?.message}>
          <Input {...form.register("roleTitle")} invalid={!!errors.roleTitle} placeholder="For example Group CFO" />
        </Field>
        <Field label="Start date" error={errors.startDate?.message}>
          <Controller
            control={form.control}
            name="startDate"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field label="Guarantee in months" error={errors.guaranteeMonths?.message}>
          <Input {...form.register("guaranteeMonths")} inputMode="numeric" invalid={!!errors.guaranteeMonths} />
        </Field>
      </div>
      {!placement && (
        <Controller
          control={form.control}
          name="setOffLimits"
          render={({ field }) => (
            <ConsentCheckbox checked={field.value} onChange={field.onChange}>
              {companyDirectoryWording.text("addPlacement.setOffLimits")}
            </ConsentCheckbox>
          )}
        />
      )}
    </Modal>
  );
}
