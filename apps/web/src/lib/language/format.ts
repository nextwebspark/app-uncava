import type { Weekday } from "../datetime/zone";
import { currentLanguage } from "./languageStore";

/**
 * Numbers, lists, month and weekday names and alphabetical order in the reader's language: the one file that names a
 * locale (`hardCodedLocale.test.ts`). English keeps its own long-standing shapes; every other language takes CLDR's.
 */

export interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

/** A date with its month named: the whole date, day and month, the same with its weekday, month and year. */
export type NamedDateShape = "date" | "dayMonth" | "weekdayDayMonth" | "monthYear" | "longMonthYear";

export type NumberShape = Pick<Intl.NumberFormatOptions, "minimumFractionDigits" | "maximumFractionDigits">;

export type CollationShape = Pick<Intl.CollatorOptions, "numeric" | "sensitivity">;

const ENGLISH_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ENGLISH_LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const ENGLISH_WEEKDAYS: Record<Weekday, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};
const WEEKDAY_ORDER: readonly Weekday[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];
// Compact figures read "1.2K", "1.2M", "1.2B" in English, as money already does, where en-GB would say "1.2k", "1.2m".
const ENGLISH_COMPACT_LOCALE = "en-US";
// Keys and dates a recorded file or a fixed order sorts by come out the same whatever the reader's language.
const CODE_LOCALE = "en";

// Building an Intl formatter costs far more than using one, and a grid formats hundreds of cells.
const formatters = new Map<string, unknown>();

function cached<T>(key: string, build: () => T): T {
  let formatter = formatters.get(key) as T | undefined;
  if (formatter === undefined) {
    formatter = build();
    formatters.set(key, formatter);
  }
  return formatter;
}

function localeOf(): string {
  return currentLanguage().formatLocale;
}

function formatsInEnglish(): boolean {
  return localeOf().startsWith("en");
}

