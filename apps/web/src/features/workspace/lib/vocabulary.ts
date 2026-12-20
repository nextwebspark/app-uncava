import { workspaceWording } from "../wording";
import { useAuth } from "../../auth/AuthProvider";
import type { WorkspaceMode } from "../../auth/api/types";

/** What a workspace calls the organisations it hires for, and the people there who read its work. */
export interface WorkspaceVocabulary {
  unit: string;
  units: string;
  unitLower: string;
  unitsLower: string;
  contact: string;
  contacts: string;
  contactLower: string;
  contactsLower: string;
  /** Team & access's line under the unit heading. */
  unitReportingLine: string;
  /** The registry's empty state: what one of these is, for someone who has none yet. */
  unitExplainer: string;
  /** Whose profile the assistant's starters are drawn from — the firm in-house, the client at an agency. */
  hiringCompanyPossessive: string;
  sectorStarterTag: string;
  /** Where to record that profile when the starters had to assume a sector. */
  hiringProfileHint: string;
  /** Settings' line under the workspace's own persona: what the assistant does with it. */
  firmPersonaHint: string;
  /** Who shares a position with a client contact; null at an agency, which is named instead. */
  positionSharer: string | null;
  /** The workspace's own firm, as a consultant's email signature names it. */
  ownFirm: string;
}

const COMPANY_VOCABULARY: WorkspaceVocabulary = Object.freeze({
  get unit() { return workspaceWording.text("vocabulary.companyUnit"); },
  get units() { return workspaceWording.text("vocabulary.companyUnits"); },
  get unitLower() { return workspaceWording.text("vocabulary.companyUnitLower"); },
  get unitsLower() { return workspaceWording.text("vocabulary.companyUnitsLower"); },
  get contact() { return workspaceWording.text("vocabulary.companyContact"); },
  get contacts() { return workspaceWording.text("vocabulary.companyContacts"); },
  get contactLower() { return workspaceWording.text("vocabulary.companyContactLower"); },
  get contactsLower() { return workspaceWording.text("vocabulary.companyContactsLower"); },
  get unitReportingLine() { return workspaceWording.text("vocabulary.companyUnitReportingLine"); },
  get unitExplainer() { return workspaceWording.text("vocabulary.companyUnitExplainer"); },
  get hiringCompanyPossessive() { return workspaceWording.text("vocabulary.companyHiringCompanyPossessive"); },
  get sectorStarterTag() { return workspaceWording.text("vocabulary.companySectorStarterTag"); },
  get hiringProfileHint() { return workspaceWording.text("vocabulary.companyHiringProfileHint"); },
  get firmPersonaHint() { return workspaceWording.text("vocabulary.companyFirmPersonaHint"); },
  get positionSharer() { return workspaceWording.text("vocabulary.companyPositionSharer"); },
  get ownFirm() { return workspaceWording.text("vocabulary.companyOwnFirm"); },
});

const AGENCY_VOCABULARY: WorkspaceVocabulary = Object.freeze({
  get unit() { return workspaceWording.text("vocabulary.agencyUnit"); },
  get units() { return workspaceWording.text("vocabulary.agencyUnits"); },
  get unitLower() { return workspaceWording.text("vocabulary.agencyUnitLower"); },
  get unitsLower() { return workspaceWording.text("vocabulary.agencyUnitsLower"); },
  get contact() { return workspaceWording.text("vocabulary.agencyContact"); },
  get contacts() { return workspaceWording.text("vocabulary.agencyContacts"); },
  get contactLower() { return workspaceWording.text("vocabulary.agencyContactLower"); },
  get contactsLower() { return workspaceWording.text("vocabulary.agencyContactsLower"); },
  get unitReportingLine() { return workspaceWording.text("vocabulary.agencyUnitReportingLine"); },
  get unitExplainer() { return workspaceWording.text("vocabulary.agencyUnitExplainer"); },
  get hiringCompanyPossessive() { return workspaceWording.text("vocabulary.agencyHiringCompanyPossessive"); },
  get sectorStarterTag() { return workspaceWording.text("vocabulary.agencySectorStarterTag"); },
  get hiringProfileHint() { return workspaceWording.text("vocabulary.agencyHiringProfileHint"); },
  get firmPersonaHint() { return workspaceWording.text("vocabulary.agencyFirmPersonaHint"); },
  positionSharer: null,
  get ownFirm() { return workspaceWording.text("vocabulary.agencyOwnFirm"); },
});

export function vocabularyFor(mode: WorkspaceMode): WorkspaceVocabulary {
  return mode === "AGENCY" ? AGENCY_VOCABULARY : COMPANY_VOCABULARY;
}

/** COMPANY when there is no workspace yet: every workspace was in-house before modes existed. */
export function useWorkspaceMode(): WorkspaceMode {
  return useAuth().user?.workspace?.mode ?? "COMPANY";
}

export function useWorkspaceVocabulary(): WorkspaceVocabulary {
  return vocabularyFor(useWorkspaceMode());
}

/** A workspace role's name as screens draw it. */
const ROLE_LABELS: Record<string, string> = {
  get ADMIN() { return workspaceWording.text("roles.admin"); },
  get MEMBER() { return workspaceWording.text("roles.member"); },
  get CLIENT() { return workspaceWording.text("roles.client"); },
};

export function workspaceRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}
