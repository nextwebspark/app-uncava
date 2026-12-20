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

/** One place after the point, always: "1.5", "2.0". */
export const ONE_DECIMAL: NumberShape = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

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

function relativeFormatOf(style: "long" | "short", numeric: "always" | "auto"): Intl.RelativeTimeFormat {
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

/**
 * A figure typed in the reader's own marks, as the plain digits and point `Number` reads: "420,000" and, in German,
 * "420.000" → "420000"; German "1,5" → "1.5". Every field that shows a {@link formatNumber} figure reads it back here.
 */
export function plainFigure(typed: string): string {
  const { group, decimal } = numberMarksOf(localeOf());
  const text = typed.replace(/\s/g, "");
  // A decimal keypad gives a point whatever the language: one point with one or two digits after it is a decimal, as
  // a group mark is always followed by three.
  if (group === "." && /^\d*\.\d{1,2}$/.test(text)) return text;
  const digits = text.split(group).join("");
  return decimal === "." ? digits : digits.split(decimal).join(".");
}

function numberMarksOf(locale: string): { group: string; decimal: string } {
  return cached(`marks|${locale}`, () => {
    const parts = numberFormatOf(locale, {}).formatToParts(1234567.5);
    return {
      group: parts.find((part) => part.type === "group")?.value ?? ",",
      decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    };
  });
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
  return compactCurrency(amount, "USD", "symbol", 1_000_000);
}

/** A report's figure in its currency: "USD 1.1M", "USD 320K", "USD 950"; "1,1 Mio. USD" in German. */
export function formatCompactAmount(currency: string, amount: number): string {
  if (formatsInEnglish()) {
    if (amount >= 1_000_000) return `${currency} ${trimAmount(amount / 1_000_000)}M`;
    if (amount >= 1_000) return `${currency} ${Math.round(amount / 1_000)}K`;
    return `${currency} ${formatNumber(amount)}`;
  }
  // Intl refuses a code that is not three letters; a stored one that is not still reads.
  if (!/^[A-Z]{3}$/.test(currency)) return `${currency} ${formatCompactNumber(amount)}`;
  return compactCurrency(amount, currency, "code", 1_000);
}

function trimAmount(value: number): string {
  return value >= 10 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "");
}

/** Compact from `compactFrom` up, whole units below it; one place after the point only under ten of a unit. */
function compactCurrency(amount: number, currency: string, display: "symbol" | "code", compactFrom: number): string {
  const whole = { minimumFractionDigits: 0, maximumFractionDigits: 0 };
  return numberFormatOf(localeOf(), {
    style: "currency",
    currency,
    currencyDisplay: display,
    ...whole,
    ...(amount >= compactFrom
      ? { notation: "compact", maximumSignificantDigits: 2, roundingPriority: "morePrecision" }
      : {}),
  }).format(amount);
}

/** "one", "two", "few" or "other": which ordinal ending a number takes in a language (1st, 2nd, 3rd, 4th). */
export function ordinalCategory(n: number, formatLocale: string): Intl.LDMLPluralRule {
  return cached(`ordinal|${formatLocale}`, () => new Intl.PluralRules(formatLocale, { type: "ordinal" })).select(n);
}

/** "AED 499" in English, as Uncava has always written it; other languages put the code where their locale does ("499 AED"). */
export function formatCurrencyAmount(currency: string, amount: number, shape: NumberShape = {}): string {
  if (formatsInEnglish()) return `${currency} ${formatNumber(amount, shape)}`;
  const locale = localeOf();
  return cached(`currency|${locale}|${currency}|${shape.minimumFractionDigits ?? ""}|${shape.maximumFractionDigits ?? ""}`, () =>
    new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code", ...shape }),
  ).format(amount);
}

/** A currency's name in the reader's language — English keeps the name it is given ("UAE Dirham"); null where none is known. */
export function currencyName(code: string, english: string | null | undefined): string | null {
  if (formatsInEnglish() || !/^[A-Za-z]{3}$/.test(code)) return english ?? null;
  const locale = localeOf();
  const names = cached(`currencyNames|${locale}`, () => new Intl.DisplayNames(locale, { type: "currency", fallback: "none" }));
  return names.of(code) ?? english ?? null;
}

/** Names side by side, not a sentence: "Admin, Member" in English, each language's own short list elsewhere. */
export function formatNameList(items: readonly string[]): string {
  if (formatsInEnglish()) return items.join(", ");
  const locale = localeOf();
  return cached(`nameList|${locale}`, () => new Intl.ListFormat(locale, { type: "unit", style: "short" })).format(items);
}

