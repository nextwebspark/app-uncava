import type { ReactNode } from "react";
import { ICONS } from "../../../components/layout/Icon";
import type {
  FieldChange,
  NoteOutcome,
  PersonActivityKind,
  PersonNoteKind,
  PersonTimelineEntry,
} from "../api/types";
import {
  DOORS,
  statusLabel,
  triageStageLabel,
} from "./candidateActivity";
import { formatFull, formatInstantTime, formatWeekdayDate, formatWeekdayDateTime } from "../../../lib/datetime";
import type { PipelineCatalog } from "../../workspace/api/types";
import { answerMarkOf, consentAnswerPhraseOf } from "./consentChoice";
import { noteKindOf } from "./noteKinds";
import { noteOutcomeOf } from "./noteOutcomes";
import { isOutOfProcess } from "./pipelineStatus";
import { formatAgo, formatJustNow } from "../../../lib/language/format";
import { candidatesWording } from "../wording";

/**
 * The executive drawer's Activity tab, worked out in data: which kind of event a line is, how it is drawn, who did it
 * and what its card previews. Pure, so every kind of line is tested without a screen.
 */

export type ActivityFamily =
  | "notes"
  | "emails"
  | "meetings"
  | "pipeline"
  | "tasks"
  | "contact"
  | "documents"
  | "profile";

export interface ActivityFamilyOption {
  family: ActivityFamily;
  label: string;
  icon: string;
}

/** The "What happened" menu, in its order: the conversation first, then the work, then the record. */
export const ACTIVITY_FAMILIES: readonly ActivityFamilyOption[] = [
  { family: "notes", get label() { return candidatesWording.text("timelineGroups.notes"); }, icon: ICONS.fileText },
  { family: "emails", get label() { return candidatesWording.text("activityPresentation.emails"); }, icon: ICONS.mail },
  {
    family: "meetings",
    get label() { return candidatesWording.text("activityPresentation.meetings"); },
    icon: ICONS.calendar,
  },
  {
    family: "pipeline",
    get label() { return candidatesWording.text("activityPresentation.pipeline"); },
    icon: ICONS.pipeline,
  },
  {
    family: "tasks",
    get label() { return candidatesWording.text("activityPresentation.tasks"); },
    icon: ICONS.checkCircle,
  },
  { family: "contact", get label() { return candidatesWording.text("poolFilters.contact"); }, icon: ICONS.phoneCall },
  { family: "documents", get label() { return candidatesWording.text("timelineGroups.documents"); }, icon: ICONS.file },
  {
    family: "profile",
    get label() { return candidatesWording.text("timelineGroups.profileAi"); },
    icon: ICONS.sparkle,
  },
];

const FAMILY_OF: Record<PersonActivityKind, ActivityFamily> = {
  NOTE_ADDED: "notes",
  NOTE_EDITED: "notes",
  NOTE_REMOVED: "notes",
  NOTE_RESTORED: "notes",
  EMAIL_SENT: "emails",
  EMAIL_REPLIED: "emails",
  OUTREACH_ENROLLED: "emails",
  OUTREACH_STOPPED: "emails",
  MEETING_BOOKED: "meetings",
  MEETING_RESCHEDULED: "meetings",
  MEETING_CANCELLED: "meetings",
  ADDED_TO_POOL: "pipeline",
  MAPPED: "pipeline",
  UNMAPPED: "pipeline",
  STATUS_CHANGED: "pipeline",
  EXIT_REASON_CHANGED: "pipeline",
  TRIAGE_STATUS_CHANGED: "pipeline",
  CLIENT_VISIBILITY_CHANGED: "pipeline",
  NEXT_ACTION_SET: "tasks",
  TASK_CREATED: "tasks",
  TASK_COMPLETED: "tasks",
  TASK_REOPENED: "tasks",
  TASK_REASSIGNED: "tasks",
  TASK_CANCELLED: "tasks",
  CONTACTS_EDITED: "contact",
  CONTACT_FOUND: "contact",
  DO_NOT_CONTACT_SET: "contact",
  DO_NOT_CONTACT_CLEARED: "contact",
  PROCESSING_RESTRICTED: "profile",
  PROCESSING_RESTRICTION_LIFTED: "profile",
  LAWFUL_BASIS_CHANGED: "profile",
  PRIVACY_NOTICE_SENT: "profile",
  PRIVACY_NOTICE_MARKED: "profile",
  PRIVACY_NOTICE_FAILED: "profile",
  PRIVACY_OBJECTED: "contact",
  PRIVACY_REQUEST_RECEIVED: "profile",
  PRIVACY_OPTED_OUT: "contact",
  OBJECTION_RECORDED: "contact",
  CONSENT_REQUESTED: "profile",
  CONSENT_REQUEST_FAILED: "profile",
  CONSENT_ANSWERED: "profile",
  CONSENT_EXPIRED: "profile",
  DOCUMENT_ADDED: "documents",
  DOCUMENT_VERSION_ADDED: "documents",
  DOCUMENT_REMOVED: "documents",
  DOCUMENT_VERSION_REMOVED: "documents",
  PROFILE_EDITED: "profile",
  RESEARCHED: "profile",
  AI_ASSESSED: "profile",
  ASSESSMENT_REVIEWED: "profile",
  UPDATED_FROM_CALL: "profile",
  TAGGED: "profile",
  UNTAGGED: "profile",
  OWNER_CHANGED: "profile",
};

