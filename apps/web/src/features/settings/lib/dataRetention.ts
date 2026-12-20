import { isLinkedInProfileUrl } from "../../../lib/linkedinUrls";
import { formatInstantDate, formatInstantDateTime } from "../../../lib/datetime";
import type { RetentionErased, SuppressionKind, SuppressionReason } from "../api/dataRetentionApi";
import { settingsWording } from "../wording";
import { formatList, formatNumber } from "../../../lib/language/format";

/**
 * Settings → Data & retention's words (`Settings.dc.html`, `data`), worked out from the period alone so every
 * sentence is tested without a screen. Null months is "never delete".
 */

export const NEVER = "never";

export function periodLabel(months: number | null): string {
  return months === null ? settingsWording.text("dataRetention.neverDelete") : settingsWording.text("common.monthsMonths", { months });
}

export function retentionNote(months: number | null): string {
  return months === null ? settingsWording.text("dataRetention.retentionIsOffCandidatesStay") : settingsWording.text("dataRetention.nobodyIsDeletedWithoutYour");
}

/** In consent mode each consent standing keeps its own clock (#1475), and the period goes unused. */
export function consentClocksNote(): string {
  return settingsWording.text("dataRetention.consentClocksNote");
}

function monthsPhrase(months: number): string {
  return settingsWording.text("dataRetention.months", { months });
}

/** Who the never-contacted rule (#1490) reaches; an admin's Keep holds against it for good. */
export function neverContactedDescription(months: number): string {
  return settingsWording.text("dataRetention.addedOverMonthsPhraseAgoNever", { monthsPhrase: monthsPhrase(months) });
}

export function neverContactedSummary(total: number): string {
  return total === 0 ? settingsWording.text("dataRetention.nobodyMatchesToday") : settingsWording.text("dataRetention.matchToday", {
    peopleCount: peopleCount(total),
  });
}

export function neverContactedAutoNote(autoErase: boolean): string {
  return autoErase
    ? settingsWording.text("dataRetention.onEveryNightAnyoneWho")
    : settingsWording.text("dataRetention.offNobodyIsDeletedUnless");
}

export function neverContactedDeleteTitle(count: number): string {
  return settingsWording.text("dataRetention.count", { count });
}

/** The number typed back before a bulk delete: digits only, so "1,200" and " 1200 " both read as 1200. */
export function typedCountMatches(expected: number, typed: string): boolean {
  const digits = typed.replace(/[\s,]/g, "");
  return /^\d+$/.test(digits) && Number(digits) === expected;
}

export function neverContactedErasedToast(result: { erased: number; sendInFlight: number; remaining: number }): string {
  const deleted =
    settingsWording.text("dataRetention.erased", { erased: result.erased });
  const left: string[] = [];
  if (result.sendInFlight > 0) left.push(settingsWording.text("dataRetention.peopleCountStillBeingEmailedKept", {
    peopleCount: peopleCount(result.sendInFlight),
  }));
  if (result.remaining > 0) left.push(`${peopleCount(result.remaining)} still match`);
  return left.length === 0 ? deleted : `${deleted} · ${left.join(", ")}`;
}

export function dueSubtitle(savedMonths: number | null): string {
  if (savedMonths === null) return settingsWording.text("dataRetention.retentionIsOffSoNobody");
  return settingsWording.text("dataRetention.dueSubtitle", { savedMonths });
}

/** The Due for deletion row on the retention card, beside its count. */
export function dueSummary(savedMonths: number | null, total: number): string {
  if (savedMonths === null) return settingsWording.text("dataRetention.retentionIsOffSoNobody");
  return total === 0 ? settingsWording.text("dataRetention.nobodyIsDue") : settingsWording.text("dataRetention.dueSummary", {
    savedMonths,
  });
}

export function dueEmptyBody(savedMonths: number | null): string {
  return savedMonths === null ? settingsWording.text("dataRetention.retentionIsOffChooseA") : settingsWording.text("dataRetention.nothingIsDeletedUntilYou");
}

export function suppressionSummary(count: number): string {
  if (count === 0) return settingsWording.text("dataRetention.noEntries");
  return settingsWording.text("dataRetention.countPluralOneEntryOtherCountEntries", { count });
}

export function savedToast(months: number | null): string {
  return months === null ? settingsWording.text("dataRetention.retentionTurnedOff") : settingsWording.text("dataRetention.candidatesAreNowKeptFor", {
    months,
  });
}

/** The positions a due person was on, none of them live, or they would not be due. */
export function positionsPhrase(count: number): string {
  return settingsWording.text("dataRetention.countPluralOnePositionNoneLiveOtherCountPositionsNoneLive", { count });
}

export function peopleCount(count: number): string {
  return settingsWording.text("dataRetention.countPluralOnePersonOtherCountPeople", { count });
}

/** "Dina and Karim"; "Dina, Karim and Rami". */
export function namesSentence(names: readonly string[]): string {
  return formatList(names);
}

export function deleteTitle(count: number): string {
  return settingsWording.text("dataRetention.countPluralOneDeleteCandidatePermanentlyOtherDeleteCountCandidatesPermanently", {
    count,
  });
}

