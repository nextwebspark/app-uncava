import type { HTMLAttributes } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { pipelineWording } from "../wording";

/** The band's head across every column: the grip that resizes it, and its title. */
export function OutOfProcessBandHeader({ gripProps }: { gripProps: HTMLAttributes<HTMLDivElement> }) {
  return (
    <div className="col-span-full row-start-2 flex flex-col">
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={pipelineWording.text("outOfProcessBand.resizeOutOfProcess")}
        title={pipelineWording.text("outOfProcessBand.dragToResizeDoubleClick")}
        tabIndex={0}
        {...gripProps}
        className="group relative flex cursor-row-resize touch-none items-center justify-center px-1 pb-1.5 pt-2 rounded-u-control focus-visible:outline-2 focus-visible:outline-u-accent"
      >
        <span className="h-px flex-1 bg-u-border" />
        <span className="absolute h-1 w-9 rounded-full bg-u-border-strong group-hover:bg-u-text3" />
      </div>
      <div className="flex items-center gap-2 px-1 pb-2.5 pt-0.5">
        <Icon d={ICONS.eyeOff} size={14} className="flex-none text-u-text2" />
        <span className="whitespace-nowrap text-body font-semibold text-u-text">
          {pipelineWording.text("outOfProcessBand.outOfProcess")}
        </span>
      </div>
    </div>
  );
}
