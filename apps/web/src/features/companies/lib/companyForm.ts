import { z } from "zod";
import { optionalWebAddress } from "../../../lib/formFields";
import type { AddCompanyPayload, CompanyRow, EditCompanyPayload } from "../api/types";
import { companyDirectoryWording } from "../wording";

/** Mirrors `AddCompanyRequest` and `EditCompanyRequest`; `docs/validation-matrix.md` has the rows. */
export const companyFormSchema = z.object({
  name: z.string().trim().min(1, { error: () => companyDirectoryWording.text("editCompany.enterName") }).max(160, { error: () => companyDirectoryWording.text("editCompany.nameTooLong") }),
  website: optionalWebAddress("website"),
  industry: z.string().trim().max(96, { error: () => companyDirectoryWording.text("editCompany.industryTooLong") }),
  city: z.string().trim().max(96, { error: () => companyDirectoryWording.text("editCompany.cityTooLong") }),
  country: z.string().trim().max(64, { error: () => companyDirectoryWording.text("editCompany.countryTooLong") }),
  relationship: z.enum(["PROSPECT", "ACTIVE_CLIENT", "PAST_CLIENT"]),
  clientSince: z.string(),
  ownerUserId: z.string(),
  groupName: z.string().trim().max(160, { error: () => companyDirectoryWording.text("editCompany.groupTooLong") }),
});

export type CompanyFormValues = z.infer<typeof companyFormSchema>;

type CompanyFormField = keyof CompanyFormValues;

/** The server's field names, which match the form's. */
export const COMPANY_FORM_FIELDS = sameNames(Object.keys(companyFormSchema.shape) as CompanyFormField[]);

/** What the company's panel edits in place. Its status and owner are dropdowns of their own. */
export type CompanySection = "details" | "relationship";

const SECTION_FIELDS: Readonly<Record<CompanySection, readonly CompanyFormField[]>> = {
  details: ["name", "website", "industry", "city", "country", "groupName"],
  relationship: ["clientSince"],
};

export function companySectionOf(param: string | null): CompanySection | null {
  return param !== null && param in SECTION_FIELDS ? (param as CompanySection) : null;
}

export function fieldsOfSection(section: CompanySection): Record<string, CompanyFormField> {
  return sameNames(SECTION_FIELDS[section]);
}

function sameNames(fields: readonly CompanyFormField[]): Record<string, CompanyFormField> {
  return Object.fromEntries(fields.map((name) => [name, name]));
}

export function newCompanyValues(ownerUserId: string): CompanyFormValues {
  return {
    name: "",
    website: "",
    industry: "",
    city: "",
    country: "",
    relationship: "PROSPECT",
    clientSince: "",
    ownerUserId,
    groupName: "",
  };
}

export function companyValuesOf(company: CompanyRow): CompanyFormValues {
  return {
    name: company.name,
    website: company.domain ?? "",
    industry: company.industry ?? "",
    city: company.city ?? "",
    country: company.country ?? "",
    relationship: company.relationship,
    clientSince: company.clientSince ?? "",
    ownerUserId: company.owner?.userId ?? "",
    groupName: company.groupName ?? "",
  };
}

/** A prospect has never been a client, so whatever date the form still holds is not sent. */
function standingOf(values: CompanyFormValues) {
  return {
    relationship: values.relationship,
    clientSince: values.relationship === "PROSPECT" ? null : values.clientSince || null,
    ownerUserId: values.ownerUserId || null,
    groupName: values.groupName || null,
  };
}

export function editPayloadOf(values: CompanyFormValues): EditCompanyPayload {
  return {
    name: values.name,
    industry: values.industry,
    city: values.city,
    country: values.country,
    website: values.website,
    ...standingOf(values),
  };
}

/**
 * The section's own fields over the company as it is held now: the form was seeded when it opened, and its copy of
 * the status would undo one changed from the dropdown since.
 */
export function sectionPayloadOf(
  company: CompanyRow,
  section: CompanySection,
  values: CompanyFormValues,
): EditCompanyPayload {
  const edited = Object.fromEntries(SECTION_FIELDS[section].map((name) => [name, values[name]]));
  return editPayloadOf({ ...companyValuesOf(company), ...edited });
}

/** A pick sends its id and its industry: the server reads the rest from the company database itself. */
export function addPayloadOf(
  values: CompanyFormValues,
  picked: { apolloAccountId: string; industry: string | null } | null,
): AddCompanyPayload {
  if (picked) {
    return {
      apolloAccountId: picked.apolloAccountId,
      ...(picked.industry && { industry: picked.industry }),
      ...standingOf(values),
    };
  }
  return {
    name: values.name,
    website: values.website || undefined,
    industry: values.industry || undefined,
    city: values.city || undefined,
    country: values.country || undefined,
    ...standingOf(values),
  };
}
