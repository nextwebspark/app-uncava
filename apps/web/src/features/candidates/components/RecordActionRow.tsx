import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, buttonClassName } from "../../../components/ui";
import { ActionMenu, MenuItem, MenuSeparator } from "../../../components/ui/ActionMenu";
import { Popover } from "../../../components/ui/Popover";
import { cn } from "../../../lib/cn";
import type { PersonNoteKind } from "../api/types";
import { NoteKindMark } from "./NoteKindMark";
import { candidatesWording } from "../wording";

type LoggedKind = Extract<PersonNoteKind, "call" | "meeting" | "linkedin" | "whatsapp">;

const LOGS: readonly { kind: LoggedKind; label: string }[] = [
  { kind: "call", get label() { return candidatesWording.text("recordActionRow.logCall"); } },
  { kind: "meeting", get label() { return candidatesWording.text("recordActionRow.logMeeting"); } },
  { kind: "linkedin", get label() { return candidatesWording.text("recordActionRow.logLinkedIn"); } },
  { kind: "whatsapp", get label() { return candidatesWording.text("recordActionRow.logWhatsApp"); } },
];

/**
 * The record full page's actions (`PositionExecutiveDrawer.dc.html`, page): what a researcher does most, out of the
 * peek's footer ⋯ and its Outreach tab, one click away. Write email shows why it is held. `rail` stacks them in two
 * lines for the Details rail's fixed foot: the two outreach actions, then the rest.
 */
export function RecordActionRow({
  emailHeldBy,
  onWriteEmail,
  onAddNote,
  onLog,
  onBookCall,
  onAddToSequence,
  sequenceHeldBy,
  onSetNextAction,
  onAddToPosition,
  onRemove,
  layout = "row",
  className,
}: {
  /** Why Write email cannot be pressed (Do not contact, no address); absent when it can. */
  emailHeldBy?: string;
  /** Absent where outreach is not set up. */
  onWriteEmail?: () => void;
  onAddNote: () => void;
  onLog: (kind: LoggedKind) => void;
  onBookCall: () => void;
  /** Absent where outreach is not set up. */
  onAddToSequence?: () => void;
  sequenceHeldBy?: string | null;
  onSetNextAction: () => void;
  /** Absent where the viewer cannot read the person's other positions. */
  onAddToPosition?: () => void;
  onRemove?: () => void;
  layout?: "row" | "rail";
  className?: string;
}) {
  const isRail = layout === "rail";
  const closingThen = (close: () => void, act: () => void) => () => {
    close();
    act();
  };
  return (
    <div
      role="group"
      aria-label={candidatesWording.text("recordActionRow.actions")}
      className={cn(
        isRail ? "grid grid-cols-[1fr_1fr_auto] items-center gap-2" : "mt-3.5 flex flex-wrap items-center gap-2",
        className,
      )}
    >
      {(onWriteEmail || onAddToSequence) && (
        <div className={isRail ? "col-span-3 grid grid-cols-2 gap-2" : "contents"}>
          {onWriteEmail && (
            // A disabled button shows no tooltip, so the reason sits on its wrapper.
            <span title={emailHeldBy} className={isRail ? "only:col-span-2" : undefined}>
              <Button
                size="xs"
                className={cn("whitespace-nowrap", isRail && "w-full")}
                disabled={emailHeldBy !== undefined}
                onClick={onWriteEmail}
              >
                <Icon d={ICONS.mail} size={13} />
                {candidatesWording.text("common.writeEmail")}
              </Button>
            </span>
          )}
          {onAddToSequence && (
            <span title={sequenceHeldBy ?? candidatesWording.text("recordActionRow.addToSequence")} className={isRail ? "only:col-span-2" : undefined}>
              <Button
                variant="secondary"
                size="xs"
                aria-label={candidatesWording.text("recordActionRow.addToSequence")}
                className={cn("whitespace-nowrap", isRail && "w-full")}
                disabled={Boolean(sequenceHeldBy)}
                onClick={onAddToSequence}
              >
                <Icon d={ICONS.outreach} size={13} />
                {candidatesWording.text("recordActionRow.sequence")}
              </Button>
            </span>
          )}
        </div>
      )}
      <Button variant="secondary" size="xs" className={isRail ? "w-full" : undefined} onClick={onAddNote}>
        <Icon d={ICONS.noteBubble} size={13} />
        {candidatesWording.text("common.addNote")}
      </Button>
      <Popover
        label={candidatesWording.text("recordActionRow.log")}
        hasPopup="menu"
        width={200}
        placement="auto"
        triggerClassName={buttonClassName(
          "secondary",
          cn("gap-1.5 py-[6px] text-note aria-expanded:text-u-text", isRail && "w-full"),
        )}
        trigger={() => (
          <>
            <Icon d={ICONS.phoneCall} size={13} />
            {candidatesWording.text("recordActionRow.log")}
            <Icon d={ICONS.chevronDown} size={12} className="text-u-text3" />
          </>
        )}
      >
        {(close) => (
          <div role="menu" aria-label={candidatesWording.text("recordActionRow.log")} className="flex flex-col">
            {LOGS.map(({ kind, label }) => (
              <button
                key={kind}
                type="button"
                role="menuitem"
                onClick={closingThen(close, () => onLog(kind))}
                className="flex w-full items-center gap-2.5 rounded-u-control px-2 py-1.5 text-start text-note text-u-text hover:bg-u-raised"
              >
                {kind === "linkedin" || kind === "whatsapp" ? (
                  <NoteKindMark kind={kind} size={13} />
                ) : (
                  <Icon d={kind === "call" ? ICONS.phoneCall : ICONS.video} size={13} className="opacity-80" />
                )}
                {label}
              </button>
            ))}
          </div>
        )}
      </Popover>
      <ActionMenu label={candidatesWording.text("common.moreActions")} triggerClassName="size-8 border-u-border-strong bg-u-surface text-u-text2">
        {(close) => (
          <>
            <MenuItem icon={ICONS.calendar} onSelect={closingThen(close, onBookCall)}>
              {candidatesWording.text("common.bookAMeeting")}
            </MenuItem>
            <MenuItem icon={ICONS.checklist} onSelect={closingThen(close, onSetNextAction)}>
              {candidatesWording.text("common.setNextAction")}
            </MenuItem>
            {onAddToPosition && (
              <MenuItem icon={ICONS.position} onSelect={closingThen(close, onAddToPosition)}>
                {candidatesWording.text("common.addToPosition")}
              </MenuItem>
            )}
            {onRemove && (
              <>
                <MenuSeparator />
                <MenuItem icon={ICONS.trash} tone="danger" onSelect={closingThen(close, onRemove)}>
                  {candidatesWording.text("common.removeFromMandate")}
                </MenuItem>
              </>
            )}
          </>
        )}
      </ActionMenu>
    </div>
  );
}
