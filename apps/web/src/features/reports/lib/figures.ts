import { textInLanguage } from "../../../lib/wording/wording";
import { formatShortDate as formatShortDateOf } from "../../../lib/datetime";
import { formatCompactAmount, ordinalCategory } from "../../../lib/language/format";
import { reportsWording } from "../wording";

/** The report's small formatting vocabulary — shared so every chapter states a figure the same way. */

/** 1,100,000 in USD → "USD 1.1M"; 320,000 → "USD 320K". Whole units in; the compact figure a finding reads. */
export function formatCompactMoney(currency: string, amount: number): string {
  return formatCompactAmount(currency, amount);
}

/** "2026-07-21" → "21 Jul" (or "Jul 21"). Chart labels and findings, where the year is the mandate's own. */
export function formatShortDate(isoDate: string): string {
  return formatShortDateOf(isoDate) ?? "—";
}

/** 38 → "38th", 1 → "1st", 12 → "12th". */
export function ordinal(n: number): string {
  const served = textInLanguage("reports.figures.ordinal").language;
  return reportsWording.text("figures.ordinal", { category: ordinalCategory(n, served.formatLocale), n });
}

export function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

/** Days between two ISO dates, signed. */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00`).getTime();
  const to = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 1 → "1 country", 3 → "3 countries". */
export function countriesOf(count: number): string {
  return reportsWording.text("figures.countries", { count });
}