/** A kind a newer server writes still has to draw: it lands with the record, quietly. */
export function familyOf(entry: PersonTimelineEntry): ActivityFamily {
  return FAMILY_OF[entry.kind] ?? "profile";
}

/** The slim rows: changes worth knowing about that carry nothing to read. Everything else is a card with a preview. */
const MINOR_KINDS: ReadonlySet<string> = new Set<PersonActivityKind>([
  "TAGGED",
  "UNTAGGED",
  "OWNER_CHANGED",
  "CONTACTS_EDITED",
  "CONTACT_FOUND",
  "RESEARCHED",
  "OUTREACH_ENROLLED",
  "OUTREACH_STOPPED",
  "CLIENT_VISIBILITY_CHANGED",
  "TRIAGE_STATUS_CHANGED",
  "TASK_COMPLETED",
  "TASK_REOPENED",
  "TASK_CANCELLED",
  "TASK_REASSIGNED",
  "NOTE_REMOVED",
  "DOCUMENT_REMOVED",
  "DOCUMENT_VERSION_REMOVED",
  "ASSESSMENT_REVIEWED",
  "LAWFUL_BASIS_CHANGED",
  "PRIVACY_NOTICE_MARKED",
]);

export function isMinor(entry: PersonTimelineEntry): boolean {
  if (entry.kind === "AI_ASSESSED") return entry.details.scope === "BACKGROUND";
  return MINOR_KINDS.has(entry.kind) || !(entry.kind in FAMILY_OF);
}

/** Where the line starts this position's story: drawn as the history's first card. */
export function isOrigin(entry: PersonTimelineEntry): boolean {
  return entry.kind === "ADDED_TO_POOL" || entry.kind === "MAPPED";
}

/** The kind of the note a line is about, whose mark the line draws; a removed note's line draws the bin instead. */
export function noteKindOfEntry(entry: PersonTimelineEntry): PersonNoteKind | null {
  return entry.kind === "NOTE_ADDED" || entry.kind === "NOTE_EDITED" || entry.kind === "NOTE_RESTORED"
    ? noteKindOf(entry.details.kind)
    : null;
}

/** A line's stroke glyph; null for a note's line, which draws its kind's mark (`noteKindOfEntry`). */
export function iconOf(entry: PersonTimelineEntry): string | null {
  switch (entry.kind) {
    case "NOTE_ADDED":
    case "NOTE_EDITED":
    case "NOTE_RESTORED":
      return null;
    case "NOTE_REMOVED":
      return ICONS.trash;
    case "EMAIL_SENT":
      return entry.details.sequenceId ? ICONS.outreach : ICONS.mail;
    case "EMAIL_REPLIED":
      return ICONS.arrowLeft;
    case "OUTREACH_ENROLLED":
      return ICONS.outreach;
    case "OUTREACH_STOPPED":
      return ICONS.ban;
    case "MEETING_BOOKED":
      return ICONS.calendar;
    case "MEETING_RESCHEDULED":
      return ICONS.reschedule;
    case "MEETING_CANCELLED":
      return ICONS.x;
    case "ADDED_TO_POOL":
    case "MAPPED":
      return ICONS.userPlus;
    case "UNMAPPED":
      return ICONS.userX;
    case "STATUS_CHANGED":
    case "EXIT_REASON_CHANGED":
      return ICONS.pipeline;
    case "TRIAGE_STATUS_CHANGED":
      return ICONS.triage;
    case "CLIENT_VISIBILITY_CHANGED":
      return String(entry.details.visible) === "true" ? ICONS.eye : ICONS.eyeOff;
    case "CONTACTS_EDITED":
      return ICONS.mail;
    case "CONTACT_FOUND":
      return Number(entry.details.found ?? "0") > 0 ? ICONS.check : ICONS.searchX;
    case "DO_NOT_CONTACT_SET":
    case "DO_NOT_CONTACT_CLEARED":
      return ICONS.ban;
    case "PROCESSING_RESTRICTED":
      return ICONS.lock;
    case "PROCESSING_RESTRICTION_LIFTED":
      return ICONS.unlock;
    case "LAWFUL_BASIS_CHANGED":
    case "PRIVACY_REQUEST_RECEIVED":
      return ICONS.lock;
    case "PRIVACY_NOTICE_SENT":
      return ICONS.mail;
    case "PRIVACY_NOTICE_MARKED":
      return ICONS.check;
    case "PRIVACY_NOTICE_FAILED":
      return ICONS.info;
    case "PRIVACY_OBJECTED":
    case "PRIVACY_OPTED_OUT":
    case "OBJECTION_RECORDED":
      return ICONS.ban;
    case "CONSENT_REQUESTED":
      return ICONS.shield;
    case "CONSENT_REQUEST_FAILED":
    case "CONSENT_EXPIRED":
      return ICONS.info;
    case "CONSENT_ANSWERED": {
      const mark = answerMarkOf(entry.details);
      return mark === "declined" ? ICONS.ban : mark === "none" ? ICONS.info : ICONS.check;
    }
    case "DOCUMENT_ADDED":
    case "DOCUMENT_VERSION_ADDED":
      return ICONS.file;
    case "DOCUMENT_REMOVED":
    case "DOCUMENT_VERSION_REMOVED":
      return ICONS.trash;
    case "PROFILE_EDITED":
      return ICONS.pencil;
    case "RESEARCHED":
      return ICONS.search;
    case "AI_ASSESSED":
      return ICONS.sparkle;
    case "ASSESSMENT_REVIEWED":
      return ICONS.clipboard;
    case "UPDATED_FROM_CALL":
      return ICONS.mic;
    case "TAGGED":
    case "UNTAGGED":
      return ICONS.tag;
    case "OWNER_CHANGED":
      return ICONS.profile;
    case "NEXT_ACTION_SET":
    case "TASK_CREATED":
    case "TASK_REOPENED":
    case "TASK_REASSIGNED":
      return ICONS.checklist;
    case "TASK_COMPLETED":
      return ICONS.checkCircle;
    case "TASK_CANCELLED":
      return ICONS.x;
  }
  return ICONS.activity;
}

