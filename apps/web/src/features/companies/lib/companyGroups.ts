import type { CompanyRow } from "../api/types";

/** The groups already named, for a field that would otherwise start a second spelling of one. */
export function groupNamesOf(companies: readonly CompanyRow[]): string[] {
  const byKey = new Map<string, string>();
  for (const { groupName } of companies) if (groupName) byKey.set(groupName.toLowerCase(), groupName);
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

/** The live companies in the same group as `company`, itself included; just itself when it is in none. */
export function groupOf(company: CompanyRow, companies: readonly CompanyRow[]): CompanyRow[] {
  const key = company.groupName?.toLowerCase();
  if (!key) return [company];
  const others = companies.filter(
    (other) => other.id !== company.id && !other.archivedAt && other.groupName?.toLowerCase() === key,
  );
  return [company, ...others.sort((a, b) => a.name.localeCompare(b.name))];
}
