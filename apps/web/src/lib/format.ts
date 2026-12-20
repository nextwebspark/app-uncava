import {
  dayKeyOf,
  daysBetween,
  formatInstantDate,
  formatInstantDateTime,
  formatInstantTime,
} from "./datetime";
import {
  formatAgo,
  formatDaysAgo,
  formatDollars,
  formatJustNow,
  formatList,
  formatNumber,
} from "./language/format";
import { sharedWording } from "./shared/wording";

/** Tiny display helpers shared across features — the roster, drawers and tables all speak these. */

/** "ADMIN" → "Admin". */
export function titleCase(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

const LOWER_CASE_WORDS = new Set(["&", "and", "of", "the", "for", "in"]);

/** "oil & energy" → "Oil & Energy" — the server's `Industries.displayNameOf`, for the universe's lower-case labels. */
export function industryDisplayName(label: string): string {
  if (label !== label.toLowerCase()) return label;
  return label
    .split(" ")
    .map((word, index) =>
      word === "" || (index > 0 && LOWER_CASE_WORDS.has(word)) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export {
  formatDate,
  formatInstantDate,
  formatInstantDateTime,
  formatInstantTime,
  formatMonthYear,
} from "./datetime";

/**
 * Whole days from today to an ISO date, both read in the signed-in person's zone: negative once it has passed. The
 * server counts in UTC, so near midnight the two can disagree by a day.
 */
export function daysUntil(isoDate: string, now: Date = new Date()): number {
  return daysBetween(dayKeyOf(now), isoDate);
}

/** How near a due moment is: overdue reads red, today amber, anything later plain. */
export type DueTone = "overdue" | "today" | "plain";

/**
 * A due moment as a chip says it — "Today · 16:00", "Tomorrow · 09:00", "Overdue · 03 Oct 2026", or else
 * "08 Oct 2026, 09:00" — and its tone. Days are the person's own.
 */
export function describeDue(
  isoInstant: string | null | undefined,
  now: Date = new Date(),
): { label: string; tone: DueTone } | null {
  if (!isoInstant) return null;
  const due = new Date(isoInstant);
  if (Number.isNaN(due.getTime())) return null;
  const days = daysBetween(dayKeyOf(now), dayKeyOf(due));
  const clock = formatInstantTime(due) ?? "";
  if (due.getTime() < now.getTime()) {
    return { label: days === 0 ? sharedWording.text("format.overdueClock", { clock }) : sharedWording.text("format.overdueInstantDate", { instantDate: formatInstantDate(due) }), tone: "overdue" };
  }
  if (days === 0) return { label: sharedWording.text("format.todayClock", { clock }), tone: "today" };
  if (days === 1) return { label: sharedWording.text("format.tomorrowClock", { clock }), tone: "plain" };
  return { label: formatInstantDateTime(due) ?? "", tone: "plain" };
}

export { formatCompactNumber, formatNumber } from "./language/format";

/** A figure that may be unknown: null stays null, so a cell shows its own blank. */
export function formatOptionalNumber(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : formatNumber(value);
}

/** "Sara Al-Mansour" → "SA". */
export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

const ACTIVE_NOW_MINUTES = 5;

/** Whether {@link formatRelativeTime} calls this instant "active now", so a caller can phrase that moment itself. */
export function isActiveNow(isoInstant: string, now: number = Date.now()): boolean {
  const elapsedMs = now - new Date(isoInstant).getTime();
  return !Number.isNaN(elapsedMs) && elapsedMs < ACTIVE_NOW_MINUTES * 60_000;
}

/**
 * An instant → "active now" / "2 hours ago" / "3 days ago", the mockup's session-row wording.
 *
 * Coarse on purpose: this labels a refresh, which trails real activity by up to one access-token
 * lifetime, so minute-level precision would be a number we cannot honestly claim.
 */
export function formatRelativeTime(isoInstant: string): string {
  const elapsedMs = Date.now() - new Date(isoInstant).getTime();
  if (Number.isNaN(elapsedMs)) return "—";

  const minutes = Math.floor(elapsedMs / 60_000);
  if (minutes < ACTIVE_NOW_MINUTES) return formatJustNow("active now");
  if (minutes < 60) return formatAgo(minutes, "minute");

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatAgo(hours, "hour");

  return formatAgo(Math.floor(hours / 24), "day");
}

/** An instant → "just now" / "5 minutes ago" / "yesterday", for a key's or an AI app's last use. */
export function formatTimeAgo(isoInstant: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(isoInstant).getTime()) / 60_000);
  if (minutes < 1) return formatJustNow("just now");
  if (minutes < 60) return formatAgo(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatAgo(hours, "hour");
  const days = Math.floor(hours / 24);
  return days === 1 ? formatDaysAgo(1) : formatAgo(days, "day");
}

/** {@link formatTimeAgo} for a chip: "24m ago", "3h ago", "2d ago". */
export function formatTimeAgoShort(isoInstant: string, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.floor((now.getTime() - new Date(isoInstant).getTime()) / 60_000));
  if (minutes < 60) return formatAgo(minutes, "minute", "narrow");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatAgo(hours, "hour", "narrow");
  return formatAgo(Math.floor(hours / 24), "day", "narrow");
}

/**
 * Null is the common case — Apollo publishes a revenue figure on roughly one row in ten — and reads
 * as unknown, not zero. Shared by both company grids: a revenue that says "$1.2B" on Strategy and
 * "1200000000" under Companies is the same fact told twice.
 */
export function formatMoney(amount: number | null): string {
  return amount === null ? "—" : formatDollars(amount);
}

/** An empty list is nothing to show, not an empty string in a cell that looks like a blank value. */
export function joined(values: string[]): string | null {
  return values.length > 0 ? values.join(", ") : null;
}

/** "1 change", "3 changes": a count with its noun, the plural an `s`. */
export function countOf(count: number, noun: string): string {
  return `${formatNumber(count)} ${noun}${count === 1 ? "" : "s"}`;
}

/** "a", "a and b", "a, b and c". */
export function joinNames(names: readonly string[]): string {
  return formatList(names);
}