/** Who a line is about doing it: a colleague, the executive themselves, or Uncava acting on its own. */
export type ActivityActor =
  | { kind: "user"; id: string; name: string; avatarUrl: string | null }
  | { kind: "executive" }
  | { kind: "automation"; triggeredBy: string | null }
  | { kind: "unknown" };

export function actorOf(entry: PersonTimelineEntry): ActivityActor {
  if (entry.kind === "EMAIL_REPLIED") return { kind: "executive" };
  // From their own privacy page (#923) or an outreach email's stop link: nobody on the team stands behind these.
  if (
    entry.kind === "PRIVACY_OBJECTED" ||
    entry.kind === "PRIVACY_REQUEST_RECEIVED" ||
    entry.kind === "PRIVACY_OPTED_OUT" ||
    (entry.kind === "CONSENT_ANSWERED" && entry.details.via === "page")
  ) {
    return { kind: "executive" };
  }
  if (entry.kind === "MEETING_BOOKED" && String(entry.details.viaLink) === "true") return { kind: "executive" };
  if (entry.kind === "STATUS_CHANGED" && entry.details.automation) {
    return { kind: "automation", triggeredBy: entry.actorName };
  }
  if (entry.actorUserId && entry.actorName) {
    return { kind: "user", id: entry.actorUserId, name: entry.actorName, avatarUrl: entry.actorAvatarUrl };
  }
  // A line nobody's request stands behind: Uncava's own scan, a bounce, an automatic background read.
  if (entry.actorUserId == null) return { kind: "automation", triggeredBy: null };
  return { kind: "unknown" };
}

/** "Dana Aboud's email", "The reply": what set a rule off, as a value rather than the card's "after …" phrase. */
export function automationCauseNounOf(entry: PersonTimelineEntry): string | null {
  if (entry.kind !== "STATUS_CHANGED" || !entry.details.automation) return null;
  const cause = entry.details.automation;
  return entry.actorName && cause !== "REPLIED"
    ? candidatesWording.text("activityPresentation.causeNamed", { actor: entry.actorName, cause })
    : candidatesWording.text("activityPresentation.causeBare", { cause });
}

/** "after Dana Aboud's email"; "after the reply" — or nothing when no rule moved it. */
export function automationCauseOf(entry: PersonTimelineEntry): string | null {
  if (entry.kind !== "STATUS_CHANGED" || !entry.details.automation) return null;
  const cause = entry.details.automation;
  return entry.actorName && cause !== "REPLIED"
    ? candidatesWording.text("activityPresentation.afterNamedCause", { actor: entry.actorName, cause })
    : candidatesWording.text("activityPresentation.afterTheCause", { cause });
}

/**
 * What the actor did, as the card's first line says it after their name. A line never adds "on this position"; a
 * position's own milestone names it, which reads the same on the position and on the Candidates page.
 */
