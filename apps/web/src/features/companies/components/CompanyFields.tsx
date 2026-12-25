import { useId } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Field, Input } from "../../../components/ui";
import { CountryField } from "../../../components/ui/CountryField";
import { DateInput } from "../../../components/ui/DateInput";
import { FacetCombobox } from "../../../components/ui/FacetCombobox";
import { ListboxSelect } from "../../../components/ui/ListboxSelect";
import { todayKey } from "../../../lib/datetime";
import type { Colleague } from "../api/types";
import { RELATIONSHIP_ORDER, RELATIONSHIPS } from "../lib/companyLabels";
import type { CompanyFormValues } from "../lib/companyForm";
import { useOwnerOptions } from "../lib/useOwnerOptions";
import { ChoiceChips, FIELD_PAIR, LabelledGroup } from "./DialogParts";

type CompanyForm = UseFormReturn<CompanyFormValues>;

const STATUS_OPTIONS = RELATIONSHIP_ORDER.map((value) => ({ value, label: RELATIONSHIPS[value].label }));

/** What only a company typed in by hand asks for: a pick's website and country are the company database's. */
export function OwnFactsFields({ form }: { form: CompanyForm }) {
  const listId = useId();
  const { errors } = form.formState;
  return (
    <div className={FIELD_PAIR}>
      <Field label="Website · optional" error={errors.website?.message}>
        <Input {...form.register("website")} invalid={!!errors.website} placeholder="company.com" />
      </Field>
      <Field label="Country · optional" error={errors.country?.message}>
        <Controller
          control={form.control}
          name="country"
          render={({ field }) => (
            <CountryField listId={listId} value={field.value} invalid={!!errors.country} onChange={field.onChange} />
          )}
        />
      </Field>
    </div>
  );
}

export function IndustryAndCityFields({ form }: { form: CompanyForm }) {
  const { errors } = form.formState;
  return (
    <div className={FIELD_PAIR}>
      <Field label="Industry · optional" error={errors.industry?.message}>
        <Input {...form.register("industry")} invalid={!!errors.industry} placeholder="For example Logistics" />
      </Field>
      <Field label="City · optional" error={errors.city?.message}>
        <Input {...form.register("city")} invalid={!!errors.city} placeholder="For example Dubai" />
      </Field>
    </div>
  );
}

/** Where the company stands with the agency: its status, since when, who owns it and the group it belongs to. */
export function StandingFields({
  form,
  owner,
  groupNames,
}: {
  form: CompanyForm;
  /** Who holds it now, offered though they have left the team. */
  owner: Colleague | null;
  groupNames: readonly string[];
}) {
  const listId = useId();
  const owners = useOwnerOptions(owner);
  const { errors } = form.formState;
  const isClient = form.watch("relationship") !== "PROSPECT";
  return (
    <>
      <Controller
        control={form.control}
        name="relationship"
        render={({ field }) => (
          <ChoiceChips label="Status" options={STATUS_OPTIONS} value={field.value} onChange={field.onChange} />
        )}
      />
      <div className={FIELD_PAIR}>
        <LabelledGroup label="Owner">
          <Controller
            control={form.control}
            name="ownerUserId"
            render={({ field }) => (
              <ListboxSelect aria-label="Owner" options={owners} value={field.value} onChange={field.onChange} />
            )}
          />
        </LabelledGroup>
        {isClient && (
          <Field label="Client since · optional" error={errors.clientSince?.message}>
            <Controller
              control={form.control}
              name="clientSince"
              render={({ field }) => <DateInput value={field.value} max={todayKey()} onChange={field.onChange} />}
            />
          </Field>
        )}
        <Field label="Part of a group · optional" error={errors.groupName?.message}>
          <Controller
            control={form.control}
            name="groupName"
            render={({ field }) => (
              <FacetCombobox
                listId={listId}
                noun="groups"
                value={field.value}
                options={groupNames.map((name) => ({ value: name, label: name }))}
                allowFreeText
                invalid={!!errors.groupName}
                placeholder="Parent company"
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      </div>
    </>
  );
}
