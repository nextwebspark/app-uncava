import { type ReactNode, useEffect, useState } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Popover } from "../../../components/ui/Popover";
import { cn } from "../../../lib/cn";
import { countOf, formatInstantDateTime } from "../../../lib/format";
import type { NotetakerRecording } from "../api/notetakerApi";
import { elapsedSince } from "../lib/copilotWords";
import { callMarkOf, failureWordsOf } from "../lib/notetakerChip";
import { useNotetakerActions } from "../lib/useNotetakerActions";
import { outreachWording } from "../wording";

/**
 * A call's ⋯, the one place its Notetaker shows on the row: a dot while it records or something waits for the
 * consultant, and inside, where the call has got to, its Notetaker & questions, what came of it once the notes are
 * filed — the changes, the transcript, Try again — then moving or cancelling it where it is the consultant's to change.
 * A call with none of these has no ⋯.
 */
export function CallMenu({
  projectId,
  candidateId,
  firstName,
  recording,
  options,
  onShowTranscript,
  onShowChanges,
  onOpenCopilot,
  onReschedule,
  onLogNotes,
  onCancel,
  quiet = false,
}: {
  projectId: string;
  candidateId: string;
  firstName: string;
  /** The call's latest bot, where one was ever sent. */
  recording: NotetakerRecording | null;
  /**
   * The call's panel, or the Interview plan where no Notetaker is offered: on a call still to come, or one past its
   * booked end that the Notetaker has not left.
   */
  options?: { label: string; icon: string; onSelect: () => void };
  onShowTranscript: (recordingId: string) => void;
  /** Opens what the transcript changes on the record: the review while changes wait, what was done after. */
  onShowChanges: (recordingId: string) => void;
  /** Opens the live copilot's window; called straight from the click, which the window needs. */
  onOpenCopilot: (recordingId: string) => void;
  onReschedule?: () => void;
  /** A call that has happened: notes written up by hand, with or without the Notetaker's. */
  onLogNotes?: () => void;
  onCancel?: () => void;
  /** A past call's ⋯: no frame until hovered or open, so a list where only some calls have one stays even. */
  quiet?: boolean;
}) {
  const actions = useNotetakerActions(projectId, candidateId, firstName);
  const bot = recording?.status === "CANCELLED" ? null : recording;
  const changes = bot?.status === "DONE" ? changesStepOf(bot) : null;
  const offersTranscript = bot?.status === "DONE" && bot.hasTranscript;
  const offersRetry = bot?.status === "FAILED" && bot.retryable;
  const offersRecording = bot?.mayDownloadRecording === true && bot.recordingAvailableUntil !== null;
  const offersCopilot =
    bot?.liveCopilot === true && (bot.status === "PROCESSING" || (bot.status === "RECORDING" && bot.endRequested));
  const hasCallItems = Boolean(
    options || changes?.action || offersTranscript || offersRecording || offersRetry || offersCopilot || onLogNotes,
  );
  const hasChangeItems = Boolean(onReschedule || onCancel);
  if (!bot && !hasCallItems && !hasChangeItems) return null;
  const mark = callMarkOf(bot);

  return (
    <Popover
      label={mark ? outreachWording.text("callMenu.callOptionsWords", { words: mark.words }) : outreachWording.text("callMenu.callOptions")}
      title={outreachWording.text("callMenu.callOptions")}
      align="right"
      placement="auto"
      width={240}
      hasPopup="menu"
      triggerClassName={cn(
        ICON_ACTION,
        "hover:bg-u-raised hover:text-u-text",
        quiet && "border-transparent hover:border-u-border aria-expanded:border-u-border aria-expanded:bg-u-raised",
      )}
      trigger={() => (
        <>
          <Icon d={ICONS.more} size={14} />
          {mark && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute -right-1 -top-1 size-2 rounded-full ring-2 ring-u-surface",
                mark.tone === "recording" ? "animate-pulse bg-u-offlimits" : "bg-u-accent",
              )}
            />
          )}
        </>
      )}
    >
      {(close) => {
        const choose = (action: () => void) => () => {
          close();
          action();
        };
        return (
          <>
            {bot && <CallState recording={bot} changesWords={changes?.words ?? null} />}
            {(hasCallItems || hasChangeItems) && (
              <div role="menu" aria-label={outreachWording.text("callMenu.callOptions")} className="flex flex-col">
                {options && (
                  <MenuItem icon={options.icon} onSelect={choose(options.onSelect)}>
                    {options.label}
                  </MenuItem>
                )}
                {bot && changes?.action && (
                  <MenuItem icon={ICONS.sparkle} onSelect={choose(() => onShowChanges(bot.id))}>
                    {changes.action === "review"
                      ? outreachWording.text("callMenu.reviewCount", { count: countOf(bot.pendingSuggestions, "change") })
                      : changes.action === "view"
                        ? outreachWording.text("common.changesFromTheCall")
                        : outreachWording.text("callMenu.suggestChanges")}
                  </MenuItem>
                )}
                {bot && offersTranscript && (
                  <MenuItem icon={ICONS.fileText} onSelect={choose(() => onShowTranscript(bot.id))}>
                    {outreachWording.text("callMenu.transcript")}
                  </MenuItem>
                )}
                {bot && offersRecording && (
                  <MenuItem
                    icon={ICONS.video}
                    note={outreachWording.text("callMenu.availableUntil", { when: formatInstantDateTime(bot.recordingAvailableUntil) ?? "" })}
                    onSelect={choose(() => actions.downloadRecording.mutate(bot))}
                  >
                    {outreachWording.text("callMenu.recording")}
                  </MenuItem>
                )}
                {bot && offersRetry && (
                  <MenuItem icon={ICONS.pencil} onSelect={choose(() => actions.retry.mutate(bot.id))}>
                    {outreachWording.text("common.tryAgain")}
                  </MenuItem>
                )}
                {bot && offersCopilot && (
                  <MenuItem icon={ICONS.externalLink} onSelect={choose(() => onOpenCopilot(bot.id))}>
                    {outreachWording.text("common.openCopilot")}
                  </MenuItem>
                )}
                {onLogNotes && (
                  <MenuItem icon={ICONS.pencil} onSelect={choose(onLogNotes)}>
                    {outreachWording.text("callMenu.logMeetingNotes")}
                  </MenuItem>
                )}
                {hasCallItems && hasChangeItems && <div role="separator" className="my-1 h-px bg-u-border" />}
                {onReschedule && (
                  <MenuItem icon={ICONS.reschedule} onSelect={choose(onReschedule)}>
                    {outreachWording.text("callMenu.reschedule")}
                  </MenuItem>
                )}
                {onCancel && (
                  <MenuItem icon={ICONS.trash} tone="danger" onSelect={choose(onCancel)}>
                    {outreachWording.text("common.cancelCall")}
                  </MenuItem>
                )}
              </div>
            )}
          </>
        );
      }}
    </Popover>
  );
}