export function verbOf(entry: PersonTimelineEntry): string {
  const { details } = entry;
  const titled = { titled: entry.projectTitle ? "yes" : "no", title: entry.projectTitle ?? "" };
  switch (entry.kind) {
    case "ADDED_TO_POOL":
    case "MAPPED":
      return entry.projectId === null ? candidatesWording.text("activityPresentation.addedToYourCandidates") : candidatesWording.text("activityPresentation.addedToPosition", titled);
    case "UNMAPPED":
      return candidatesWording.text("activityPresentation.removedFromPosition", titled);
    case "STATUS_CHANGED":
      return candidatesWording.text("activityPresentation.movedTheStatus");
    case "EXIT_REASON_CHANGED":
      return candidatesWording.text("activityPresentation.changedWhyTheyLeft");
    case "TRIAGE_STATUS_CHANGED":
      return candidatesWording.text("activityPresentation.movedToStage", { stage: triageStageLabel(details.to) });
    case "CLIENT_VISIBILITY_CHANGED":
      return String(details.visible) === "true" ? candidatesWording.text("activityPresentation.madeVisibleToClient") : candidatesWording.text("activityPresentation.hidFromClient");
    case "NEXT_ACTION_SET":
      return String(details.cleared) === "true" ? candidatesWording.text("activityPresentation.clearedNextAction") : candidatesWording.text("activityPresentation.setNextAction");
    case "TASK_CREATED":
      return candidatesWording.text("activityPresentation.createdATask");
    case "TASK_COMPLETED":
      return candidatesWording.text("activityPresentation.completedATask");
    case "TASK_REOPENED":
      return candidatesWording.text("activityPresentation.reopenedATask");
    case "TASK_REASSIGNED":
      return candidatesWording.text("activityPresentation.handedATaskOver");
    case "TASK_CANCELLED":
      return candidatesWording.text("activityPresentation.cancelledATask");
    case "PROFILE_EDITED":
      return candidatesWording.text("activityPresentation.editedTheProfile");
    case "UPDATED_FROM_CALL":
      return String(details.reverted) === "true" ? candidatesWording.text("activityPresentation.undidCallChanges") : candidatesWording.text("activityPresentation.appliedCallChanges");
    case "CONTACTS_EDITED":
      return candidatesWording.text("activityPresentation.editedTheContacts");
    case "CONTACT_FOUND": {
      const channel = details.channel === "PHONE" ? "PHONE" : "EMAIL";
      return Number(details.found ?? "0") > 0
        ? candidatesWording.text("activityPresentation.foundContact", { channel })
        : candidatesWording.text("activityPresentation.lookedForContact", { channel });
    }
    case "RESEARCHED":
      return candidatesWording.text("activityPresentation.researchedTheProfile");
    case "AI_ASSESSED":
      return details.scope === "BACKGROUND" ? candidatesWording.text("activityPresentation.aiSuggestedBackground") : candidatesWording.text("activityPresentation.aiAssessedThem");
    case "ASSESSMENT_REVIEWED":
      return candidatesWording.text("activityPresentation.reviewedTheAssessment");
    case "NOTE_ADDED":
      return candidatesWording.text("activityPresentation.noteAdded", { kind: details.kind ?? "GENERAL" });
    case "NOTE_EDITED":
      return candidatesWording.text("activityPresentation.editedANote");
    case "NOTE_REMOVED":
      return candidatesWording.text("activityPresentation.deletedANote");
    case "NOTE_RESTORED":
      return candidatesWording.text("activityPresentation.restoredANote");
    case "TAGGED":
      return candidatesWording.text("activityPresentation.taggedThem");
    case "UNTAGGED":
      return candidatesWording.text("activityPresentation.removedATag");
    case "OWNER_CHANGED":
      return !details.ownerUserId
        ? candidatesWording.text("activityPresentation.clearedTheOwner")
        : details.owner
          ? candidatesWording.text("activityPresentation.madeOwner", { owner: details.owner })
          : candidatesWording.text("activityPresentation.madeSomeoneOwner");
    case "DO_NOT_CONTACT_SET":
      return candidatesWording.text("activityPresentation.markedDoNotContact");
    case "DO_NOT_CONTACT_CLEARED":
      return candidatesWording.text("activityPresentation.clearedDoNotContact");
    case "PROCESSING_RESTRICTED":
      return candidatesWording.text("activityPresentation.restrictedProcessing");
    case "PROCESSING_RESTRICTION_LIFTED":
      return candidatesWording.text("activityPresentation.liftedProcessingRestriction");
    case "LAWFUL_BASIS_CHANGED":
      return details.basis
        ? candidatesWording.text("activityPresentation.recordedLawfulBasis", { basis: details.basis })
        : candidatesWording.text("activityPresentation.putLawfulBasisBack");
    case "PRIVACY_NOTICE_SENT":
      return details.channel === "OUTREACH_EMAIL"
        ? candidatesWording.text("activityPresentation.toldThroughFirstOutreach")
        : candidatesWording.text("activityPresentation.sentAPrivacyNotice");
    case "PRIVACY_NOTICE_MARKED":
      return candidatesWording.text("activityPresentation.markedAsNotified");
    case "PRIVACY_NOTICE_FAILED":
      return candidatesWording.text("activityPresentation.privacyNoticeNotDelivered");
    case "PRIVACY_OBJECTED":
      return candidatesWording.text("activityPresentation.objectedFromPrivacyPage");
    case "PRIVACY_OPTED_OUT":
      return candidatesWording.text("activityPresentation.stoppedEmailsFromOutreach");
    case "OBJECTION_RECORDED":
      return candidatesWording.text("activityPresentation.recordedObjection");
    case "PRIVACY_REQUEST_RECEIVED":
      return details.kind === "deletion" ? candidatesWording.text("activityPresentation.askedForDeletion") : candidatesWording.text("activityPresentation.askedForCopy");
    case "CONSENT_REQUESTED":
      return String(details.renewal) === "true"
        ? candidatesWording.text("activityPresentation.askedAgainToKeepDetails")
        : candidatesWording.text("activityPresentation.askedForConsent");
    case "CONSENT_REQUEST_FAILED":
      return candidatesWording.text("activityPresentation.consentRequestNotDelivered");
    case "CONSENT_ANSWERED":
      return consentAnswerPhraseOf(entry);
    case "CONSENT_EXPIRED":
      return candidatesWording.text("candidateActivity.consentExpired", { purpose: details.purpose ?? "" });
    case "OUTREACH_ENROLLED":
      return candidatesWording.text("activityPresentation.addedToASequence");
    case "EMAIL_SENT":
      return details.sequenceId ? candidatesWording.text("activityPresentation.emailedThem") : candidatesWording.text("activityPresentation.sentAnEmail");
    case "EMAIL_REPLIED":
      return details.sequence ? candidatesWording.text("activityPresentation.repliedToTheSequence") : candidatesWording.text("activityPresentation.replied");
    case "OUTREACH_STOPPED":
      return candidatesWording.text("activityPresentation.stoppedTheSequence");
    case "MEETING_BOOKED":
      return String(details.viaLink) === "true" ? candidatesWording.text("activityPresentation.bookedThroughLink") : candidatesWording.text("activityPresentation.bookedACall");
    case "MEETING_RESCHEDULED":
      return candidatesWording.text("activityPresentation.movedACall");
    case "MEETING_CANCELLED":
      return candidatesWording.text("activityPresentation.cancelledACall");
    case "DOCUMENT_ADDED":
      return candidatesWording.text("activityPresentation.uploadedDocument", { category: details.category ?? "OTHER" });
    case "DOCUMENT_VERSION_ADDED":
      return candidatesWording.text("activityPresentation.uploadedVersion", { category: details.category ?? "OTHER", version: details.version ?? "?" });
    case "DOCUMENT_REMOVED":
      return candidatesWording.text("activityPresentation.deletedDocument", { category: details.category ?? "OTHER" });
    case "DOCUMENT_VERSION_REMOVED":
      return candidatesWording.text("activityPresentation.deletedVersion", { category: details.category ?? "OTHER", version: details.version ?? "?" });
  }
  return candidatesWording.text("activityPresentation.updatedTheRecord");
}

