import type { ICONS } from "../../../components/layout/Icon";
import type { CompanyPerson, CompanyRow } from "../api/types";
import { companyDirectoryWording } from "../wording";

export const COMPANY_VIEW_KEYS = [
  "all",
  "mine",
  "prospects",
  "active",
  "past",
  "archived",
  "quiet",
  "off-limits",
] as const;

export type CompanyViewKey = (typeof COMPANY_VIEW_KEYS)[number];

export interface CompanyView {
  key: CompanyViewKey;
  label: string;
  /** The chip on a phone, where the rail is a row. */
  shortLabel: string;
  icon: keyof typeof ICONS;
  needsAttention: boolean;
}

export const COMPANY_VIEWS: readonly CompanyView[] = [
  {
    key: "all",
    label: "All companies",
    shortLabel: "All",
    icon: "building",
    needsAttention: false,
  },
  {
    key: "mine",
    label: "My companies",
    shortLabel: "Mine",
    icon: "profile",
    needsAttention: false,
  },
  {
    key: "prospects",
    label: "Prospects",
    shortLabel: "Prospects",
    icon: "myProjects",
    needsAttention: false,
  },
  {
    key: "active",
    label: "Active clients",
    shortLabel: "Active clients",
    icon: "check",
    needsAttention: false,
  },
  {
    key: "past",
    label: "Past clients",
    shortLabel: "Past clients",
    icon: "reschedule",
    needsAttention: false,
  },
  {
    key: "archived",
    label: "Archived",
    shortLabel: "Archived",
    icon: "archive",
    needsAttention: false,
  },
  {
    key: "quiet",
    label: ["Gone quiet", "90 days"].join(" · "),
    shortLabel: "Quiet",
    icon: "moon",
    needsAttention: true,
  },
  {
    key: "off-limits",
    label: "Off-limits ending soon",
    shortLabel: "Off-limits ending",
    icon: "shield",
    needsAttention: true,
  },
];

/** Read as it is drawn, so a reworded one shows. */
export function describeView(view: CompanyViewKey): string {
  return companyDirectoryWording.text(`views.${view}`);
}

export function companyViewOf(key: CompanyViewKey): CompanyView {
  return COMPANY_VIEWS.find((view) => view.key === key) ?? COMPANY_VIEWS[0];
}

export function inView(company: CompanyRow, view: CompanyViewKey, userId: string | undefined): boolean {
  if (view === "archived") return company.archivedAt !== null;
  if (company.archivedAt !== null) return false;
  switch (view) {
    case "all":
      return true;
    case "mine":
      return company.owner !== null && company.owner.userId === userId;
    case "prospects":
      return company.relationship === "PROSPECT";
    case "active":
      return company.relationship === "ACTIVE_CLIENT";
    case "past":
      return company.relationship === "PAST_CLIENT";
    case "quiet":
      return company.goneQuiet;
    case "off-limits":
      return company.offLimits?.endingSoon ?? false;
  }
}

export function viewCounts(
  companies: readonly CompanyRow[],
  userId: string | undefined,
): Record<CompanyViewKey, number> {
  return Object.fromEntries(
    COMPANY_VIEW_KEYS.map((key) => [key, companies.filter((company) => inView(company, key, userId)).length]),
  ) as Record<CompanyViewKey, number>;
}

/** Name, industry, city, group, owner or a decision-maker: whatever somebody remembers a company by. */
export function searchCompanyRows(companies: readonly CompanyRow[], query: string): CompanyRow[] {
  return companies.filter((company) =>
    matches(query, [
      company.name,
      company.industry,
      company.city,
      company.country,
      company.groupName,
      company.domain,
      company.owner?.name,
      ...company.decisionMakerNames,
    ]),
  );
}

export interface PersonAtCompany {
  person: CompanyPerson;
  company: CompanyRow;
}

/** The people at `companies`, matched by their own name and title or by the company's name. */
export function peopleAt(
  people: readonly CompanyPerson[],
  companies: readonly CompanyRow[],
  query: string,
): PersonAtCompany[] {
  const byId = new Map(companies.map((company) => [company.id, company]));
  return people.flatMap((person) => {
    const company = byId.get(person.companyId);
    return company && matches(query, [person.fullName, person.title, company.name]) ? [{ person, company }] : [];
  });
}

function matches(query: string, values: readonly (string | null | undefined)[]): boolean {
  const needle = query.trim().toLowerCase();
  return !needle || values.some((value) => value?.toLowerCase().includes(needle));
}