function numberFormatOf(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  return cached(`number|${locale}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(locale, options));
}

function dateFormatOf(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const locale = localeOf();
  return cached(
    `date|${locale}|${JSON.stringify(options)}`,
    () => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }),
  );
}

function relativeFormatOf(style: "long" | "narrow", numeric: "always" | "auto"): Intl.RelativeTimeFormat {
  const locale = localeOf();
  return cached(`relative|${locale}|${style}|${numeric}`, () => new Intl.RelativeTimeFormat(locale, { style, numeric }));
}

function collatorOf(locale: string, options: CollationShape): Intl.Collator {
  return cached(`collator|${locale}|${JSON.stringify(options)}`, () => new Intl.Collator(locale, options));
}

/** 450000 → "450,000", "450.000", "450 000". */
export function formatNumber(value: number, shape: NumberShape = {}): string {
  return numberFormatOf(localeOf(), shape).format(value);
}

/** 1234567 → "1.2M", "1,2 Mio.", "1,2 M". */
export function formatCompactNumber(value: number): string {
  const locale = formatsInEnglish() ? ENGLISH_COMPACT_LOCALE : localeOf();
  return numberFormatOf(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** A dollar figure as a company's revenue reads: "$1.2B", "$450M", "$12,345"; "1,2 Mrd. $" in German. */
export function formatDollars(amount: number): string {
  if (formatsInEnglish()) {
    if (amount >= 1_000_000_000) return `$${trimAmount(amount / 1_000_000_000)}B`;
    if (amount >= 1_000_000) return `$${trimAmount(amount / 1_000_000)}M`;
    return `$${formatNumber(amount)}`;
  }
  const scaled = amount >= 1_000_000_000 ? amount / 1_000_000_000 : amount / 1_000_000;
  return numberFormatOf(localeOf(), {
    style: "currency",
    currency: "USD",
    ...(amount >= 1_000_000 ? { notation: "compact", maximumFractionDigits: scaled >= 10 ? 0 : 1 } : {}),
    ...(amount < 1_000_000 ? { maximumFractionDigits: 0 } : {}),
  }).format(amount);
}

function trimAmount(value: number): string {
  return value >= 10 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "");
}

/** "a", "a and b", "a, b and c"; "a, b und c"; "a, b et c". */
export function formatList(items: readonly string[]): string {
  const locale = localeOf();
  return cached(`list|${locale}`, () => new Intl.ListFormat(locale, { style: "long", type: "conjunction" })).format(
    items,
  );
}

/** "5 minutes ago" or, `narrow`, "5m ago"; "vor 5 Minuten", "il y a 5 minutes". */
export function formatAgo(amount: number, unit: "minute" | "hour" | "day", style: "long" | "narrow" = "long"): string {
  if (formatsInEnglish()) {
    return style === "narrow" ? `${amount}${unit[0]} ago` : `${amount} ${unit}${amount === 1 ? "" : "s"} ago`;
  }
  return relativeFormatOf(style, "always").format(-amount, unit);
}

/** "yesterday", "gestern", "hier". */
export function formatYesterday(): string {
  return formatsInEnglish() ? "yesterday" : relativeFormatOf("long", "auto").format(-1, "day");
}

/** A moment too recent to count: English says it its own way in each place, another language says "now". */
export function formatJustNow(english: string): string {
  return formatsInEnglish() ? english : relativeFormatOf("long", "auto").format(0, "second");
}

/** 12 → "Dec", "Dez", "déc."; `long`: "December", "Dezember", "décembre". */
export function monthName(month: number, width: "short" | "long" = "short"): string {
  if (formatsInEnglish()) return (width === "long" ? ENGLISH_LONG_MONTHS : ENGLISH_MONTHS)[month - 1];
  return dateFormatOf({ month: width }).format(Date.UTC(2024, month - 1, 1));
}

/** "Tue", "Di", "mar.": the name standing alone, as a date tile draws it. */
export function weekdayName(weekday: Weekday): string {
  if (formatsInEnglish()) return ENGLISH_WEEKDAYS[weekday];
  // 1 January 2024 was a Monday.
  return dateFormatOf({ weekday: "short" }).format(Date.UTC(2024, 0, 1 + WEEKDAY_ORDER.indexOf(weekday)));
}

/**
 * A date with its month named. English follows the person's date format: "04 Dec 2026" or, month first,
 * "Dec 4, 2026". Another language puts the parts in its own order: "04. Dez. 2026", "04 déc. 2026".
 */
export function namedDate(day: CalendarDay, shape: NamedDateShape, monthFirst: boolean): string {
  if (formatsInEnglish()) return englishNamedDate(day, shape, monthFirst);
  const moment = Date.UTC(day.year, day.month - 1, day.day);
  switch (shape) {
    case "date":
      return dateFormatOf({ day: monthFirst ? "numeric" : "2-digit", month: "short", year: "numeric" }).format(moment);
    case "dayMonth":
      return dateFormatOf({ day: "numeric", month: "short" }).format(moment);
    case "weekdayDayMonth":
      return dateFormatOf({ weekday: "short", day: "numeric", month: "short" }).format(moment);
    case "monthYear":
      return dateFormatOf({ month: "short", year: "numeric" }).format(moment);
    case "longMonthYear":
      return dateFormatOf({ month: "long", year: "numeric" }).format(moment);
  }
}

function englishNamedDate(day: CalendarDay, shape: NamedDateShape, monthFirst: boolean): string {
  const month = ENGLISH_MONTHS[day.month - 1];
  switch (shape) {
    case "date":
      return monthFirst
        ? `${month} ${day.day}, ${day.year}`
        : `${String(day.day).padStart(2, "0")} ${month} ${day.year}`;
    case "dayMonth":
      return monthFirst ? `${month} ${day.day}` : `${day.day} ${month}`;
    case "weekdayDayMonth": {
      const weekday = ENGLISH_WEEKDAYS[weekdayOf(day)];
      return monthFirst ? `${weekday}, ${month} ${day.day}` : `${weekday} ${day.day} ${month}`;
    }
    case "monthYear":
      return `${month} ${day.year}`;
    case "longMonthYear":
      return `${ENGLISH_LONG_MONTHS[day.month - 1]} ${day.year}`;
  }
}

function weekdayOf(day: CalendarDay): Weekday {
  return WEEKDAY_ORDER[(new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay() + 6) % 7];
}

/** Names and labels in the reader's alphabetical order: Ä beside A in German, É beside E in French. */
export function compareWords(left: string, right: string, shape: CollationShape = {}): number {
  return collatorOf(localeOf(), shape).compare(left, right);
}

/** Keys, ids and ISO dates, in one fixed order whatever the reader's language. */
export function compareCodes(left: string, right: string): number {
  return collatorOf(CODE_LOCALE, {}).compare(left, right);
}
