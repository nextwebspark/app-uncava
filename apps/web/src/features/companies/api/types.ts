/**
 * The Companies page's API contract (`businessdevelopment`), agency workspaces only. A company here is the same row a
 * client record is: `id` opens it in `clients` too.
 */

export type CompanyRelationship = "PROSPECT" | "ACTIVE_CLIENT" | "PAST_CLIENT";

export type DecisionRole = "DECISION_MAKER" | "CHAMPION" | "INFLUENCER" | "OTHER";

export type TouchpointKind = "CALL" | "MEETING" | "EMAIL" | "LINKEDIN" | "WHATSAPP";

export type OffLimitsMode = "NONE" | "WHILE_LIVE" | "UNTIL";

export interface Colleague {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export interface Touchpoint {
  kind: TouchpointKind;
  at: string;
}

/** A company nobody may be sourced from today. It says nothing about pitching for work there, which is always allowed. */
export interface OffLimits {
  /** The last day it holds; null while it lasts as long as a live search does. */
  until: string | null;
  endingSoon: boolean;
  /** The company whose term reaches this one through their group; null when the term is its own. */
  groupCompanyName: string | null;
}

export interface CompanyRow {
  id: string;
  name: string;
  logoUrl: string | null;
  industry: string | null;
  city: string | null;
  country: string | null;
  domain: string | null;
  /** Null for a company typed in by hand, whose facts are the agency's own to edit. */
  apolloAccountId: string | null;
  groupName: string | null;
  relationship: CompanyRelationship;
  clientSince: string | null;
  owner: Colleague | null;
  decisionMakerNames: string[];
  decisionMakerCount: number;
  lastContact: Touchpoint | null;
  goneQuiet: boolean;
  meetingsInYear: number;
  offLimits: OffLimits | null;
  archivedAt: string | null;
}

/** The term as it was agreed, which the edit form opens on; {@link CompanyRow.offLimits} is what holds today. */
export interface OffLimitsTerm {
  mode: OffLimitsMode;
  until: string | null;
  coversGroup: boolean;
  reason: string | null;
  /** The role of the placement the date came from, when it was not set by hand. */
  placementRole: string | null;
}

export interface CompanyColleague {
  colleague: Colleague;
  meetings: number;
  lastContactAt: string;
}

export interface Placement {
  id: string;
  personId: string;
  personName: string | null;
  roleTitle: string | null;
  startDate: string;
  guaranteeMonths: number;
  guaranteeUntil: string | null;
  /** The position it came from; null for an earlier one added by hand. */
  projectId: string | null;
}

export interface CompanyDetail {
  company: CompanyRow;
  offLimitsTerm: OffLimitsTerm;
  colleagues: CompanyColleague[];
  placements: Placement[];
}

export interface CompanyPerson {
  companyId: string;
  personId: string;
  fullName: string;
  title: string | null;
  decisionRole: DecisionRole;
  placedByUs: boolean;
  lastContact: Touchpoint | null;
  hasEmail: boolean;
  hasPhone: boolean;
  doNotContact: boolean;
}

export interface CompanyActivity {
  personId: string;
  personName: string;
  colleague: Colleague | null;
  kind: TouchpointKind;
  at: string;
}

export interface OffLimitsCompany {
  companyId: string;
  companyName: string;
  apolloAccountId: string | null;
  domain: string | null;
  offLimits: OffLimits;
}

/** Either a pick from the company database (`apolloAccountId`) or one typed in by hand (`name`). */
export interface AddCompanyPayload {
  apolloAccountId?: string;
  name?: string;
  website?: string;
  industry?: string;
  city?: string;
  country?: string;
  relationship: CompanyRelationship;
  clientSince: string | null;
  ownerUserId: string | null;
  groupName: string | null;
}

/** The whole form: an empty field clears what is held. */
export interface EditCompanyPayload {
  name: string;
  industry: string;
  city: string;
  country: string;
  website: string;
  relationship: CompanyRelationship;
  clientSince: string | null;
  ownerUserId: string | null;
  groupName: string | null;
}

export interface CompanyStatusPayload {
  relationship: CompanyRelationship;
  /** Left out, the company keeps the date it has. */
  clientSince?: string | null;
}

export interface OffLimitsPayload {
  mode: OffLimitsMode;
  until: string | null;
  coversGroup: boolean;
  reason: string;
}

export interface LinkGroupPayload {
  groupName: string;
  companyIds: string[];
}

export interface AddCompanyPersonPayload {
  fullName: string;
  title: string;
  decisionRole: DecisionRole;
  email: string;
  phone: string;
  /** The answers to "is this the same person?", asked when the name alone is already in the workspace. */
  existingPersonId?: string;
  addAsNewPerson?: boolean;
}

export interface AddPlacementPayload {
  personId?: string;
  personName?: string;
  /** "Somebody else", where the name typed is already known at the company. */
  addAsNewPerson?: boolean;
  roleTitle: string;
  startDate: string;
  guaranteeMonths: number;
  setOffLimits: boolean;
}

export type EditPlacementPayload = Pick<AddPlacementPayload, "roleTitle" | "startDate" | "guaranteeMonths">;