/** "a", "a and b", "a, b and c"; "a, b und c"; "a, b et c". */
export function formatList(items: readonly string[]): string {
  const locale = localeOf();
  return cached(`list|${locale}`, () => new Intl.ListFormat(locale, { style: "long", type: "conjunction" })).format(
    items,
  );
}

/**
 * "5 minutes ago", `short` "5 min ago", `narrow` "5m ago"; "vor 5 Minuten", "vor 5 Min.". CLDR's narrow forms
 * ("-5 min") read badly outside English, so another language's narrow is its short.
 */
export function formatAgo(
  amount: number,
  unit: "minute" | "hour" | "day",
  style: "long" | "short" | "narrow" = "long",
): string {
  if (formatsInEnglish() && style === "narrow") return `${amount}${unit[0]} ago`;
  if (formatsInEnglish() && style === "long") return `${amount} ${unit}${amount === 1 ? "" : "s"} ago`;
  return relativeFormatOf(style === "long" ? "long" : "short", "always").format(-amount, unit);
}

/** 0 → "today", 1 → "yesterday", 3 → "3 days ago"; "heute", "gestern", "vorgestern". */
export function formatDaysAgo(days: number): string {
  return relativeFormatOf("long", "auto").format(-days, "day");
}

/** "yesterday" → "Yesterday", "gestern" → "Gestern": a phrase standing at the start of a line. */
export function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A moment too recent to count: English says it its own way in each place, another language says "now". */
/** A phrase opening a sentence: its first letter as the language capitalises it ("added them" → "Added them"). */
export function sentenceStart(phrase: string): string {
  const [first = "", ...rest] = Array.from(phrase);
  return first.toLocaleUpperCase(localeOf()) + rest.join("");
}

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
 * A date with its month named. Day first, English reads "04 Dec 2026" and another language its own shape: "04. Dez.
 * 2026", "04 déc. 2026". Month first is the person's own choice, so it keeps that order in any language: "Dec 4, 2026",
 * "Dez 4, 2026".
 */
export function namedDate(day: CalendarDay, shape: NamedDateShape, monthFirst: boolean): string {
  if (formatsInEnglish() || (monthFirst && MONTH_FIRST_SHAPES.has(shape))) return templatedDate(day, shape, monthFirst);
  const options = NAMED_DATE_OPTIONS[shape];
  const parts = dateFormatOf(options).formatToParts(Date.UTC(day.year, day.month - 1, day.day));
  // Some languages write a short month as digits beside a day (Portuguese "04/12/2026"); a named date names it.
  if (!/^\d/.test(parts.find((part) => part.type === "month")?.value ?? "")) {
    return parts.map((part) => part.value).join("");
  }
  return parts
    .filter((part) => part.type !== "literal")
    .map((part) => (part.type === "month" ? monthName(day.month, options.month === "long" ? "long" : "short") : part.value))
    .join(" ");
}

const MONTH_FIRST_SHAPES: ReadonlySet<NamedDateShape> = new Set(["date", "dayMonth", "weekdayDayMonth"]);

const NAMED_DATE_OPTIONS: Record<NamedDateShape, Intl.DateTimeFormatOptions> = {
  date: { day: "2-digit", month: "short", year: "numeric" },
  dayMonth: { day: "numeric", month: "short" },
  weekdayDayMonth: { weekday: "short", day: "numeric", month: "short" },
  monthYear: { month: "short", year: "numeric" },
  longMonthYear: { month: "long", year: "numeric" },
};

function templatedDate(day: CalendarDay, shape: NamedDateShape, monthFirst: boolean): string {
  const month = monthName(day.month);
  switch (shape) {
    case "date":
      return monthFirst
        ? `${month} ${day.day}, ${day.year}`
        : `${String(day.day).padStart(2, "0")} ${month} ${day.year}`;
    case "dayMonth":
      return monthFirst ? `${month} ${day.day}` : `${day.day} ${month}`;
    case "weekdayDayMonth": {
      const weekday = weekdayName(weekdayOf(day));
      // An abbreviation's own full stop and the comma after it would read "ven., déc. 4".
      return monthFirst ? `${weekday.replace(/\.$/, "")}, ${month} ${day.day}` : `${weekday} ${day.day} ${month}`;
    }
    case "monthYear":
      return `${month} ${day.year}`;
    case "longMonthYear":
      return `${monthName(day.month, "long")} ${day.year}`;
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
