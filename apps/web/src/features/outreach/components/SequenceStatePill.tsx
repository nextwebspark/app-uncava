import { cn } from "../../../lib/cn";
import { outreachWording } from "../wording";

/** Live once anyone has been put on the sequence; a Draft until then. */
export function SequenceStatePill({ isLive }: { isLive: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-[2px] font-mono text-[11px] font-medium",
        isLive ? "bg-u-direct-tint text-u-direct" : "bg-u-raised text-u-text3",
      )}
    >
      {isLive ? outreachWording.text("sequenceStatePill.live") : outreachWording.text("sequenceStatePill.draft")}
    </span>
  );
}
