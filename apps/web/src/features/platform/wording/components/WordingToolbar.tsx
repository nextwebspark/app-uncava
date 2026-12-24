import type { ReactNode } from "react";
import { Icon, ICONS } from "../../../../components/layout/Icon";
import { Popover } from "../../../../components/ui/Popover";
import { TOOLBAR_GHOST, TOOLBAR_OUTLINE, TOOLBAR_PRIMARY, TOOLBAR_ROW, ToolbarLabel, ToolbarViewSwitch } from "../../../../components/ui/Toolbar";
import { cn } from "../../../../lib/cn";
import { useWording } from "../../../../lib/wording/useWording";
import { platformWording } from "../wording";

export type WordingTab = "texts" | "releases";

const TEXTS = ["subtitle", "searchHelp", "legend", "draftsBanner", "cannotPublish"] as const;

const TABS = [
  { value: "texts", label: "Texts", icon: ICONS.fileText },
  { value: "releases", label: "Releases", icon: ICONS.clock },
] as const;

export interface WordingToolbarState {
  tab: WordingTab;
  onTab: (tab: WordingTab) => void;
  liveVersion: number | undefined;
  /** Drafts someone else wrote, which the reader may approve. */
  toApprove: number;
  /** Drafts the reader wrote, which someone else has to. */
  waiting: number;
  canPublish: boolean;
  /** Absent while the releases are still being read. */
  onReview: (() => void) | undefined;
}

/** The bar over Wording, laid out as Strategy's and In universe's: views, search and filter, then the actions. */
export function WordingToolbar({
  tab,
  onTab,
  liveVersion,
  toApprove,
  waiting,
  canPublish,
  onReview,
  search,
  columns,
}: WordingToolbarState & { search?: ReactNode; columns?: ReactNode }) {
  const words = useWording(platformWording, TEXTS);
  return (
    <div className={TOOLBAR_ROW}>
      <ToolbarViewSwitch label="Wording" views={TABS} value={tab} onChange={onTab} divider={search ? "sm" : "none"} />
      {search}

      <div className="flex flex-none items-center gap-2 max-sm:flex-wrap sm:ml-auto">
        <Popover
          align="right"
          width={340}
          label="About wording"
          triggerClassName={TOOLBAR_GHOST}
          trigger={() => <Icon d={ICONS.info} size={15} />}
        >
          {() => (
            <div className="flex flex-col gap-2 p-2 text-note text-u-text2">
              <p>{words.subtitle()}</p>
              <p>{words.searchHelp()}</p>
              <p>{words.legend()}</p>
              {liveVersion !== undefined && <p>{words.draftsBanner({ version: liveVersion })}</p>}
            </div>
          )}
        </Popover>
        {columns}
        {toApprove + waiting > 0 &&
          (canPublish ? (
            <button
              type="button"
              disabled={!onReview}
              onClick={onReview}
              className={toApprove > 0 ? TOOLBAR_PRIMARY : cn(TOOLBAR_OUTLINE, "disabled:cursor-not-allowed disabled:opacity-50")}
            >
              <Icon d={toApprove > 0 ? ICONS.check : ICONS.clock} size={15} className="flex-none" />
              <ToolbarLabel>{toApprove > 0 ? "Review and approve" : "Waiting for approval"}</ToolbarLabel>{" "}
              <span className="font-u-num text-note">{toApprove || waiting}</span>
            </button>
          ) : (
            <span className="text-note text-u-text2">{words.cannotPublish()}</span>
          ))}
      </div>
    </div>
  );
}
