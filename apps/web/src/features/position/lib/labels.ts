import type {
  BaseSalaryMode,
  BenefitFrequency,
  BonusBasis,
  EmploymentType,
  IncentiveType,
  MandateReason,
} from "../api/types";
import { briefWording } from "../wording";

/**
 * Every enum the Position screen renders, spelled the way the brief's mockups spell it. One place, so
 * a step's chips, the rail and the review cards can never disagree about a value's name.
 */

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  get FULL_TIME_PERMANENT() { return briefWording.text("labels.fullTime"); },
  get PART_TIME() { return briefWording.text("labels.partTime"); },
  get FIXED_TERM_CONTRACT() { return briefWording.text("labels.contract"); },
  get TEMPORARY() { return briefWording.text("labels.temporary"); },
  get INTERIM() { return briefWording.text("labels.interim"); },
  get RETAINED_ADVISORY() { return briefWording.text("labels.advisory"); },
};

/** The five the Role Brief offers, in its order; a stored `RETAINED_ADVISORY` is shown as recorded. */
export const OFFERED_EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  "FULL_TIME_PERMANENT",
  "PART_TIME",
  "FIXED_TERM_CONTRACT",
  "TEMPORARY",
  "INTERIM",
];

// Seniority is not this screen's to define: a brief and a candidate are written in one ladder.
export { SENIORITY_LABELS } from "../../../lib/seniority";

export const MANDATE_REASON_LABELS: Record<MandateReason, string> = {
  get SUCCESSION() { return briefWording.text("labels.successionPlan"); },
  get NEW_ROLE() { return briefWording.text("labels.newPosition"); },
  get BACKFILL() { return briefWording.text("labels.replacement"); },
  get GROWTH_EXPANSION() { return briefWording.text("labels.growth"); },
  get RESTRUCTURING() { return briefWording.text("labels.restructure"); },
};

export const BASE_SALARY_MODE_LABELS: Record<BaseSalaryMode, string> = {
  get ANNUAL() { return briefWording.text("labels.annual"); },
  get MONTHLY() { return briefWording.text("labels.monthly"); },
};

export const BONUS_BASIS_LABELS: Record<BonusBasis, string> = {
  get PERCENT_OF_BASE() { return briefWording.text("labels.percentOfBase"); },
  get FIXED_AMOUNT() { return briefWording.text("labels.fixedAmount"); },
  get PERCENT_OF_TOTAL_FIXED() { return briefWording.text("labels.percentOfTotalFixed"); },
  get MONTHS_OF_BASE() { return briefWording.text("labels.monthsOfBase"); },
};

/** The two the Compensation step offers; the other two bases are shown only where already stored. */
export const OFFERED_BONUS_BASES: readonly BonusBasis[] = ["PERCENT_OF_BASE", "FIXED_AMOUNT"];

export const INCENTIVE_TYPE_LABELS: Record<IncentiveType, string> = {
  get OPTIONS() { return briefWording.text("labels.stockOptions"); },
  get RSU() { return briefWording.text("labels.rSUs"); },
  get LTIP_CASH() { return briefWording.text("labels.cash"); },
  get PHANTOM_EQUITY() { return briefWording.text("labels.phantomEquity"); },
};

/** The three the Compensation step offers beside None; phantom equity is shown only where stored. */
export const OFFERED_INCENTIVE_TYPES: readonly IncentiveType[] = ["OPTIONS", "RSU", "LTIP_CASH"];

export const BENEFIT_FREQUENCY_LABELS: Record<BenefitFrequency, string> = {
  get MONTHLY() { return briefWording.text("labels.monthly"); },
  get YEARLY() { return briefWording.text("labels.yearly"); },
};

export function labelOf<T extends string>(
  labels: Record<T, string>,
  value: T | null | undefined,
): string | null {
  return value ? labels[value] : null;
}
