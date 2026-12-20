import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SegmentedControl, useToast, type SegmentedOption } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import type { CalendarSync } from "../../workspace/api/types";
import * as workspaceApi from "../../workspace/api/workspaceApi";
import { settingsWording } from "../wording";

const OPTIONS: readonly SegmentedOption<CalendarSync>[] = [
  { value: "RECALL", label: "Recall" },
  { value: "DIRECT", get label() { return settingsWording.text("calendarSyncCard.direct"); } },
];

/**
 * How calendar events are read. The disclosure is the card's whole point: on Recall the app's keys and every
 * consultant's calendar refresh token leave for a sub-processor, and an admin decides that knowingly.
 */
export function CalendarSyncCard({ calendarSync, recallOffered }: { calendarSync: CalendarSync; recallOffered: boolean }) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const change = useMutation({
    mutationFn: (next: CalendarSync) => workspaceApi.changeCalendarSync(next),
    onSuccess: (saved) => {
      queryClient.setQueryData(workspaceApi.WORKSPACE_KEY, saved);
      toast(saved.calendarSync === "RECALL"
        ? settingsWording.text("calendarSyncCard.calendarsSyncThroughRecallToast")
        : settingsWording.text("calendarSyncCard.calendarsAreReadDirectlyToast"));
    },
    onError: (error) => toast.error(messageFor(error)),
  });

  const handleChoose = (next: CalendarSync) => {
    if (next !== calendarSync && !change.isPending) change.mutate(next);
  };

  return (
    <section aria-label={settingsWording.text("calendarSyncCard.calendarSync")} className="rounded-[10px] border border-u-border bg-u-raised p-5">
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[12rem] flex-1">
          <div className="text-sm font-semibold">{settingsWording.text("calendarSyncCard.calendarSync")}</div>
          <div className="mt-0.5 font-mono text-[11.5px] text-u-text3">
            {settingsWording.text("calendarSyncCard.howMeetingsWithCandidatesReach")}
          </div>
        </div>
        <SegmentedControl label={settingsWording.text("calendarSyncCard.calendarSync")} options={OPTIONS} value={calendarSync} onChange={handleChoose} />
      </div>
      <p className="rounded-lg border border-u-border bg-u-surface px-3.5 py-3 text-note text-u-text2">
        {calendarSync === "RECALL" ? (
          <>
            {settingsWording.rich("calendarSyncCard.calendarChangesArriveAsThey", {}, {
              b: (chunks) => <strong className="font-semibold text-u-text">{chunks}</strong>,
            })}
          </>
        ) : (
          <>
            {settingsWording.text("calendarSyncCard.nothingIsSharedWithRecall")}
          </>
        )}
      </p>
      {!recallOffered && (
        <p className="mt-2.5 font-mono text-[11.5px] text-u-text3">
          {settingsWording.text("calendarSyncCard.recallIsntAvailableForYour")}
        </p>
      )}
    </section>
  );
}