/** A short aside the slim row adds after the verb: the tag, the sequence, a miss. */
export function asideOf(entry: PersonTimelineEntry): string | null {
  const { details } = entry;
  switch (entry.kind) {
    case "TAGGED":
    case "UNTAGGED":
      return details.tag ?? null;
    case "OUTREACH_ENROLLED":
    case "OUTREACH_STOPPED":
      return details.sequence ?? null;
    case "CONTACT_FOUND":
      return Number(details.found ?? "0") > 0 ? null : candidatesWording.text("activityPresentation.noneFound");
    case "CONTACTS_EDITED":
      return contactCountsOf(details);
    case "TASK_COMPLETED":
    case "TASK_REOPENED":
    case "TASK_CANCELLED":
      return details.title ?? null;
    case "TASK_REASSIGNED":
      return details.assignee ? candidatesWording.text("activityPresentation.toAssignee", { assignee: details.assignee }) : null;
    case "DOCUMENT_REMOVED":
    case "DOCUMENT_VERSION_REMOVED":
      return details.document ?? null;
  }
  return null;
}

function contactCountsOf(details: Record<string, string>): string | null {
  const emails = Number(details.emails);
  const phones = Number(details.phones);
  if (Number.isNaN(emails) || Number.isNaN(phones) || (details.emails == null && details.phones == null)) return null;
  return candidatesWording.text("activityPresentation.contactCounts", { emails, phones });
}

/** A note's last edit, which leaves no line of its own: the note's one line says it. */
export interface NoteEdit {
  at: string;
  byName: string | null;
}

