import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { buttonClassName, LinesSkeleton, SegmentedControl } from "../../../components/ui";
import { cn } from "../../../lib/cn";
import { formatInstantTime, formatShortDate } from "../../../lib/datetime/format";
import { dayKeyOf, daysBetween } from "../../../lib/datetime/zone";
import { formatTimeAgoShort } from "../../../lib/format";
import type { ConversationScope } from "../../outreach/api/conversationApi";
import { taskKindOf } from "../../tasks/lib/taskKinds";
import type { AttentionLine, AttentionReason } from "../lib/needsYou";
import { recordPath } from "../lib/taskPath";
import { CardEmpty, CardNudge, CountBadge, HomeCard } from "./HomeCard";
import { homeWording } from "../wording";

/** Why replies may be missing from the list: no mailbox connected, or one that needs connecting again. */
export type MailboxGap = "missing" | "broken" | null;

const VISIBLE = 6;

const TONE: Record<AttentionReason, string> = {
  overdue: "bg-u-signal-tint text-u-signal",
  reply: "bg-u-accent-tint text-u-accent",
  delivery: "bg-u-offlimits-tint text-u-offlimits",
  today: "bg-u-raised text-u-text2",
  later: "bg-u-raised text-u-text2",
};

/**
 * Needs your attention: replies, delivery problems and every task owed, in one list ordered by how pressing each is.
 * The first line's action is the page's primary one.
 */
