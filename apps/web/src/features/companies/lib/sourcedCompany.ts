import { websiteDomain } from "../../../lib/websiteDomain";
import type { OffLimitsCompany } from "../api/types";

/** A company as a sourcing screen holds it. */
export interface SourcedCompany {
  apolloAccountId?: string | null;
  website?: string | null;
  companyName: string;
}

/** Its row in the company database when both have one; otherwise its website, then its name as written. */
export function offLimitsHolding(
  offLimits: readonly OffLimitsCompany[],
  company: SourcedCompany,
): OffLimitsCompany | undefined {
  const domain = websiteDomain(company.website);
  const name = company.companyName.trim().toLowerCase();
  const unidentified = offLimits.filter((held) => !held.apolloAccountId || !company.apolloAccountId);
  return (
    offLimits.find((held) => held.apolloAccountId !== null && held.apolloAccountId === company.apolloAccountId) ??
    unidentified.find((held) => held.domain !== null && held.domain === domain) ??
    unidentified.find((held) => held.companyName.trim().toLowerCase() === name)
  );
}
