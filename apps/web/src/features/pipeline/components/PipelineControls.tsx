import type { ReactNode } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { cn } from "../../../lib/cn";
import type { ClientHiddenReason } from "../api/types";
import { pipelineWording } from "../wording";

/** Whether a client seat on the position sees this executive: an eye, open or struck through. */
export function VisibilityToggle({ visible, name, onToggle }: { visible: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      aria-label={pipelineWording.text("pipelineControls.visibleToClientName", { name })}
      title={visible ? pipelineWording.text("common.clientVisible") : pipelineWording.text("pipelineControls.internalOnly")}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className="grid size-[22px] flex-none place-items-center rounded-u-control hover:bg-u-border"
    >
      <Icon
        d={visible ? ICONS.eye : ICONS.eyeOff}
        size={14}
        className={cn("flex-none", visible ? "text-u-direct" : "text-u-text3")}
      />
    </button>
  );
}

/**
 * The switch locked off with the reason beside it (`PositionPipeline.dc.html`, #1488): a Declined or a restriction
 * hides someone from the client whatever the team sets. `mark` sits between the switch and the reason.
 */
export function HiddenFromClient({
  reason,
  name,
  clientName,
  why,
  mark,
}: {
  reason: ClientHiddenReason | null;
  name: string;
  clientName: string;
  /** Overrides the reason's own words, as a Declined on record does. */
  why?: string;
  mark?: ReactNode;
}) {
  const title = why ?? (reason ? hiddenTitleOf(reason, clientName) : "");
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={false}
        aria-disabled
        aria-label={pipelineWording.text("pipelineControls.visibleToClientNameTitle", { name, title })}
        title={title}
        onClick={(event) => event.stopPropagation()}
        className="grid size-[22px] flex-none cursor-not-allowed place-items-center rounded-u-control opacity-45"
      >
        <Icon d={ICONS.eyeOff} size={14} className="flex-none text-u-text3" />
      </button>
      {mark}
      <span
        title={title}
        className="min-w-0 truncate rounded-u-control bg-u-offlimits-tint px-1.5 py-0.5 text-eyebrow font-semibold text-u-offlimits"
      >
        {pipelineWording.text("pipelineControls.hiddenFromClientName", { clientName })}
      </span>
    </span>
  );
}

function hiddenTitleOf(reason: ClientHiddenReason, clientName: string): string {
  switch (reason) {
    case "share_declined":
      return pipelineWording.text("pipelineControls.theySaidNoToBeing", { clientName });
    case "share_withdrawn":
      return pipelineWording.text("pipelineControls.theyWithdrewTheirConsentTo", { clientName });
    case "processing_restricted":
      return pipelineWording.text("pipelineControls.processingIsRestrictedTheyreHidden", { clientName });
    case "objected":
      return pipelineWording.text("pipelineControls.theyAskedNotToBe", { clientName });
  }
}