/** What a card shows under its first line; the dialog then shows the rest. */
export type ActivityPreview =
  | {
      type: "note";
      excerpt: string | null;
      outcome: NoteOutcome | null;
      noteKind: string;
      aboutThePerson: boolean;
      edited: NoteEdit | null;
    }
  | { type: "status"; from: string | null; to: string; leftProcess: boolean; cause: string | null; reason: string | null }
  | { type: "changes"; changes: FieldChange[]; hidden: number }
  | { type: "fields"; labels: string[] }
  | { type: "meeting"; startsAt: string; previousStartsAt: string | null; cancelled: boolean }
  | { type: "email"; label: string; detail: string | null }
  | { type: "document"; title: string | null; category: string; version: string | null }
  | { type: "task"; title: string; dueAt: string | null; assignee: string | null }
  | { type: "origin"; door: string | null; mapped: boolean; reason: string | null }
  | { type: "assessment"; label: string };

/** How many changes a card lists before "+N more". */
export const CHANGES_SHOWN = 2;

export type TaskState = "open" | "done" | "cancelled";

const TASK_STATE_OF: Partial<Record<PersonActivityKind, TaskState>> = {
  TASK_CREATED: "open",
  TASK_REOPENED: "open",
  TASK_REASSIGNED: "open",
  TASK_COMPLETED: "done",
  TASK_CANCELLED: "cancelled",
};

/**
 * Where each task stands now, read off its newest line in a history sent newest first, so the card that created a
 * task shows it ticked once it is done. A task's lines are this position's, and the history is re-read on every task
 * write, so the answer is as fresh as the tab.
 */
export function taskStatesOf(entries: readonly PersonTimelineEntry[]): Map<string, TaskState> {
  const states = new Map<string, TaskState>();
  for (const entry of entries) {
    const state = TASK_STATE_OF[entry.kind];
    const taskId = entry.details.taskId;
    if (state && taskId && !states.has(taskId)) states.set(taskId, state);
  }
  return states;
}

export function previewOf(entry: PersonTimelineEntry, catalog?: PipelineCatalog | null): ActivityPreview | null {
  const { details } = entry;
  switch (entry.kind) {
    case "NOTE_ADDED":
    case "NOTE_EDITED":
    case "NOTE_RESTORED":
      return {
        type: "note",
        excerpt: entry.noteExcerpt,
        outcome: noteOutcomeOf(details.outcome),
        noteKind: details.kind ?? "GENERAL",
        aboutThePerson: entry.projectId === null,
        edited: entry.noteEditedAt ? { at: entry.noteEditedAt, byName: entry.noteEditedByName } : null,
      };
    case "STATUS_CHANGED":
      return {
        type: "status",
        from: details.from ? statusLabel(details.from, details.fromLabel) : null,
        to: statusLabel(details.to, details.toLabel),
        leftProcess: details.to ? isOutOfProcess(details.to, catalog) : false,
        cause: automationCauseOf(entry),
        reason: details.reason ?? null,
      };
    case "EXIT_REASON_CHANGED":
      return {
        type: "fields",
        labels: [details.fromReason ? `${details.fromReason} → ${details.reason}` : candidatesWording.text("common.whyReason", { reason: details.reason ?? "" })],
      };
    case "PROFILE_EDITED":
    case "UPDATED_FROM_CALL": {
      const changes = entry.changes ?? [];
      if (changes.length > 0) {
        return { type: "changes", changes: changes.slice(0, CHANGES_SHOWN), hidden: Math.max(0, changes.length - CHANGES_SHOWN) };
      }
      const labels = (details.fields ?? "").split(",").filter(Boolean).map(fieldLabel);
      return labels.length > 0 ? { type: "fields", labels } : null;
    }
    case "MEETING_BOOKED":
    case "MEETING_RESCHEDULED":
    case "MEETING_CANCELLED":
      return details.startsAt
        ? {
            type: "meeting",
            startsAt: details.startsAt,
            previousStartsAt: details.previousStartsAt ?? null,
            cancelled: entry.kind === "MEETING_CANCELLED",
          }
        : null;
    case "EMAIL_SENT":
      return {
        type: "email",
        label: details.sequence ? candidatesWording.text("activityPresentation.sequenceSequence", { sequence: details.sequence }) : candidatesWording.text("activityPresentation.writtenByHand"),
        detail: details.step ? candidatesWording.text("activityPresentation.stepStep", { step: details.step }) : null,
      };
    case "EMAIL_REPLIED":
      return {
        type: "email",
        label: details.sequence ? candidatesWording.text("activityPresentation.replyToSequence", { sequence: details.sequence }) : candidatesWording.text("activityDetailDialog.reply"),
        detail: null,
      };
    case "DOCUMENT_ADDED":
    case "DOCUMENT_VERSION_ADDED":
      return {
        type: "document",
        title: details.document ?? null,
        category: details.category ?? "OTHER",
        version: details.version ?? null,
      };
    case "TASK_CREATED":
    case "NEXT_ACTION_SET":
      return details.title || details.text
        ? { type: "task", title: details.title ?? details.text, dueAt: details.dueAt ?? null, assignee: details.assignee ?? null }
        : null;
    case "ADDED_TO_POOL":
    case "MAPPED":
      return {
        type: "origin",
        door: doorOf(details.door),
        mapped: entry.kind === "MAPPED",
        reason: details.reason ?? null,
      };
    case "AI_ASSESSED":
      return details.scope === "BACKGROUND" ? null : { type: "assessment", label: candidatesWording.text("common.scoredAgainstThisBrief") };
  }
  return null;
}

