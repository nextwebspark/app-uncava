import { ICONS } from "../../../components/layout/Icon";
import type { TriageCompanySource, TriageCompanyStatus } from "../api/types";
import { DECLINE_OFFERED, OFFERED_TRIAGE_STAGES } from "./triageStages";
import { companiesWording } from "../wording";

/**
 * How a company's provenance and its available moves read on screen, in one place — the grid draws
 * them in a row and the panel draws them in a header and a footer, and the two must not drift into
 * saying different things about the same company.
 */

/** "Plugin" rather than "Extension" — that is what people call it. */
export const SOURCE_STYLES: Record<TriageCompanySource, { label: string; className: string }> = {
  strategy: {
    get label() { return companiesWording.text("triageVocabulary.strategy"); },
    className: "text-u-accent bg-u-accent-tint",
  },
  manual: {
    get label() { return companiesWording.text("triageVocabulary.manual"); },
    className: "text-u-accent bg-u-accent-tint",
  },
  extension: {
    get label() { return companiesWording.text("triageVocabulary.plugin"); },
    className: "text-u-direct bg-u-direct-tint",
  },
  csv: {
    get label() { return companiesWording.text("triageVocabulary.import"); },
    className: "text-u-text2 bg-u-border",
  },
  assistant: {
    get label() { return companiesWording.text("triageVocabulary.assistant"); },
    className: "text-u-inferred bg-u-inferred-tint",
  },
  people_search: {
    get label() { return companiesWording.text("triageVocabulary.peopleSearch"); },
    className: "text-u-text2 bg-u-border",
  },
};

export interface TriageMove {
  status: TriageCompanyStatus;
  label: string;
  icon: string;
  /** Read on hover. Only Decline carries one — it is the move easy to mistake for the trash bin. */
  tooltip?: string;
}

/**
 * The moves a stage offers, keyed by where the company currently is. A company is never offered the
 * stage it is already in, so every button on a row and in the panel's footer does something.
 */
export const MOVES: Record<TriageCompanyStatus, TriageMove[]> = {
  inUniverse: [
    {
      status: "shortlisted",
      get label() { return companiesWording.text("triageVocabulary.shortlist"); },
      icon: ICONS.star,
    },
    {
      status: "declined",
      get label() { return companiesWording.text("triageVocabulary.decline"); },
      icon: ICONS.close,
      get tooltip() { return companiesWording.text("triageVocabulary.declineTooltip"); },
    },
  ],
  shortlisted: [
    {
      status: "inUniverse",
      get label() { return companiesWording.text("common.backToUniverse"); },
      icon: ICONS.globe,
    },
    {
      status: "declined",
      get label() { return companiesWording.text("triageVocabulary.decline"); },
      icon: ICONS.close,
      get tooltip() { return companiesWording.text("triageVocabulary.declineTooltip"); },
    },
  ],
  declined: [
    {
      status: "inUniverse",
      get label() { return companiesWording.text("common.backToUniverse"); },
      icon: ICONS.globe,
    },
    {
      status: "shortlisted",
      get label() { return companiesWording.text("triageVocabulary.shortlist"); },
      icon: ICONS.star,
    },
  ],
};

/** Whether a screen may name a stage; one switched off is only ever "in this mandate". */
export function isStageOffered(status: TriageCompanyStatus): boolean {
  return OFFERED_TRIAGE_STAGES.some((stage) => stage.status === status);
}

/** {@link MOVES} narrowed to the stages the screens offer — the company drawer's footer. */
export function offeredMoves(status: TriageCompanyStatus): TriageMove[] {
  return MOVES[status].filter((move) => isStageOffered(move.status));
}

/**
 * The moves a grid line offers: never Decline, which is the company drawer's alone because it takes everyone mapped
 * at the company with it and asks first.
 */
export function lineMoves(status: TriageCompanyStatus): TriageMove[] {
  return offeredMoves(status).filter((move) => move.status !== "declined");
}

/**
 * What the trash bin means, for the grid's row action and the drawer's footer button alike — read on
 * hover beside {@link MOVES}' own Decline tooltip, so the two explain the difference between them
 * rather than each explaining only itself.
 */
export function removeTooltip(name: string): string {
  return DECLINE_OFFERED
    ? companiesWording.text("triageVocabulary.removeFromThisMandateNot", { name })
    : companiesWording.text("triageVocabulary.removeFromThisMandate", { name });
}

export function executivesOf(count: number): string {
  return companiesWording.text("triageVocabulary.count", { count });
}
