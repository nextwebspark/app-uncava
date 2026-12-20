import type { PersonTimelineEntry } from "../api/types";
import { TRIAGE_STAGES } from "../../triage/lib/triageStages";
import { statusLabelOf } from "./pipelineStatus";
import { dayKeyOf, formatDate, formatInstantTime, formatShortDate, formatWeekdayDateTime } from "../../../lib/datetime";
import { noteOutcomeOf, outcomeLabel } from "./noteOutcomes";
import { consentAnswerPhraseOf } from "./consentChoice";
import { formatList, sentenceStart } from "../../../lib/language/format";
import type { WordingValues } from "../../../lib/wording/wording";
import { candidatesWording } from "../wording";

/**
 * A person's history as sentences: what the actor did, and a second line of detail. Worded as the
 * Position and Candidates mockups word it, and from the viewer's side — a line about the position the
 * drawer was opened from says "this position", any other names it.
 */
export interface TimelineLine {
  key: number;
  actorName: string;
  text: string;
  detail: string | null;
  /** The note this line names was edited since; its excerpt is the edited text. */
  isEdited: boolean;
  occurredAt: string;
}

/** The door a line's `door` detail names, as the server writes it (an enum name). */
export const DOORS: Record<string, string> = {
  get MANUAL() { return candidatesWording.text("candidateActivity.addedByHand"); },
  get CSV() { return candidatesWording.text("candidateActivity.importedFromASpreadsheet"); },
  get EXTENSION() { return candidatesWording.text("candidateActivity.capturedWithThePlugin"); },
  get AI_SOURCED() { return candidatesWording.text("candidateActivity.foundByFindExecutives"); },
  get PEOPLE_SEARCH() { return candidatesWording.text("candidateActivity.filedFromAPeopleSearch"); },
};

/** @untranslated The vendors' own names. */
const VENDORS: Record<string, string> = {
  BRIGHTDATA: "Bright Data",
  CONTACTOUT: "ContactOut",
  HARVESTAPI: "HarvestAPI",
};

/** Why a sequence ended short, as its `reason` detail names it; a consultant's own Stop needs no reason. */
export const STOP_REASONS: Record<string, string> = {
  get DO_NOT_CONTACT() { return candidatesWording.text("candidateActivity.markedDoNotContact"); },
  get PROCESSING_RESTRICTED() { return candidatesWording.text("candidateActivity.processingWasRestricted"); },
  get LEFT_THE_RUNNING() { return candidatesWording.text("candidateActivity.noLongerInTheRunning"); },
  get UNMAPPED() { return candidatesWording.text("candidateActivity.removedFromThePosition"); },
  get ADDRESS_REMOVED() { return candidatesWording.text("candidateActivity.theAddressWasRemoved"); },
  get MAILBOX_INACTIVE() { return candidatesWording.text("candidateActivity.theSendersMailboxWasDisconnected"); },
  get MAILBOX_MOVED() { return candidatesWording.text("candidateActivity.theSenderReconnectedTheirMailbox"); },
  get BOOKING_LINK_UNAVAILABLE() { return candidatesWording.text("candidateActivity.theSendersBookingLinkHad"); },
  get SEND_FAILED() { return candidatesWording.text("candidateActivity.theMailServiceRefusedThe"); },
  get SEND_UNCERTAIN() { return candidatesWording.text("candidateActivity.aSendMayNotHave"); },
  get POSITION_ARCHIVED() { return candidatesWording.text("candidateActivity.thePositionWasArchived"); },
  get OPTED_OUT() { return candidatesWording.text("candidateActivity.theyOptedOutOfEmails"); },
  get BOUNCED() { return candidatesWording.text("candidateActivity.theAddressBounced"); },
  get BOOKED() { return candidatesWording.text("candidateActivity.aCallWasBooked"); },
};

