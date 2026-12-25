import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { DateInput } from "../../../components/ui/DateInput";
import { todayKey } from "../../../lib/datetime";
import { fieldErrorsFrom } from "../../../lib/formErrors";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyDetail, OffLimitsMode } from "../api/types";
import { groupOffLimitsSentence } from "../lib/offLimitsSentence";
import { companyDirectoryWording } from "../wording";
import { ChoiceChips, DialogActions, DialogNote } from "./DialogParts";

const REASON_MAX = 500;

const modesOffered = (): readonly { value: OffLimitsMode; label: string }[] => [
  { value: "WHILE_LIVE", label: companyDirectoryWording.text("offLimits.modeWhileLive") },
  { value: "UNTIL", label: "Until a date" },
  { value: "NONE", label: "Not off-limits" },
];

const COVERS = [
  { value: "group", label: "Whole group" },
  { value: "company", label: "This company only" },
] as const;

export function OffLimitsDialog({ detail, onClose }: { detail: CompanyDetail; onClose: () => void }) {
  const { company, offLimitsTerm: term } = detail;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<OffLimitsMode>(term.mode);
  const [until, setUntil] = useState(term.until ?? "");
  // Nothing agreed yet: a company in a group is usually agreed for all of it, as the design opens.
  const [covers, setCovers] = useState<(typeof COVERS)[number]["value"]>(
    term.mode === "NONE" || term.coversGroup ? "group" : "company",
  );
  const [reason, setReason] = useState(term.reason ?? "");
  const [errors, setErrors] = useState<{ until?: string; reason?: string }>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const coversGroup = company.groupName !== null && covers === "group";

  const saving = useMutation({
    mutationFn: () =>
      directoryApi.setOffLimits(company.id, {
        mode,
        until: mode === "UNTIL" ? until : null,
        coversGroup: mode !== "NONE" && coversGroup,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("offLimits.savedToast", { name: company.name }));
      onClose();
    },
    onError: (error) => {
      const { fields, formMessage } = fieldErrorsFrom(error, { until: "until", reason: "reason" } as const);
      setErrors(fields);
      setRefusal(formMessage);
    },
  });

  const submit = () => {
    const found = {
      until: mode !== "UNTIL" ? undefined : !until ? "Choose a date" : until < todayKey() ? companyDirectoryWording.text("offLimits.dateHasPassed") : undefined,
      reason: reason.trim().length > REASON_MAX ? companyDirectoryWording.text("offLimits.reasonTooLong") : undefined,
    };
    setErrors(found);
    setRefusal(null);
    if (!found.until && !found.reason) saving.mutate();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Off-limits · ${company.name}`}
      closeButton
      className="md:w-[500px]"
      onSubmit={submit}
      footer={<DialogActions action="Save" saving={saving.isPending} onCancel={onClose} />}
    >
      <FormError message={refusal} />
      <ChoiceChips label="Is it off-limits for sourcing?" options={modesOffered()} value={mode} onChange={setMode} />
      {mode === "WHILE_LIVE" && (
        <p className="mb-4 text-note text-u-text3">{companyDirectoryWording.text("offLimits.whileLive")}</p>
      )}
      {mode === "UNTIL" && (
        <Field label="Until" error={errors.until}>
          <DateInput value={until} min={todayKey()} onChange={setUntil} />
        </Field>
      )}
      {mode !== "NONE" && company.groupName && (
        <ChoiceChips label="Covers" options={COVERS} value={covers} onChange={setCovers} />
      )}
      {mode !== "NONE" && (
        <Field label="Why · optional" error={errors.reason}>
          <Input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            invalid={!!errors.reason}
            placeholder="For example: agreed in their 2025 terms"
          />
        </Field>
      )}
      <DialogNote icon="shield">
        {mode === "NONE"
          ? (groupOffLimitsSentence(company.offLimits) ??
            companyDirectoryWording.text("offLimits.researchersCanSource", { name: company.name }))
          : companyDirectoryWording.text("offLimits.researchersSeeAWarning", {
              where: coversGroup ? `every company in ${company.groupName}` : company.name,
            })}
      </DialogNote>
    </Modal>
  );
}
