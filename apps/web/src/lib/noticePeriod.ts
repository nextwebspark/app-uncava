import { sharedWording } from "./shared/wording";

/**
 * The five notice periods, one vocabulary for the brief (`noticeValue` + `noticeUnit`) and a candidate (the label).
 * Neither column is narrowed to them: a value outside stays offered as recorded. `None` is a claim (starts now), not
 * a blank, so every picker keeps a blank above the five. Deliberate deviation from the mockups' free number/unit.
 */

export type NoticeUnit = "DAYS" | "WEEKS" | "MONTHS";

export const NOTICE_UNIT_LABELS: Record<NoticeUnit, string> = {
  get MONTHS() { return sharedWording.text("noticePeriod.months"); },
  get WEEKS() { return sharedWording.text("noticePeriod.weeks"); },
  get DAYS() { return sharedWording.text("noticePeriod.days"); },
};

/** @untranslated The candidate contract's stored value, with the brief's own count of months. */
export const NOTICE_PERIODS: { value: string; months: number }[] = [
  { value: "None", months: 0 },
  { value: "1 month", months: 1 },
  { value: "2 months", months: 2 },
  { value: "3 months", months: 3 },
  { value: "6 months", months: 6 },
];

export const NOTICE_PERIOD_VALUES = NOTICE_PERIODS.map((period) => period.value);

/** A stored notice period as a reader reads it; one outside the five reads as it was stored. */
export function noticePeriodText(value: string): string {
  const period = NOTICE_PERIODS.find((option) => option.value === value);
  if (!period) return value;
  return period.months === 0
    ? sharedWording.text("noticePeriod.none")
    : sharedWording.text("noticePeriod.monthCount", { count: period.months });
}

/** Exact equivalents only — ninety days is three months, six weeks is nothing on offer. */
const MONTHS_BY_UNIT: Record<NoticeUnit, Record<number, number>> = {
  MONTHS: { 0: 0, 1: 1, 2: 2, 3: 3, 6: 6 },
  WEEKS: { 0: 0, 4: 1, 8: 2, 12: 3, 26: 6 },
  DAYS: { 0: 0, 30: 1, 60: 2, 90: 3, 180: 6 },
};

/** The option a stored pair names, or null when it names none — which is what the escape hatch renders. */
export function noticePeriodOfPair(
  value: number | null | undefined,
  unit: NoticeUnit | null | undefined,
): string | null {
  if (value == null || unit == null) return null;
  const months = MONTHS_BY_UNIT[unit][value];
  if (months == null) return null;
  return NOTICE_PERIODS.find((period) => period.months === months)?.value ?? null;
}

export function pairOfNoticePeriod(value: string): { noticeValue: number; noticeUnit: NoticeUnit } | null {
  const period = NOTICE_PERIODS.find((option) => option.value === value);
  return period ? { noticeValue: period.months, noticeUnit: "MONTHS" } : null;
}

/** What a pair outside the vocabulary reads as — "6 weeks", "90 days" — so it can stay on offer. */
export function noticePairLabel(value: number, unit: NoticeUnit): string {
  if (unit === "MONTHS") return sharedWording.text("noticePeriod.monthCount", { count: value });
  if (unit === "WEEKS") return sharedWording.text("noticePeriod.weekCount", { count: value });
  return sharedWording.text("noticePeriod.dayCount", { count: value });
}

/** The compensation section's one-line summary. "None notice" is not a sentence. */
export function noticeSummaryOf(value: string | null): string | null {
  if (!value) return null;
  return value === "None"
    ? sharedWording.text("noticePeriod.noNoticePeriod")
    : sharedWording.text("noticePeriod.periodNotice", { period: noticePeriodText(value) });
}