/** A `LAWFUL_BASIS_CHANGED` line's basis, as the server writes it (an enum name). */
const BASES: Record<string, string> = {
  get LEGITIMATE_INTEREST() { return candidatesWording.text("candidatePrivacy.legitimateInterest"); },
  get CONSENT() { return candidatesWording.text("poolFilters.consent"); },
  get CONTRACT() { return candidatesWording.text("candidatePrivacy.contract"); },
};

/** The fields an `UPDATED_FROM_CALL` line names, by the key the server writes; never their values. */
const CALL_FIELDS: Record<string, string> = {
  get noticePeriod() { return candidatesWording.text("common.noticePeriod"); },
  get baseSalary() { return candidatesWording.text("candidateForm.baseSalary"); },
  get bonus() { return candidatesWording.text("compensation.bonus"); },
  get allowances() { return candidatesWording.text("compensation.allowances"); },
  get location() { return candidatesWording.text("poolColumns.location"); },
  get motivation() { return candidatesWording.text("candidateActivity.motivation"); },
  get expectedPackage() { return candidatesWording.text("compensationSummary.expectedPackage"); },
  get openToRelocate() { return candidatesWording.text("common.openToRelocate"); },
  get task() { return candidatesWording.text("candidateActivity.aTask"); },
};

/** "Notice period and Base salary"; "Notice period, Bonus and Allowances"; null for none named. */
function callFieldsOf(keys: string | undefined): string | null {
  const labels = (keys ?? "")
    .split(",")
    .filter((key) => key && key !== "task")
    .map((key) => CALL_FIELDS[key] ?? key);
  return labels.length === 0 ? null : formatList(labels);
}


export function timelineLines(
  entries: readonly PersonTimelineEntry[],
  currentProjectId: string | null,
  { withPerson = false }: { withPerson?: boolean } = {},
): TimelineLine[] {
  return entries.map((entry) => {
    const person = withPerson ? (entry.personName ?? "someone") : null;
    const { text, detail } = phraseOf(entry, currentProjectId, person);
    return {
      key: entry.id,
      actorName: actorNameOf(entry),
      text,
      detail,
      isEdited: detail !== null && entry.noteEditedAt != null,
      occurredAt: entry.occurredAt,
    };
  });
}

/**
 * {@code person} is the subject's name in the workspace feed, where a line has to say whom it is
 * about; in a person's own drawer it is null and the line leaves them out. Every line is one sentence that chooses
 * its own words for the person, the place and the kind, so a language can inflect each.
 */
