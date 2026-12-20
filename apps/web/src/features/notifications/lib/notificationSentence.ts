import type { ReactNode } from "react";
import { formatDate, formatInstantDateTime, formatInstantTime } from "../../../lib/format";
import type { NotificationResponse } from "../api/types";
import { dayKeyOf } from "../../../lib/datetime";
import { notificationsWording } from "../wording";

export type SubLineTone = "task" | "muted";

type NotificationKey = Parameters<typeof notificationsWording.text>[0];

/**
 * What a bell row says: one text, its names drawn bold through `<b>` and an aside muted through `<muted>`. A note is
 * named by its kind, never quoted: the row is not the note's reader.
 */
export interface NotificationSentence {
  key: NotificationKey;
  values: Record<string, string | number>;
  /** The position it happened on, said after the sentence; null where the sentence names it already. */
  where: string | null;
  sub: { text: string; tone: SubLineTone } | null;
}

export function sentenceOf(notification: NotificationResponse, now: Date = new Date()): NotificationSentence {
  const named = (value: string | null) => (value ? "named" : "none");
  const base = {
    actor: !notification.actor ? "uncava" : notification.actor.fullName ? "named" : "teammate",
    actorName: notification.actor?.fullName ?? "",
    person: named(notification.personName),
    personName: notification.personName ?? "",
    task: named(notification.taskTitle),
    taskTitle: notification.taskTitle ?? "",
    position: named(notification.projectTitle),
    positionTitle: notification.projectTitle ?? "",
    note: notification.note?.kind ?? "none",
  };
  const where = notification.projectTitle;
  const said = (
    key: NotificationKey,
    extra: Record<string, string | number> = {},
    sub: NotificationSentence["sub"] = null,
    at: string | null = where,
  ): NotificationSentence => ({ key, values: { ...base, ...extra }, where: at, sub });
  const muted = (key: NotificationKey, values: Record<string, string | number> = {}): NotificationSentence["sub"] => ({
    text: notificationsWording.text(key, values),
    tone: "muted",
  });
  const onYourTasks = notification.taskId ? taskSubLine(notificationsWording.text("notificationSentence.taskIsOnYourTasks", base)) : null;

  switch (notification.kind) {
    case "task_assigned": {
      const due = formatInstantDateTime(notification.dueAt);
      const from = notification.note != null;
      return said(
        "notificationSentence.taskAssigned",
        {},
        from || due
          ? muted("notificationSentence.assignedSub", { note: base.note, both: from && due ? "yes" : "no", dated: due ? "yes" : "no", due: due ?? "" })
          : null,
      );
    }
    case "task_due_soon":
      return said("notificationSentence.taskDueSoon", dueOf(notification.dueAt, now));
    case "task_overdue": {
      const due = notification.dueAt ? formatInstantDateTime(notification.dueAt) : null;
      return said("notificationSentence.taskOverdue", { dated: due ? "yes" : "no", date: due ?? "" });
    }
    case "mentioned":
      return said("notificationSentence.mentioned");
    case "outreach_replied":
      if (notification.count > 1) {
        return said("notificationSentence.repliesOn", { count: notification.count, ...namesOf(notification.names, notification.count) }, onYourTasks, null);
      }
      return said("notificationSentence.replied", {}, onYourTasks);
    case "outreach_bounced":
      return said("notificationSentence.bounced", {}, onYourTasks);
    case "call_booked": {
      const due = formatInstantDateTime(notification.dueAt);
      return said(
        "notificationSentence.callBooked",
        {},
        notification.taskId
          ? taskSubLine(notificationsWording.text("notificationSentence.debriefIsOnYourTasks", { dated: due ? "yes" : "no", due: due ?? "" }))
          : null,
      );
    }
    case "added_to_team":
      return said("notificationSentence.addedToTeam", {}, null, null);
    case "tasks_moved":
      return said("notificationSentence.tasksMoved", { count: notification.count });
    case "copy_requested":
      return said("notificationSentence.copyRequested", {}, muted("notificationSentence.fromTheirPrivacyPageAnswer"), null);
    case "deletion_requested":
      return said("notificationSentence.deletionRequested", {}, muted("notificationSentence.fromTheirPrivacyPageAnswer"), null);
    case "privacy_request_due": {
      const due = notification.dueAt ? formatDate(notification.dueAt.slice(0, 10)) : null;
      return said(
        "notificationSentence.privacyRequestDue",
        {},
        muted("notificationSentence.privacyRequestDueSub", { dated: due ? "yes" : "no", due: due ?? "" }),
        null,
      );
    }
    case "person_objected":
      return said("notificationSentence.personObjected", {}, muted("notificationSentence.doNotContactSetAnd"), null);
    case "candidate_opted_out":
      return said("notificationSentence.optedOut", {}, muted("notificationSentence.everySequenceStoppedAndDo"), null);
    case "consent_answered":
      return said("notificationSentence.consentAnswered", {}, muted("notificationSentence.fromTheirPrivacyPage"), null);
  }
}

const plain = (chunks: ReactNode[]) => chunks.join("");

/** The sentence as one line of text, its position included: what a screen reader says for the row. */
export function sentenceTextOf(sentence: NotificationSentence): string {
  const body = notificationsWording.rich(sentence.key, sentence.values, { b: plain, muted: plain }).join("");
  return sentence.where ? `${body} · ${sentence.where}` : body;
}

/**
 * A grouped row's people, newest first: two are named and the rest of `count` is counted, so a person who wrote
 * twice is still one name and the total still adds up.
 */
function namesOf(names: readonly string[], count: number): Record<string, string | number> {
  const named = names.slice(0, 2);
  return { shown: named.length, first: named[0] ?? "", second: named[1] ?? "", others: Math.max(0, count - named.length) };
}

function taskSubLine(text: string): NotificationSentence["sub"] {
  return { text, tone: "task" };
}

/** At a time on the day itself, otherwise the whole "15 Oct 2026, 09:00"; "soon" with no due at all. */
function dueOf(dueAt: string | null, now: Date): Record<string, string> {
  if (!dueAt) return { due: "none", time: "", date: "" };
  if (dayKeyOf(new Date(dueAt)) === dayKeyOf(now)) return { due: "today", time: formatInstantTime(dueAt) ?? "", date: "" };
  const date = formatInstantDateTime(dueAt);
  return date ? { due: "date", time: "", date } : { due: "none", time: "", date: "" };
}
