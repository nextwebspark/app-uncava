import { dayKeyOf, formatDate, formatWeekdayDate, shiftDay } from "../../../lib/datetime";
import type { PersonTimelineEntry, TimelineGroup } from "../api/types";
import { candidatesWording } from "../wording";

/** The timeline's filter chips, in the mockup's order; "Everything" asks for no group. */
export const TIMELINE_GROUPS: { value: TimelineGroup | ""; label: string }[] = [
  { value: "", get label() { return candidatesWording.text("timelineGroups.everything"); } },
  { value: "positions", get label() { return candidatesWording.text("timelineGroups.positionsStatus"); } },
  { value: "notes", get label() { return candidatesWording.text("timelineGroups.notes"); } },
  { value: "documents", get label() { return candidatesWording.text("timelineGroups.documents"); } },
  { value: "contacts", get label() { return candidatesWording.text("timelineGroups.contacts"); } },
  { value: "profile", get label() { return candidatesWording.text("timelineGroups.profileAi"); } },
  { value: "tags", get label() { return candidatesWording.text("timelineGroups.tagsOwner"); } },
];

/** "Today", "Yesterday", or "Mon 14 Sep" — with the year once it is not this one. */
function dayLabelOf(isoInstant: string, now: Date = new Date()): string {
  const at = new Date(isoInstant);
  if (Number.isNaN(at.getTime())) return "—";
  const day = dayKeyOf(at);
  const today = dayKeyOf(now);
  if (day === today) return candidatesWording.text("timelineGroups.today");
  if (day === shiftDay(today, -1)) return candidatesWording.text("timelineGroups.yesterday");
  return day.slice(0, 4) === today.slice(0, 4) ? (formatWeekdayDate(at) ?? "—") : formatDate(at);
}

/** Lines in the order given, gathered under their day's label. */
export function groupByDay(entries: readonly PersonTimelineEntry[]): [string, PersonTimelineEntry[]][] {
  const days = new Map<string, PersonTimelineEntry[]>();
  for (const entry of entries) {
    const day = dayLabelOf(entry.occurredAt);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days.entries()];
}