function phraseOf(
  entry: PersonTimelineEntry,
  currentProjectId: string | null,
  person: string | null,
): { text: string; detail: string | null } {
  const here = entry.projectId !== null && entry.projectId === currentProjectId;
  const { details } = entry;
  const door = details.door ? (DOORS[details.door] ?? null) : null;
  const base = {
    who: person ? "named" : "none",
    person: person ?? "",
    place: here ? "here" : entry.projectTitle ? "titled" : "none",
    title: entry.projectTitle ?? "",
    about: entry.projectId === null && entry.projectTitle === null ? "absent" : here ? "here" : entry.projectTitle ? "titled" : "none",
  };
  const say = (key: Parameters<typeof candidatesWording.text>[0], values: WordingValues = {}) =>
    candidatesWording.text(key, { ...base, ...values });
  const why = (reason: string) => candidatesWording.text("common.whyReason", { reason });

  switch (entry.kind) {
    case "ADDED_TO_POOL":
      return { text: here ? say("candidateActivity.addedToThisPosition") : say("candidateActivity.addedToCandidatesFrom"), detail: door };
    case "MAPPED":
      return {
        text: say("candidateActivity.addedTo"),
        detail: [door, candidatesWording.text("candidateActivity.alreadyInYourCandidates")].filter(Boolean).join(" · "),
      };
    case "UNMAPPED":
      return { text: say("candidateActivity.removedFrom"), detail: null };
    case "STATUS_CHANGED":
      return {
        text: say("candidateActivity.markedStatusOn", { status: statusLabel(details.to, details.toLabel) }),
        detail:
          [
            details.from
              ? `${statusLabel(details.from, details.fromLabel)} → ${statusLabel(details.to, details.toLabel)}`
              : null,
            details.reason ? why(details.reason) : null,
          ]
            .filter(Boolean)
            .join(" · ") || null,
      };
    case "EXIT_REASON_CHANGED":
      return {
        text: say("candidateActivity.changedWhyLeft"),
        detail: details.fromReason ? `${details.fromReason} → ${details.reason}` : why(details.reason ?? ""),
      };
    case "TRIAGE_STATUS_CHANGED": {
      const to = triageStageLabel(details.to);
      return {
        text: say("candidateActivity.movedToStageOn", { stage: to }),
        detail: [
          details.from ? `${triageStageLabel(details.from)} → ${to}` : null,
          String(details.withCompany) === "true" ? candidatesWording.text("candidateActivity.withTheirCompany") : null,
        ]
          .filter(Boolean)
          .join(" · ") || null,
      };
    }
    case "NEXT_ACTION_SET": {
      if (String(details.cleared) === "true") return { text: say("candidateActivity.clearedNextActionOn"), detail: null };
      const due = details.dueAt ? callTimeOf(details.dueAt) : null;
      return {
        text: say("candidateActivity.setNextActionOn"),
        detail: [details.text, due ? candidatesWording.text("candidateActivity.dueWhen", { when: due }) : null].filter(Boolean).join(" · ") || null,
      };
    }
    case "CLIENT_VISIBILITY_CHANGED":
      return {
        text: String(details.visible) === "true" ? say("candidateActivity.madeVisibleToClientOn") : say("candidateActivity.hidFromClientOn"),
        detail: null,
      };
    case "PROFILE_EDITED":
      return {
        text: say("candidateActivity.editedProfile"),
        detail: details.backgroundConfirmed === "true" ? candidatesWording.text("candidateActivity.backgroundConfirmed") : null,
      };
    case "UPDATED_FROM_CALL": {
      const fields = callFieldsOf(details.fields);
      const day = details.callAt ? callTimeOf(details.callAt) : null;
      const reverted = String(details.reverted) === "true";
      const text =
        !reverted && details.fields === "task"
          ? say("candidateActivity.addedTaskFromCall")
          : fields === null
            ? say(reverted ? "candidateActivity.undidRecordFromCall" : "candidateActivity.updatedRecordFromCall")
            : say(reverted ? "candidateActivity.undidFieldsFromCall" : "candidateActivity.updatedFieldsFromCall", { fields });
      return { text, detail: [details.call, day].filter(Boolean).join(" · ") || null };
    }
    case "CONTACTS_EDITED":
      return { text: say("candidateActivity.editedContacts"), detail: null };
    case "CONTACT_FOUND": {
      const channel = details.channel === "PHONE" ? "PHONE" : "EMAIL";
      return Number(details.found ?? "0") > 0
        ? { text: say("candidateActivity.foundContactThrough", { channel, vendor: vendorOf(details.via) ?? "ContactOut" }), detail: null }
        : { text: say("candidateActivity.lookedForContact", { channel }), detail: candidatesWording.text("candidateActivity.noneFound") };
    }
    case "RESEARCHED": {
      const vendor = vendorOf(details.vendor);
      return {
        text: say("candidateActivity.researched"),
        detail: vendor ? candidatesWording.text("candidateActivity.throughVendor", { vendor }) : null,
      };
    }
    case "AI_ASSESSED":
      // A line written before the scope was recorded is the old deep enrich, which did both.
      if (details.scope === "BACKGROUND") return { text: say("candidateActivity.aiSuggestedBackground"), detail: null };
      return {
        text: details.scope ? say("candidateActivity.aiAssessedOn") : say("candidateActivity.aiAssessed"),
        detail: here ? candidatesWording.text("candidateActivity.scoredAgainstThisBrief") : null,
      };
    case "ASSESSMENT_REVIEWED":
      return { text: say("candidateActivity.reviewedAssessmentOn"), detail: null };
    case "NOTE_ADDED":
      return {
        text: say("candidateActivity.noteAdded", { kind: details.kind ?? "GENERAL" }),
        detail: noteDetailOf(entry.noteExcerpt, details.outcome),
      };
    case "NOTE_EDITED":
      return { text: say("candidateActivity.noteEdited"), detail: entry.noteExcerpt };
    case "NOTE_REMOVED":
      return { text: say("candidateActivity.noteRemoved"), detail: null };
    case "NOTE_RESTORED":
      return { text: say("candidateActivity.noteRestored"), detail: noteDetailOf(entry.noteExcerpt, details.outcome) };
    case "TAGGED":
      return {
        text: details.tag ? say("candidateActivity.tagged", { tag: details.tag }) : say("candidateActivity.taggedWithATag"),
        detail: null,
      };
    case "UNTAGGED":
      return {
        text: details.tag ? say("candidateActivity.untagged", { tag: details.tag }) : say("candidateActivity.untaggedATag"),
        detail: null,
      };
    case "OWNER_CHANGED":
      return {
        text: !details.ownerUserId
          ? say("candidateActivity.clearedOwner")
          : details.owner
            ? say("candidateActivity.madeOwner", { owner: details.owner })
            : say("candidateActivity.madeSomeoneOwner"),
        detail: null,
      };
    case "DO_NOT_CONTACT_SET":
      return { text: say("candidateActivity.markedThemDoNotContact"), detail: null };
    case "DO_NOT_CONTACT_CLEARED":
      return { text: say("candidateActivity.clearedDoNotContact"), detail: null };
    case "PROCESSING_RESTRICTED":
      return { text: say("candidateActivity.restrictedProcessing"), detail: null };
    case "PROCESSING_RESTRICTION_LIFTED":
      return { text: say("candidateActivity.liftedProcessingRestriction"), detail: null };
    case "LAWFUL_BASIS_CHANGED":
      return {
        text: details.basis ? say("candidateActivity.recordedLawfulBasis") : say("candidateActivity.putLawfulBasisBack"),
        detail: details.basis ? BASES[details.basis] ?? null : null,
      };
    case "PRIVACY_NOTICE_SENT":
      return {
        text: say("candidateActivity.toldFirmHoldsDetails"),
        detail: details.channel === "OUTREACH_EMAIL"
          ? candidatesWording.text("candidateActivity.inTheFirstOutreachEmail")
          : candidatesWording.text("candidateActivity.privacyNotice"),
      };
    case "PRIVACY_NOTICE_MARKED":
      return {
        text: say("candidateActivity.markedAsNotified"),
        detail: details.notifiedOn ? candidatesWording.text("candidateActivity.toldOn", { date: details.notifiedOn }) : null,
      };
    case "PRIVACY_NOTICE_FAILED":
      return { text: say("candidateActivity.privacyNoticeNotDelivered"), detail: candidatesWording.text("candidateActivity.notMarkedAsNotified") };
    case "PRIVACY_OBJECTED":
      return { text: say("candidateActivity.objectedFromPrivacyPage"), detail: candidatesWording.text("candidateActivity.doNotContactSetSuppressed") };
    case "PRIVACY_OPTED_OUT":
      return {
        text: say("candidateActivity.stoppedEmailsFromOutreach"),
        detail: candidatesWording.text("candidateActivity.everySequenceStoppedDoNotContact"),
      };
    case "OBJECTION_RECORDED":
      return { text: say("candidateActivity.recordedObjection"), detail: candidatesWording.text("candidateActivity.everySequenceStoppedSuppressed") };
    case "CONSENT_REQUESTED":
      return {
        text: String(details.renewal) === "true" ? say("candidateActivity.askedAgainToKeepDetails") : say("candidateActivity.askedForConsent"),
        detail: (details.purposes ?? "")
          .split(",")
          .filter(Boolean)
          .map((purpose) => consentPurposePhrase(purpose))
          .join(" · ") || null,
      };
    case "CONSENT_REQUEST_FAILED":
      return { text: say("candidateActivity.consentRequestNotDelivered"), detail: candidatesWording.text("candidateActivity.nothingAskedChanged") };
    case "CONSENT_ANSWERED":
      return {
        text: consentAnswerPhraseOf(entry),
        detail: details.via === "page"
          ? candidatesWording.text("candidateActivity.onTheConsentPage")
          : candidatesWording.text("candidateActivity.recordedByHand"),
      };
    case "CONSENT_EXPIRED":
      return {
        text: say("candidateActivity.consentExpired", { purpose: details.purpose ?? "" }),
        detail: candidatesWording.text("candidateActivity.nothingElseChanged"),
      };
    case "PRIVACY_REQUEST_RECEIVED":
      return {
        text: details.kind === "deletion" ? say("candidateActivity.askedForDeletion") : say("candidateActivity.askedForCopy"),
        detail: candidatesWording.text("candidateActivity.fromTheirPrivacyPage"),
      };
    case "OUTREACH_ENROLLED":
      return {
        text: details.sequence
          ? say("candidateActivity.addedToSequenceOn", { sequence: details.sequence })
          : say("candidateActivity.addedToASequenceOn"),
        detail: null,
      };
    case "EMAIL_SENT":
      return {
        text: say("candidateActivity.emailedOn"),
        detail: [details.sequence, details.step ? candidatesWording.text("candidateActivity.stepNumber", { step: details.step }) : null]
          .filter(Boolean)
          .join(", ") || null,
      };
    case "EMAIL_REPLIED":
      return {
        text: details.sequence ? say("candidateActivity.repliedToSequenceOn", { sequence: details.sequence }) : say("candidateActivity.repliedOn"),
        detail: null,
      };
    case "OUTREACH_STOPPED":
      return {
        text: details.sequence
          ? say("candidateActivity.stoppedSequenceOn", { sequence: details.sequence })
          : say("candidateActivity.stoppedASequenceOn"),
        detail: details.reason ? (STOP_REASONS[details.reason] ?? null) : null,
      };
    case "MEETING_BOOKED":
      return {
        text: isBookedThroughLink(entry) ? say("candidateActivity.bookedThroughLinkOn") : say("candidateActivity.bookedCallOn"),
        detail: details.startsAt ? callTimeOf(details.startsAt) : null,
      };
    case "MEETING_RESCHEDULED":
      return {
        text: say("candidateActivity.movedCallOn"),
        detail: details.startsAt
          ? [details.previousStartsAt ? callTimeOf(details.previousStartsAt) : null, callTimeOf(details.startsAt)]
              .filter(Boolean)
              .join(" → ")
          : null,
      };
    case "MEETING_CANCELLED":
      return { text: say("candidateActivity.cancelledCallOn"), detail: details.startsAt ? callTimeOf(details.startsAt) : null };
    case "DOCUMENT_ADDED":
      return { text: say("candidateActivity.uploadedDocument", { category: details.category ?? "OTHER" }), detail: details.document ?? null };
    case "DOCUMENT_VERSION_ADDED":
      return {
        text: say("candidateActivity.uploadedVersion", { category: details.category ?? "OTHER", version: details.version ?? "?" }),
        detail: details.document ?? null,
      };
    case "DOCUMENT_VERSION_REMOVED":
      return {
        text: say("candidateActivity.deletedVersion", { category: details.category ?? "OTHER", version: details.version ?? "?" }),
        detail: details.document ?? null,
      };
    case "DOCUMENT_REMOVED":
      return { text: say("candidateActivity.deletedDocument", { category: details.category ?? "OTHER" }), detail: null };
  }
  // A kind a newer server writes still has to draw: a line with no phrase once blanked the whole page.
  return { text: say("candidateActivity.updated"), detail: null };
}

