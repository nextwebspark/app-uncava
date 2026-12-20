import { formatDate } from "../../../lib/format";
import type { PrivacyRequest, RequestedRight } from "../api/privacyRequestsApi";
import { settingsWording } from "../wording";

/** How the Data & retention requests drawer words a request (`SettingsDataRetention.dc.html`, `dataDrawer=requests`). */

export const RIGHT_LABEL: Record<RequestedRight, string> = {
  get copy() { return settingsWording.text("privacyRequests.aCopyOfTheirData"); },
  get deletion() { return settingsWording.text("privacyRequests.deleteTheirData"); },
  get correction() { return settingsWording.text("privacyRequests.correctTheirDetails"); },
  get other() { return settingsWording.text("privacyRequests.somethingElse"); },
};

/** Amber from a week out, when the admins are reminded, through the day it is due; red once it has passed. */
export type DueTone = "overdue" | "soon" | "later";

const DAY_MS = 86_400_000;

export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  return Math.round((Date.parse(`${toIsoDate}T00:00:00Z`) - Date.parse(`${fromIsoDate}T00:00:00Z`)) / DAY_MS);
}

function daysPhrase(days: number): string {
  return settingsWording.text("common.days", { days });
}

export function dueOf(request: Pick<PrivacyRequest, "dueOn">, today: string): { label: string; tone: DueTone } {
  const left = daysBetween(today, request.dueOn);
  if (left < 0) return { label: settingsWording.text("privacyRequests.overdueByDaysPhrase", { daysPhrase: daysPhrase(-left) }), tone: "overdue" };
  if (left === 0) return { label: settingsWording.text("privacyRequests.dueToday"), tone: "soon" };
  if (left <= 7) return { label: settingsWording.text("privacyRequests.dueInDaysPhrase", { daysPhrase: daysPhrase(left) }), tone: "soon" };
  return { label: settingsWording.text("privacyRequests.dueDate", { date: formatDate(request.dueOn) }), tone: "later" };
}

export function howLine(request: PrivacyRequest): string {
  const how =
    request.source === "privacy_page" ? settingsWording.text("privacyRequests.fromTheirPrivacyPage") : settingsWording.text("privacyRequests.loggedByLoggedByName", {
      loggedByName: request.loggedByName ?? settingsWording.text("privacyRequests.anAdmin"),
    });
  return [how, `received ${formatDate(request.receivedOn)}`, request.reference].filter(Boolean).join(" · ");
}

export function openSummary(requests: readonly PrivacyRequest[]): string {
  if (requests.length === 0) return settingsWording.text("privacyRequests.noOpenRequests");
  const dueOn = formatDate(requests[0].dueOn);
  return requests.length === 1
    ? settingsWording.text("privacyRequests.oneOpenTheNextIsDue", { dueOn })
    : settingsWording.text("privacyRequests.openTheNextIsDue", { openCount: requests.length, dueOn });
}

/** The card's flag: overdue ones first, else those due this week; none when nothing is pressing. */
export function pressingFlag(
  requests: readonly PrivacyRequest[],
  today: string,
): { label: string; tone: "overdue" | "soon" } | null {
  const tones = requests.map((request) => dueOf(request, today).tone);
  const overdue = tones.filter((tone) => tone === "overdue").length;
  if (overdue > 0) return { label: settingsWording.text("privacyRequests.overdueOverdue", { overdue }), tone: "overdue" };
  const soon = tones.filter((tone) => tone === "soon").length;
  return soon > 0 ? { label: settingsWording.text("privacyRequests.soonDueThisWeek", { soon }), tone: "soon" } : null;
}
