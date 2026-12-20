import { formatTimeAgo } from "../../../lib/format";
import type { ApproachKind, ApproachPosition, ApproachTouch, RecentApproach } from "../api/types";
import { candidatesWording } from "../wording";

/** One thing a screen says, and the position it opens when the reader may open it. */
export interface ApproachLine {
  text: string;
  href: string | null;
}

type ByWho = { by: "you" | "former" | "other"; who: string };

const LOGGED: Partial<Record<ApproachKind, (values: ByWho) => string>> = {
  CALL_LOGGED: (values) => candidatesWording.text("recentApproach.loggedACall", values),
  LINKEDIN_LOGGED: (values) => candidatesWording.text("recentApproach.loggedALinkedInMessage", values),
  WHATSAPP_LOGGED: (values) => candidatesWording.text("recentApproach.loggedAWhatsAppMessage", values),
  MEETING_LOGGED: (values) => candidatesWording.text("recentApproach.loggedAMeeting", values),
  EMAIL_LOGGED: (values) => candidatesWording.text("recentApproach.loggedAnEmail", values),
};

function whenOf(at: string, now: Date): string {
  return new Date(at).getTime() > now.getTime() ? candidatesWording.text("recentApproach.scheduled") : formatTimeAgo(at, now);
}

/** A logged call or WhatsApp message says how it went: "called (left voicemail)", not "logged a call". */
function whatOf(touch: ApproachTouch): string {
  const values: ByWho = { by: touch.byYou ? "you" : "other", who: touch.byName ?? candidatesWording.text("common.aFormerMember") };
  switch (touch.kind) {
    case "REPLIED":
      return candidatesWording.text("recentApproach.repliedTo", values);
    case "WHATSAPP_REPLIED":
      return candidatesWording.text("recentApproach.repliedOnWhatsApp", values);
    case "IN_SEQUENCE":
      return candidatesWording.text("recentApproach.inSequence", values);
    case "EMAILED":
      return candidatesWording.text("recentApproach.emailed", values);
    default:
      // A logged call says how it went: "called (left voicemail)", not "logged a call".
      if (touch.kind === "CALL_LOGGED" && touch.outcome) {
        return candidatesWording.text("recentApproach.called", { ...values, outcome: touch.outcome });
      }
      if (touch.kind === "WHATSAPP_LOGGED" && touch.outcome === "sent") {
        return candidatesWording.text("recentApproach.sentAWhatsAppMessage", values);
      }
      return LOGGED[touch.kind]?.(values) ?? candidatesWording.text("recentApproach.approached", values);
  }
}

function hrefOf(projectId: string | null): string | null {
  return projectId ? `/projects/${projectId}` : null;
}

/** "Sara Al-Mansour emailed · 12 days ago · Head of Credit Risk": who, how, when, where. Never the words. */
export function touchLine(touch: ApproachTouch, now: Date = new Date()): ApproachLine {
  const where = touch.samePosition
    ? candidatesWording.text("common.thisPosition")
    : touch.positionHidden
      ? candidatesWording.text("recentApproach.anotherPosition")
      : touch.positionTitle;
  return {
    text: [whatOf(touch), whenOf(touch.at, now), where].filter(Boolean).join(" · "),
    href: touch.samePosition ? null : hrefOf(touch.projectId),
  };
}

/** A position the reader cannot open is "another position" and its stage, nothing more. */
export function positionLine(position: ApproachPosition): ApproachLine {
  if (!position.visible) {
    const text = position.inProcess
      ? candidatesWording.text("recentApproach.inProcessOnAnotherPosition", { stageLabel: position.stageLabel })
      : candidatesWording.text("recentApproach.outOfProcessOnAnother");
    return { text, href: null };
  }
  const title = position.positionTitle;
  const href = hrefOf(position.projectId);
  const { statusLabel } = position;
  if (position.placed) {
    return {
      text: title
        ? candidatesWording.text("recentApproach.placedOnTitle", { title })
        : candidatesWording.text("recentApproach.placedOnAnotherPosition"),
      href,
    };
  }
  if (!position.inProcess) {
    return {
      text: title
        ? candidatesWording.text("recentApproach.statusLabelOnTitle", { statusLabel, title })
        : candidatesWording.text("recentApproach.statusOnAnotherPosition", { statusLabel }),
      href,
    };
  }
  const name = position.addedByName;
  const text = title
    ? name
      ? candidatesWording.text("recentApproach.inProcessOnTitleAddedBy", { title, statusLabel, name })
      : candidatesWording.text("recentApproach.inProcessOnTitleStatusLabel", { title, statusLabel })
    : name
      ? candidatesWording.text("recentApproach.inProcessOnAnotherPositionAddedBy", { statusLabel, name })
      : candidatesWording.text("recentApproach.inProcessOnAnotherPositionStatus", { statusLabel });
  return { text, href };
}

/** Every line a screen says, loudest first: a reply, the window's touches, in process elsewhere, then the quiet ones. */
export function approachLines(approach: RecentApproach, now: Date = new Date()): ApproachLine[] {
  const recent = approach.touches.map((touch) => touchLine(touch, now));
  const inProcess = approach.elsewhere.filter((position) => position.inProcess).map(positionLine);
  const outOfProcess = approach.elsewhere.filter((position) => !position.inProcess).map(positionLine);
  const older = approach.lastApproach ? [touchLine(approach.lastApproach, now)] : [];
  return [
    ...recent,
    ...inProcess,
    ...older.map((line) => ({ ...line, text: candidatesWording.text("recentApproach.lastApproached", { approach: line.text }) })),
    ...outOfProcess,
  ];
}

/** Whether a screen should say anything at all. */
export function hasApproach(approach: RecentApproach | null | undefined): approach is RecentApproach {
  return !!approach && approach.tier !== "NONE";
}

/** Amber: going ahead asks first, and a bulk list leaves the person unticked. */
export function isCaution(approach: RecentApproach | null | undefined): approach is RecentApproach {
  return approach?.tier === "CAUTION";
}

/**
 * What was confirmed: who, how and where, never when. A new teammate, kind or position asks again; a poll, or a
 * scheduled email going out, does not.
 */
export function approachKeyOf(approach: RecentApproach | null | undefined): string | null {
  if (!isCaution(approach)) return null;
  const touches = approach.touches.map(
    (touch) => `${touch.kind}:${touch.byUserId}:${touch.projectId ?? (touch.positionHidden ? "elsewhere" : "none")}`,
  );
  const positions = approach.elsewhere
    .filter((position) => position.inProcess)
    .map((position) => `${position.projectId ?? position.stageLabel}:${position.placed}`);
  return [...new Set([...touches, ...positions])].sort().join("|");
}