function isBookedThroughLink(entry: PersonTimelineEntry): boolean {
  return entry.kind === "MEETING_BOOKED" && String(entry.details.viaLink) === "true";
}

/** "Thu 2 Oct, 14:00", in the person's zone. */
function callTimeOf(isoInstant: string): string | null {
  return formatWeekdayDateTime(isoInstant);
}

/** A reply, or a call booked through the link, is the executive's own act; a stop nobody pressed is Uncava's. */
function actorNameOf(entry: PersonTimelineEntry): string {
  if (entry.kind === "EMAIL_REPLIED" || isBookedThroughLink(entry)) {
    return entry.personName ?? candidatesWording.text("candidateActivity.actorThey");
  }
  if (entry.kind === "OUTREACH_STOPPED" && entry.actorName === null) return "Uncava";
  return entry.actorName ?? candidatesWording.text("candidateActivity.actorSomeone");
}



/**
 * A person's latest line as the Candidates grid's Last activity cell reads it: what was done, without
 * the actor, sentence-cased; and who did it, when — "Today 10:12" or "22 Sep".
 */
export function lastActivityOf(entry: PersonTimelineEntry, now: Date = new Date()): { text: string; meta: string } {
  const { text } = phraseOf(entry, null, null);
  return {
    text: sentenceStart(text),
    meta: candidatesWording.text("candidateActivity.actorAndWhen", {
      actor: entry.actorName ?? candidatesWording.text("candidateActivity.actorSomeone"),
      when: shortWhen(entry.occurredAt, now),
    }),
  };
}