export function doorOf(door: string | undefined): string | null {
  return door ? (DOORS[door] ?? null) : null;
}

const FIELD_LABELS: Record<string, string> = {
  get fullName() { return candidatesWording.text("activityPresentation.name"); },
  get title() { return candidatesWording.text("poolFilters.title"); },
  get seniority() { return candidatesWording.text("researchedProfileSections.seniority"); },
  get location() { return candidatesWording.text("poolColumns.location"); },
  get localNational() { return candidatesWording.text("common.localNational"); },
  get nationality() { return candidatesWording.text("candidateProfile.nationality"); },
  get gender() { return candidatesWording.text("candidateProfile.gender"); },
  get yearsExperience() { return candidatesWording.text("candidateForm.yearsOfExperience"); },
  linkedinUrl: "LinkedIn",
  get summary() { return candidatesWording.text("activityPresentation.aboutSection"); },
  get currency() { return candidatesWording.text("candidateFieldGroups.currency"); },
  get baseSalary() { return candidatesWording.text("candidateForm.baseSalary"); },
  get bonus() { return candidatesWording.text("compensation.bonus"); },
  get allowances() { return candidatesWording.text("compensation.allowances"); },
  get longTermIncentive() { return candidatesWording.text("candidateForm.longTermIncentive"); },
  get noticePeriod() { return candidatesWording.text("common.noticePeriod"); },
  get expectedBaseSalary() { return candidatesWording.text("candidateForm.expectedBase"); },
  get expectedTotalPackage() { return candidatesWording.text("candidateForm.expectedTotalPackage"); },
  get expectedPackageNote() { return candidatesWording.text("activityPresentation.expectations"); },
  get availableFrom() { return candidatesWording.text("common.availableFrom"); },
  get mobility() { return candidatesWording.text("compensationSummary.mobility"); },
  get mobilityNote() { return candidatesWording.text("activityPresentation.mobilityNote"); },
  get languages() { return candidatesWording.text("candidateProfile.languages"); },
  get career() { return candidatesWording.text("candidateFieldGroups.careerHistory"); },
  get motivation() { return candidatesWording.text("common.motivation"); },
  get expectedPackage() { return candidatesWording.text("compensationSummary.expectedPackage"); },
  get openToRelocate() { return candidatesWording.text("common.openToRelocate"); },
  get task() { return candidatesWording.text("activityPresentation.aTask"); },
};