/** What a delete did, including who it left for the next review and why. */
export function erasedToast(result: RetentionErased): string {
  const deleted =
    settingsWording.text("dataRetention.erased", { erased: result.erased });
  const left: string[] = [];
  if (result.noLongerDue > 0) left.push(`${peopleCount(result.noLongerDue)} no longer due`);
  if (result.sendInFlight > 0) left.push(`${peopleCount(result.sendInFlight)} still being emailed`);
  return left.length === 0 ? deleted : `${deleted} · ${left.join(", ")} kept`;
}

/** "14 Aug 2024" in the viewer's zone and date format. */
export function dayOf(isoInstant: string): string {
  return formatInstantDate(isoInstant) ?? "—";
}

const LAST_ACTIVITY: Record<string, string> = {
  get RETENTION_KEPT() { return settingsWording.text("dataRetention.keptByAnAdmin"); },
  get ADDED_TO_POOL() { return settingsWording.text("dataRetention.added"); },
  get MAPPED() { return settingsWording.text("dataRetention.addedToAPosition"); },
  get UNMAPPED() { return settingsWording.text("dataRetention.removedFromAPosition"); },
  get STATUS_CHANGED() { return settingsWording.text("dataRetention.statusChanged"); },
  get TRIAGE_STATUS_CHANGED() { return settingsWording.text("dataRetention.stageChanged"); },
  get NOTE_ADDED() { return settingsWording.text("dataRetention.noteAdded"); },
  get NOTE_EDITED() { return settingsWording.text("dataRetention.noteEdited"); },
  get NOTE_REMOVED() { return settingsWording.text("dataRetention.noteRemoved"); },
  get NOTE_RESTORED() { return settingsWording.text("dataRetention.noteRestored"); },
  get EMAIL_SENT() { return settingsWording.text("dataRetention.emailSent"); },
  get EMAIL_REPLIED() { return settingsWording.text("dataRetention.replied"); },
  get OUTREACH_ENROLLED() { return settingsWording.text("dataRetention.addedToASequence"); },
  get OUTREACH_STOPPED() { return settingsWording.text("dataRetention.sequenceStopped"); },
  get MEETING_BOOKED() { return settingsWording.text("dataRetention.callBooked"); },
  get MEETING_RESCHEDULED() { return settingsWording.text("dataRetention.callMoved"); },
  get MEETING_CANCELLED() { return settingsWording.text("dataRetention.callCancelled"); },
  get PROFILE_EDITED() { return settingsWording.text("dataRetention.profileEdited"); },
  get CONTACTS_EDITED() { return settingsWording.text("dataRetention.contactsEdited"); },
  get CONTACT_FOUND() { return settingsWording.text("dataRetention.contactLookedUp"); },
  get RESEARCHED() { return settingsWording.text("dataRetention.researched"); },
  get DOCUMENT_ADDED() { return settingsWording.text("dataRetention.documentAdded"); },
  get DOCUMENT_VERSION_ADDED() { return settingsWording.text("dataRetention.documentAdded"); },
  get TASK_CREATED() { return settingsWording.text("dataRetention.taskAdded"); },
  get TASK_COMPLETED() { return settingsWording.text("dataRetention.taskDone"); },
};

/** The last thing that happened to someone, in a word or two; anything else is an edit to their record. */
export function lastActivityPhrase(kind: string | null): string {
  if (kind === null) return settingsWording.text("dataRetention.added");
  return LAST_ACTIVITY[kind] ?? settingsWording.text("dataRetention.recordUpdated");
}

export function suppressionKindLabel(kind: SuppressionKind): string {
  return kind === "linkedin" ? settingsWording.text("dataRetention.linkedIn") : settingsWording.text("dataRetention.email");
}

export function suppressionReasonLabel(reason: SuppressionReason): string {
  switch (reason) {
    case "erased":
      return settingsWording.text("dataRetention.erased2");
    case "objected":
      return settingsWording.text("dataRetention.objected");
    case "manual":
      return settingsWording.text("common.addedByAnAdmin");
  }
}

export function suppressionRemoveBody(reason: SuppressionReason): string {
  if (reason === "erased") {
    return settingsWording.text("dataRetention.thisEntryCameFromA");
  }
  if (reason === "objected") {
    return settingsWording.text("dataRetention.theyObjectedToBeingContacted");
  }
  return settingsWording.text("dataRetention.anyoneCanThenAddThis");
}

/** The client's half of the server's rule: a member profile link, `https://` optional. */
export function linkedinProfileProblem(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isLinkedInProfileUrl(trimmed)
    ? null
    : settingsWording.text("dataRetention.pasteALinkedinProfileLink");
}

/** "1.4 GB", "318 MB", "54 KB": an export runs from a few kilobytes to gigabytes. */
export function exportSizeLabel(bytes: number): string {
  const units = ["KB", "MB", "GB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 10 || unit === 0 ? Math.max(1, Math.round(size)) : formatNumber(size, { maximumFractionDigits: 1 })} ${units[unit]}`;
}

/** "5 Oct 2026, 14:09" in the viewer's zone and formats. */
export function momentOf(isoInstant: string): string {
  return formatInstantDateTime(isoInstant) ?? "—";
}

/** "expires in 7 days", or "expires within a day" for the last of them. */
export function expiresInPhrase(isoInstant: string, now: Date = new Date()): string {
  const left = new Date(isoInstant).getTime() - now.getTime();
  if (left < 86_400_000) return settingsWording.text("dataRetention.expiresWithinADay");
  const days = Math.ceil(left / 86_400_000);
  return settingsWording.text("dataRetention.expiresInDaysDays", { days });
}
