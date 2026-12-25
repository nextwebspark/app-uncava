import { formatInstantDate, formatMonthYear, formatShortDate } from "../../../lib/datetime";
import type { CompanyRelationship, CompanyRow, DecisionRole, OffLimits, Touchpoint, TouchpointKind } from "../api/types";

export const RELATIONSHIPS: Readonly<Record<CompanyRelationship, { label: string; className: string }>> = {
  PROSPECT: { label: "Prospect", className: "bg-u-accent-tint text-u-accent" },
  ACTIVE_CLIENT: { label: "Active client", className: "bg-u-direct-tint text-u-direct" },
  PAST_CLIENT: { label: "Past client", className: "bg-u-raised text-u-text2" },
};

export const RELATIONSHIP_ORDER: readonly CompanyRelationship[] = ["PROSPECT", "ACTIVE_CLIENT", "PAST_CLIENT"];

export const DECISION_ROLES: readonly { value: DecisionRole; label: string }[] = [
  { value: "DECISION_MAKER", label: "Decision-maker" },
  { value: "CHAMPION", label: "Champion" },
  { value: "INFLUENCER", label: "Influencer" },
  { value: "OTHER", label: "Other" },
];

export function decisionRoleLabel(role: DecisionRole): string {
  return DECISION_ROLES.find((offered) => offered.value === role)?.label ?? "Other";
}

const TOUCHPOINT_VERBS: Readonly<Record<TouchpointKind, string>> = {
  CALL: "called",
  MEETING: "met",
  EMAIL: "emailed",
  LINKEDIN: "on LinkedIn",
  WHATSAPP: "on WhatsApp",
};

export const TOUCHPOINT_LABELS: Readonly<Record<TouchpointKind, string>> = {
  CALL: "Call",
  MEETING: "Meeting",
  EMAIL: "Email",
  LINKEDIN: "LinkedIn message",
  WHATSAPP: "WhatsApp message",
};

/** "met 9 Dec", or "not contacted". A date of another year carries it. */
export function lastContactLabel(contact: Touchpoint | null): string {
  return contact ? `${TOUCHPOINT_VERBS[contact.kind]} ${contactDate(contact.at)}` : "not contacted";
}

export function contactDate(at: string, now: Date = new Date()): string {
  const older = new Date(at).getFullYear() !== now.getFullYear();
  return (older ? formatInstantDate(at) : formatShortDate(at)) ?? "—";
}

/** The chip a row draws: how long nobody may be sourced from here. */
export function offLimitsLabel(offLimits: OffLimits): string {
  return offLimits.until ? `Until ${formatInstantDate(offLimits.until)}` : "Live mandate";
}

/** "Utilities · Abu Dhabi · part of Meridian Holdings", less what the company does not carry. */
export function companyContext(company: Pick<CompanyRow, "industry" | "city" | "country" | "groupName">): string {
  return [company.industry, company.city ?? company.country, company.groupName && `part of ${company.groupName}`]
    .filter(Boolean)
    .join(" · ");
}

export function clientSinceLabel(clientSince: string | null): string | null {
  return clientSince && `client since ${formatMonthYear(clientSince)}`;
}

export function countedCompanies(count: number): string {
  return count === 1 ? "1 company" : `${count.toLocaleString()} companies`;
}

export function countedPeople(count: number): string {
  return count === 1 ? "1 person" : `${count.toLocaleString()} people`;
}