/** A field's name as the profile writes it; a key a newer server sends reads as words. */
export function fieldLabel(field: string): string {
  const known = FIELD_LABELS[field];
  if (known) return known;
  const words = field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Runs of quick minor changes by one person, folded; three or more within ten minutes make a fold. */
export type ActivityItem =
  | { type: "entry"; entry: PersonTimelineEntry }
  | { type: "fold"; key: string; entries: PersonTimelineEntry[] };

export const FOLD_MIN = 3;
const FOLD_WINDOW_MS = 10 * 60_000;

export function foldRuns(entries: readonly PersonTimelineEntry[]): ActivityItem[] {
  const items: ActivityItem[] = [];
  let index = 0;
  while (index < entries.length) {
    const first = entries[index];
    let end = index;
    if (isMinor(first)) {
      while (end + 1 < entries.length && foldsWith(entries[end], entries[end + 1], first)) end++;
    }
    if (end - index + 1 >= FOLD_MIN) {
      items.push({ type: "fold", key: `fold-${first.id}`, entries: entries.slice(index, end + 1) });
    } else {
      for (let each = index; each <= end; each++) items.push({ type: "entry", entry: entries[each] });
    }
    index = end + 1;
  }
  return items;
}

function foldsWith(previous: PersonTimelineEntry, next: PersonTimelineEntry, first: PersonTimelineEntry): boolean {
  if (!isMinor(next) || next.actorUserId !== first.actorUserId || next.actorUserId == null) return false;
  const gap = new Date(previous.occurredAt).getTime() - new Date(next.occurredAt).getTime();
  return !Number.isNaN(gap) && gap >= 0 && gap <= FOLD_WINDOW_MS;
}

/** The "Who did it" menu's people: one row per actor, colleagues first, then the executive, then Uncava. */
export interface ActivityPerson {
  key: string;
  actor: ActivityActor;
}

export function actorKeyOf(entry: PersonTimelineEntry): string {
  const actor = actorOf(entry);
  switch (actor.kind) {
    case "user":
      return `user:${actor.id}`;
    case "executive":
      return "executive";
    case "automation":
      return "automation";
    default:
      return "unknown";
  }
}

export function peopleOf(entries: readonly PersonTimelineEntry[]): ActivityPerson[] {
  const seen = new Map<string, ActivityActor>();
  for (const entry of entries) {
    const key = actorKeyOf(entry);
    if (!seen.has(key)) seen.set(key, actorOf(entry));
  }
  const rank = (actor: ActivityActor) =>
    actor.kind === "user" ? 0 : actor.kind === "executive" ? 1 : actor.kind === "automation" ? 2 : 3;
  return [...seen.entries()]
    .map(([key, actor]) => ({ key, actor }))
    .sort((left, right) => rank(left.actor) - rank(right.actor));
}

/** The person-wide timeline's third filter: each position a line was made on, and the person themselves. */
export interface ActivityPosition {
  key: string;
  label: string;
}

const ABOUT_THE_PERSON = "person";

export function positionKeyOf(entry: PersonTimelineEntry): string {
  return entry.projectId ?? ABOUT_THE_PERSON;
}

/** Positions in the order the history last touched them, newest first, then the person's own changes. */
export function positionsOf(entries: readonly PersonTimelineEntry[]): ActivityPosition[] {
  const seen = new Map<string, string>();
  for (const entry of entries) {
    if (entry.projectId && !seen.has(entry.projectId)) seen.set(entry.projectId, entry.projectTitle ?? candidatesWording.text("common.aPosition"));
  }
  const positions = [...seen.entries()].map(([key, label]) => ({ key, label }));
  return entries.some((entry) => entry.projectId === null)
    ? [...positions, { key: ABOUT_THE_PERSON, label: candidatesWording.text("activityPresentation.aboutThePerson") }]
    : positions;
}

export function familiesOf(entries: readonly PersonTimelineEntry[]): ActivityFamilyOption[] {
  const present = new Set(entries.map(familyOf));
  return ACTIVITY_FAMILIES.filter((option) => present.has(option.family));
}

/** "Thu 30 Oct" in the person's zone; null for a value that is not a time. */
export function shortDate(isoInstant: string | null | undefined): string | null {
  return formatWeekdayDate(isoInstant);
}

/** "Thu 30 Oct, 15:00" in the person's zone; null for a value that is not a time. */
export function shortDateTime(isoInstant: string | null | undefined): string | null {
  return formatWeekdayDateTime(isoInstant);
}

/** "Tue, 27 Oct 2026, 14:20 GMT+4" — the full stamp a tooltip and a dialog give, zone and all. */
export function fullDateTime(isoInstant: string): string {
  return formatFull(isoInstant) ?? "—";
}

/** The card's clock: "12 min ago" within the hour, the time of day otherwise — the day is the header's. */
export function cardTimeOf(isoInstant: string, now: Date = new Date()): string {
  const at = new Date(isoInstant);
  if (Number.isNaN(at.getTime())) return "—";
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes >= 0 && minutes < 1) return formatJustNow("just now");
  if (minutes >= 1 && minutes < 60) return formatAgo(minutes, "minute", "short");
  return formatInstantTime(at) ?? "—";
}

/** The executive the drawer is about, as the history names them when they acted themselves. */
export interface ActivityExecutive {
  fullName: string;
  /** Their photo or initials, from whichever read the drawer holds: a position's candidate or the workspace's person. */
  face: (size: "sm" | "md" | "lg", className?: string) => ReactNode;
}

/** Whose history a timeline reads: one position's executive, or the person across every position. */
export type ActivityScope =
  | { kind: "position"; projectId: string; candidateId: string }
  | { kind: "person"; personId: string };

/** The actor's name as the line opens with it. */
export function actorNameOf(actor: ActivityActor, executive: ActivityExecutive): string {
  switch (actor.kind) {
    case "user":
      return actor.name;
    case "executive":
      return executive.fullName;
    case "automation":
      return candidatesWording.text("activityVisuals.automation");
    default:
      return candidatesWording.text("personPositions.someoneOnItsOwn");
  }
}

/** The second line under a name in a dialog's header, or a face's tooltip. */
export function actorRoleOf(actor: ActivityActor): string {
  switch (actor.kind) {
    case "user":
      return candidatesWording.text("activityPresentation.yourTeam");
    case "executive":
      return candidatesWording.text("activityPresentation.theExecutive");
    case "automation":
      return candidatesWording.text("activityPresentation.uncavaAutomatically");
    default:
      return candidatesWording.text("activityPresentation.nobodyRecordedWho");
  }
}