export function NeedsAttention({
  lines,
  comingUp,
  moreOutreach,
  moreTasks,
  clientOf,
  myUserId,
  pending,
  refused,
  scope,
  onScopeChange,
  showScope,
  mailboxGap,
  onAnyPosition,
  now,
}: {
  lines: AttentionLine[];
  /** Tasks not due yet, left to My tasks and only counted here. */
  comingUp: number;
  /** More outreach rows wait than the server sent. */
  moreOutreach: boolean;
  /** More of the caller's tasks are due than one read holds. */
  moreTasks: boolean;
  clientOf: (projectId: string) => string | undefined;
  myUserId: string | undefined;
  pending: boolean;
  refused: boolean;
  scope: ConversationScope;
  onScopeChange: (scope: ConversationScope) => void;
  showScope: boolean;
  mailboxGap: MailboxGap;
  /** Whether the caller holds a seat on any live position: with none, nothing can be owed yet. */
  onAnyPosition: boolean;
  now: Date;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? lines : lines.slice(0, VISIBLE);
  const hidden = lines.length - shown.length;
  const count = `${lines.length}${moreOutreach || moreTasks ? "+" : ""}`;

  return (
    <HomeCard
      title={homeWording.text("needsAttention.needsYourAttention")}
      badge={!pending && !refused && lines.length > 0 ? <CountBadge count={count} /> : undefined}
      subtitle={homeWording.text("needsAttention.mostUrgentFirst")}
      aside={
        showScope ? (
          <SegmentedControl
            label={homeWording.text("needsAttention.whoseItems")}
            value={scope}
            onChange={onScopeChange}
            options={[
              { value: "mine", label: homeWording.text("needsAttention.mine") },
              { value: "team", label: homeWording.text("needsAttention.team") },
            ]}
          />
        ) : undefined
      }
      footer={
        refused || pending || lines.length === 0 ? undefined : (
        <>
          <span className="text-u-text3">
            {scope === "team"
              ? homeWording.text("needsAttention.youreSeeingYourActionsAnd")
              : homeWording.text("needsAttention.youreSeeingActionsAssignedTo")}
          </span>
          {moreOutreach && <span className="text-u-text3">
            {homeWording.text("needsAttention.moreWaitOnEachPositions")}
          </span>}
          {moreTasks && !moreOutreach && <span className="text-u-text3">
            {homeWording.text("needsAttention.moreAreOnMyTasks")}
          </span>}
          {(expanded || hidden > 0) && (
            <button type="button" onClick={() => setExpanded(!expanded)} className="font-medium text-u-accent hover:underline">
              {expanded ? homeWording.text("needsAttention.showFewer") : homeWording.text("needsAttention.showMore", { hidden })}
            </button>
          )}
          <span className="ml-auto flex items-center gap-3">
            {comingUp > 0 && <span className="text-u-text3">
              {homeWording.text("needsAttention.comingUpComingUp", {
                comingUp,
              })}
            </span>}
            <Link to="/tasks" className="font-medium text-u-accent hover:underline">
              {homeWording.text("needsAttention.allMyTasks")}
            </Link>
          </span>
        </>
        )
      }
    >
      {!pending && mailboxGap && (
        <CardNudge
          icon={ICONS.mail}
          action={
            <Link to="/settings/integrations" className="font-medium text-u-accent hover:underline">
              {mailboxGap === "missing" ? homeWording.text("common.connectMailbox") : homeWording.text("needsAttention.reconnect")}
            </Link>
          }
        >
          {mailboxGap === "missing"
            ? homeWording.text("needsAttention.connectYourMailboxToSee")
            : homeWording.text("needsAttention.yourMailboxNeedsReconnectingSo")}
        </CardNudge>
      )}
      {pending ? (
        <div className="px-5 pb-4">
          <LinesSkeleton lines={4} />
        </div>
      ) : refused ? (
        <CardEmpty
          icon={ICONS.lock}
          title={homeWording.text("needsAttention.couldntLoadWhatNeedsYouTitle")}
          body={homeWording.text("needsAttention.reloadThePageYourTasks")}
        />
      ) : lines.length === 0 ? (
        scope === "team" ? (
          <CardEmpty
            icon={ICONS.check}
            title={homeWording.text("needsAttention.nothingWaitsOnYourTeamTitle")}
            body={homeWording.text("needsAttention.repliesAndTasksOnThe")}
          />
        ) : onAnyPosition ? (
          <CardEmpty
            icon={ICONS.check}
            title={homeWording.text("needsAttention.youreAllCaughtUpTitle")}
            body={
              comingUp > 0
                ? comingUp === 1
                  ? homeWording.text("needsAttention.nothingIsDueTodayOneTask")
                  : homeWording.text("needsAttention.nothingIsDueTodayTasks", { comingUp })
                : homeWording.text("needsAttention.repliesFollowUpsAndTasks")
            }
            action={
              <Link to="/tasks" className={buttonClassName("secondary", "px-3 py-1.5 text-note")}>
                {homeWording.text("needsAttention.openMyTasks")}
              </Link>
            }
          />
        ) : (
          <CardEmpty
            icon={ICONS.checklist}
            title={homeWording.text("needsAttention.nothingNeedsYouYetTitle")}
            body={homeWording.text("needsAttention.onceYoureOnAPosition")}
          />
        )
      ) : (
        <ul aria-label={homeWording.text("needsAttention.needsYourAttention")}>
          {shown.map((line, index) => (
            <AttentionRow
              key={line.key}
              line={line}
              primary={index === 0}
              clientName={clientOf(line.projectId)}
              scope={scope}
              showAssignee={scope === "team" && line.assignee !== null && line.assignee.userId !== myUserId}
              now={now}
            />
          ))}
        </ul>
      )}
    </HomeCard>
  );
}

function AttentionRow({
  line,
  primary,
  clientName,
  scope,
  showAssignee,
  now,
}: {
  line: AttentionLine;
  primary: boolean;
  clientName: string | undefined;
  scope: ConversationScope;
  showAssignee: boolean;
  now: Date;
}) {
  const wordedFromPerson = line.taskTitle === null;
  const where = [wordedFromPerson ? null : line.personName, line.positionTitle, clientName, showAssignee ? line.assignee?.fullName : null]
    .filter(Boolean)
    .join(" · ");
  const conversation = `/projects/${line.projectId}/outreach?view=needs&who=${scope}&candidate=${line.candidateId}`;
  const to = line.group ? conversation : recordPath(line.projectId, line.candidateId, line.personId);
  const title = titleOf(line);
  const chip = chipOf(line, now);

  return (
    <li className="relative grid grid-cols-[32px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-t border-u-border px-5 py-3 transition-colors first:border-t-0 hover:bg-u-raised sm:grid-cols-[32px_minmax(0,1fr)_auto_auto]">
      <span aria-hidden="true" className={cn("grid size-8 place-items-center rounded-u-chip", TONE[line.reason])}>
        <Icon d={iconOf(line)} size={15} />
      </span>
      <span className="min-w-0">
        <Link
          to={recordPath(line.projectId, line.candidateId, line.personId, line.group ? "outreach" : undefined)}
          className="line-clamp-2 text-body font-medium text-u-text after:absolute after:inset-0 after:content-[''] sm:line-clamp-none sm:block sm:truncate"
        >
          {title}
        </Link>
        {where && <span className="block truncate text-meta text-u-text3">{where}</span>}
      </span>
      <div className="col-start-2 flex items-center gap-2 sm:contents">
        {chip ? (
          <span
            className={cn(
              "whitespace-nowrap rounded-u-control px-2 py-0.5 font-mono text-meta font-medium sm:justify-self-end",
              TONE[line.reason],
            )}
          >
            {chip}
          </span>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Link
          to={to}
          aria-label={`${actionOf(line)}: ${title}`}
          className={buttonClassName(primary ? "primary" : "secondary", "relative z-10 ml-auto px-3 py-1.5 text-note sm:ml-0")}
        >
          {actionOf(line)}
          <Icon d={ICONS.arrowRight} size={13} />
        </Link>
      </div>
    </li>
  );
}

function titleOf(line: AttentionLine): string {
  if (line.taskTitle) return line.taskTitle;
  if (line.reason === "reply") return homeWording.text("needsAttention.personNameRepliedToYourOutreach", { personName: line.personName });
  if (line.reason === "delivery") return homeWording.text("needsAttention.outreachToPersonNameHitA", { personName: line.personName });
  if (line.group === "FOLLOW_UP") return homeWording.text("needsAttention.followUpWithPersonName", { personName: line.personName });
  return homeWording.text("needsAttention.getReadyToEmailPersonName", { personName: line.personName });
}

function iconOf(line: AttentionLine): string {
  if (line.reason === "reply") return ICONS.reply;
  if (line.reason === "delivery") return ICONS.warning;
  if (line.reason === "overdue") return ICONS.clock;
  if (line.taskKind) return taskKindOf(line.taskKind).icon;
  return ICONS.mail;
}

function actionOf(line: AttentionLine): string {
  if (line.reason === "reply") return homeWording.text("needsAttention.actionReply");
  if (line.reason === "delivery") return homeWording.text("needsAttention.actionResolve");
  if (line.taskKind === "follow_up" || line.group === "FOLLOW_UP") return homeWording.text("needsAttention.actionFollowUp");
  if (line.taskKind === "call") return homeWording.text("needsAttention.actionCall");
  return homeWording.text("needsAttention.actionOpen");
}

function chipOf(line: AttentionLine, now: Date): string | null {
  if (line.reason === "delivery") return homeWording.text("needsAttention.deliveryProblem");
  if (!line.at) return null;
  const at = new Date(line.at);
  if (line.reason === "reply") return formatTimeAgoShort(line.at, now);
  const days = daysBetween(dayKeyOf(at), dayKeyOf(now));
  if (line.reason === "overdue") return homeWording.text("needsAttention.overdueChip", { days: Math.max(0, days) });
  if (line.reason === "today") return homeWording.text("needsAttention.dueChip", { when: "today", time: formatInstantTime(at) ?? "", date: "" });
  return homeWording.text("needsAttention.dueChip", { when: days === -1 ? "tomorrow" : "date", time: "", date: formatShortDate(at) ?? "" });
}