/** Where the call has got to, in the words the menu opens on. */
function CallState({ recording, changesWords }: { recording: NotetakerRecording; changesWords: string | null }) {
  switch (recording.status) {
    case "SCHEDULED":
    case "JOINING":
      // A bot sent at once is SCHEDULED with no join time until Recall reports it joining.
      if (recording.status === "SCHEDULED" && recording.joinAt !== null) {
        return (
          <MenuHead icon={<Icon d={ICONS.mic} size={13} className="text-u-accent" />}>
            {outreachWording.text("callMenu.notetakerJoinsAtStart")}
            <Dim parts={[recording.liveCopilot ? outreachWording.text("callMenu.liveCopilot") : null]} />
          </MenuHead>
        );
      }
      return (
        <MenuHead icon={<Turning />}>
          {outreachWording.text("callMenu.notetakerJoining")}
          <Dim parts={[outreachWording.text("callMenu.letItInFromTheLobby")]} />
        </MenuHead>
      );
    case "RECORDING":
      if (recording.endRequested) {
        return (
          <MenuHead icon={<Turning />}>
            {outreachWording.text("callMenu.ending")}
            <Dim parts={[outreachWording.text("callMenu.notesFollowShortly")]} />
          </MenuHead>
        );
      }
      return (
        <MenuHead icon={<span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-u-offlimits" />}>
          {outreachWording.text("callMenu.recording")} <ElapsedClock since={recording.recordingStartedAt ?? recording.startsAt} />
        </MenuHead>
      );
    case "PROCESSING":
      return <MenuHead icon={<Turning />}>{outreachWording.text("callMenu.writingNotes")}</MenuHead>;
    case "DONE":
      return (
        <MenuHead icon={<Icon d={ICONS.checkCircle} size={13} className="text-u-direct" />}>
          {outreachWording.text("callMenu.notesFiled")}
          <Dim parts={[changesWords]} />
        </MenuHead>
      );
    case "FAILED":
      return (
        <MenuHead icon={<Icon d={ICONS.warning} size={13} className="text-u-signal" />}>
          {recording.recordingStartedAt !== null || recording.retryable ? outreachWording.text("callMenu.noNotes") : outreachWording.text("callMenu.notRecorded")}
          <Dim parts={[failureWordsOf(recording.failureReason)]} />
        </MenuHead>
      );
    case "CANCELLED":
      return null;
  }
}

type ChangesAction = "review" | "view" | "ask" | null;

/** Where the call's changes have got to once its notes are filed, and the one thing left to do about them. */
function changesStepOf(recording: NotetakerRecording): { words: string | null; action: ChangesAction } {
  if (recording.suggesting) return { words: outreachWording.text("callMenu.findingChanges"), action: null };
  if (!recording.suggestionsAsked) return { words: null, action: recording.hasTranscript ? "ask" : null };
  if (recording.pendingSuggestions > 0) {
    return { words: outreachWording.text("callMenu.changesToReview", { count: recording.pendingSuggestions }), action: "review" };
  }
  if (recording.foundSuggestions === 0) return { words: outreachWording.text("callMenu.noChangesFound"), action: null };
  return {
    words: recording.appliedSuggestions > 0
      ? outreachWording.text("callMenu.changesApplied", { count: recording.appliedSuggestions })
      : outreachWording.text("callMenu.noChangesApplied"),
    action: "view",
  };
}

function MenuHead({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="mb-1 flex items-start gap-2 border-b border-u-border px-2 pb-2 pt-1 text-note text-u-text2 last:mb-0 last:border-b-0 last:pb-1">
      <span className="grid h-[1lh] w-3.5 flex-none place-items-center">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Dim({ parts }: { parts: (string | null)[] }) {
  const shown = parts.filter((part): part is string => part !== null);
  if (shown.length === 0) return null;
  return (
    <>
      {" "}
      <span className="text-u-text3">· {shown.join(" · ")}</span>
    </>
  );
}

function Turning() {
  return (
    <span
      aria-hidden="true"
      className="size-3 flex-none animate-spin rounded-full border-2 border-u-accent-ring border-t-u-accent"
    />
  );
}

/** How long the call has been recorded, ticking each second as the copilot's window does. */
function ElapsedClock({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="font-mono tabular-nums text-u-text3">{elapsedSince(since, now)}</span>;
}

function MenuItem({
  icon,
  tone,
  note,
  onSelect,
  children,
}: {
  icon: string;
  tone?: "danger";
  note?: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-u-control px-2 py-1.5 text-start text-note hover:bg-u-raised",
        tone === "danger" ? "text-u-offlimits" : "text-u-text",
      )}
    >
      <Icon d={icon} size={13} className="flex-none opacity-80" />
      {note ? (
        <span className="flex flex-col">
          {children}
          <span className="text-meta text-u-text3">{note}</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
}

const ICON_ACTION =
  "relative grid size-[26px] place-items-center rounded-u-control border border-u-border text-u-text3 transition-colors focus-visible:outline-2 focus-visible:outline-u-accent";
