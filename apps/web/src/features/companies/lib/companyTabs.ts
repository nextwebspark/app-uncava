export const COMPANY_TABS = ["overview", "notes", "people", "positions", "activity"] as const;

export type CompanyTab = (typeof COMPANY_TABS)[number];

export function companyTabOf(value: string | null): CompanyTab {
  return COMPANY_TABS.find((tab) => tab === value) ?? "overview";
}