export function shortWhen(isoInstant: string, now: Date = new Date()): string {
  const at = new Date(isoInstant);
  if (Number.isNaN(at.getTime())) return "—";
  const day = dayKeyOf(at);
  const today = dayKeyOf(now);
  if (day === today) return candidatesWording.text("candidateActivity.todayAt", { time: formatInstantTime(at) ?? "" });
  return day.slice(0, 4) === today.slice(0, 4) ? (formatShortDate(at) ?? "—") : formatDate(at);
}


/** The label the line was written with; an older line carries only one of the seven built-in keys. */
export function statusLabel(value: string | undefined, snapshot: string | undefined): string {
  if (snapshot) return snapshot;
  return value ? statusLabelOf(value) : "—";
}

function vendorOf(value: string | undefined): string | null {
  return value ? (VENDORS[value] ?? null) : null;
}

/** A Companies stage as the sub-nav names it; an unknown token as written. */
export function triageStageLabel(status: string | undefined): string {
  return TRIAGE_STAGES.find((stage) => stage.status === status)?.label ?? status ?? candidatesWording.text("candidateActivity.anotherStage");
}

const CONSENT_PURPOSES: Record<string, string> = {
  get keep_on_file() { return candidatesWording.text("candidateActivity.keepingDetailsOnFile"); },
  get share_with_client() { return candidatesWording.text("candidateActivity.sharingProfileWithClient"); },
  get marketing() { return candidatesWording.text("candidateActivity.careerAndMarketUpdates"); },
};

/** A consent purpose token as a timeline line names it. */
export function consentPurposePhrase(purpose: string | undefined): string {
  return CONSENT_PURPOSES[purpose ?? ""] ?? candidatesWording.text("candidateActivity.consentPurpose");
}


/** A logged call's or message's outcome before its words: "No answer · Rang twice". */
function noteDetailOf(excerpt: string | null | undefined, outcome: string | null | undefined): string | null {
  const said = noteOutcomeOf(outcome);
  return [said ? outcomeLabel(said) : null, excerpt?.trim() || null].filter(Boolean).join(" · ") || null;
}
