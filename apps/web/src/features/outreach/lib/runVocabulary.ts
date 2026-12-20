import type { OutreachRun, RunStatus, StopReason } from "../api/runApi";
import { canSendFrom, type MailboxState } from "./mailboxState";
import { formatInstantTime, formatWeekdayDate } from "../../../lib/datetime";
import { outreachWording } from "../wording";

/** A run's chip, worded and coloured as `Outreach.dc.html`'s `STATE` table. */
export const RUN_STATES: Record<RunStatus, { label: string; className: string }> = {
  SCHEDULED: {
    get label() { return outreachWording.text("conversationListPane.scheduled"); },
    className: "bg-u-raised text-u-text2",
  },
  ACTIVE: {
    get label() { return outreachWording.text("runVocabulary.inSequence"); },
    className: "bg-u-signal-tint text-u-signal",
  },
  REPLIED: {
    get label() { return outreachWording.text("candidateDetailsPane.replied"); },
    className: "bg-u-direct-tint text-u-direct",
  },
  BOUNCED: {
    get label() { return outreachWording.text("peopleInOutreach.bounced"); },
    className: "bg-u-offlimits-tint text-u-offlimits",
  },
  STOPPED: {
    get label() { return outreachWording.text("outreachSection.stopped"); },
    className: "bg-u-sunken text-u-text3",
  },
  COMPLETED: {
    get label() { return outreachWording.text("runVocabulary.completed"); },
    className: "bg-u-raised text-u-text3",
  },
  BOOKED: {
    get label() { return outreachWording.text("runVocabulary.bookedACall"); },
    className: "bg-u-direct-tint text-u-direct",
  },
};

/** Why a run stopped short, as the table's note under the chip and the drawer say it. */
export const STOP_NOTES: Record<StopReason, string> = {
  get MANUAL() { return outreachWording.text("runVocabulary.stoppedByHand"); },
  get DO_NOT_CONTACT() { return outreachWording.text("candidateDetailsPane.markedDoNotContact"); },
  get PROCESSING_RESTRICTED() { return outreachWording.text("enrolDialog.processingRestricted"); },
  get LEFT_THE_RUNNING() { return outreachWording.text("runVocabulary.noLongerInTheRunning"); },
  get UNMAPPED() { return outreachWording.text("runVocabulary.removedFromThePosition"); },
  get ADDRESS_REMOVED() { return outreachWording.text("runVocabulary.addressRemoved"); },
  get MAILBOX_INACTIVE() { return outreachWording.text("runVocabulary.mailboxDisconnected"); },
  get MAILBOX_MOVED() { return outreachWording.text("runVocabulary.mailboxReconnected"); },
  get BOOKING_LINK_UNAVAILABLE() { return outreachWording.text("runVocabulary.bookingLinkUnavailable"); },
  get SEND_FAILED() { return outreachWording.text("runVocabulary.theMailServiceRefusedIt"); },
  get SEND_UNCERTAIN() { return outreachWording.text("runVocabulary.aSendMayNotHave"); },
  get POSITION_ARCHIVED() { return outreachWording.text("runVocabulary.positionArchived"); },
  get WORKSPACE_DELETED() { return outreachWording.text("runVocabulary.workspaceDeleted"); },
  get SENDER_WITHOUT_ACCESS() { return outreachWording.text("runVocabulary.theSenderNoLongerWorks"); },
  get OPTED_OUT() { return outreachWording.text("runVocabulary.optedOutByEmail"); },
};

export type RunFilter = "all" | "inFlight" | "replied" | "booked" | "bounced" | "stopped";

export const RUN_FILTERS: { key: RunFilter; label: string }[] = [
  { key: "all", get label() { return outreachWording.text("conversationListPane.all"); } },
  { key: "inFlight", get label() { return outreachWording.text("peopleInOutreach.inFlight"); } },
  { key: "replied", get label() { return outreachWording.text("candidateDetailsPane.replied"); } },
  { key: "booked", get label() { return outreachWording.text("runVocabulary.bookedACall"); } },
  { key: "bounced", get label() { return outreachWording.text("peopleInOutreach.bounced"); } },
  { key: "stopped", get label() { return outreachWording.text("outreachSection.stopped"); } },
];

export function isLive(run: Pick<OutreachRun, "status">): boolean {
  return run.status === "SCHEDULED" || run.status === "ACTIVE";
}

/** Whether Add to sequence is offered for someone: the mailbox can send and no run of theirs is still going. */
export function canEnrolFrom(mailbox: MailboxState, run: Pick<OutreachRun, "status"> | null): boolean {
  return canSendFrom(mailbox) && (!run || !isLive(run));
}

export function matchesFilter(run: OutreachRun, filter: RunFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "inFlight":
      return isLive(run);
    case "replied":
      return run.status === "REPLIED";
    case "booked":
      return run.status === "BOOKED";
    case "bounced":
      return run.status === "BOUNCED";
    case "stopped":
      return run.status === "STOPPED";
  }
}

/** The mono note beside a run's chip: when it was answered, or why it ended. */
export function runNoteOf(run: OutreachRun): string {
  switch (run.status) {
    case "REPLIED":
      return run.endedAt ? sendTimeOf(run.endedAt).replace(" · ", " ") : "";
    case "BOOKED":
      return run.endedAt ? outreachWording.text("runVocabulary.bookedAt", { when: sendTimeOf(run.endedAt).replace(" · ", " ") }) : "";
    case "BOUNCED":
      return outreachWording.text("runVocabulary.addressRejected");
    case "STOPPED":
      return run.stopReason ? STOP_NOTES[run.stopReason] : "";
    case "SCHEDULED":
    case "ACTIVE":
    case "COMPLETED":
      return "";
  }
}

/** "Fri 3 Oct · 09:00", in the person's own zone and formats. */
export function sendTimeOf(isoInstant: string): string {
  const day = formatWeekdayDate(isoInstant);
  return day === null ? "—" : `${day} · ${formatInstantTime(isoInstant)}`;
}
