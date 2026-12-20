import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button, Field, SegmentedControl, useToast } from "../../../components/ui";
import { ListboxSelect } from "../../../components/ui/ListboxSelect";
import {
  STANDARD_DATE_FORMAT,
  STANDARD_TIME_FORMAT,
  type DateFormatStyle,
  type TimeFormatStyle,
} from "../../../lib/datetime";
import { messageFor } from "../../../lib/errorCodes";
import { useAuth } from "../../auth/AuthProvider";
import * as mailboxApi from "../../outreach/api/mailboxApi";
import type { WorkspaceDateTime } from "../../workspace/api/types";
import * as workspaceApi from "../../workspace/api/workspaceApi";
import {
  dateFormatSelectOptions,
  timeFormatSelectOptions,
  timeZoneSelectOptions,
} from "../lib/dateTimeOptions";
import { DateTimePreview } from "./DateTimePreview";
import { settingsWording } from "../wording";

/**
 * Settings → General's Date & time: the zone and formats everyone in the workspace reads in, until they choose their
 * own in Settings → Profile. Every field opens on a value — the country's zone, the standard formats — and a value
 * equal to that default is saved as "not chosen", so a later change of the firm's country still reaches it.
 */
export function WorkspaceDateTimeCard({
  workspaceName,
  memberCount,
  dateTime,
}: {
  workspaceName: string;
  memberCount: number;
  dateTime: WorkspaceDateTime;
}) {
  const { reload } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const saved = {
    timeZone: dateTime.timeZone ?? dateTime.suggestedTimeZone,
    dateFormat: dateTime.dateFormat ?? STANDARD_DATE_FORMAT,
    timeFormat: dateTime.timeFormat ?? STANDARD_TIME_FORMAT,
  };
  const [timeZone, setTimeZone] = useState(saved.timeZone);
  const [dateFormat, setDateFormat] = useState<DateFormatStyle>(saved.dateFormat);
  const [timeFormat, setTimeFormat] = useState<TimeFormatStyle>(saved.timeFormat);

  const zoneOptions = useMemo(() => timeZoneSelectOptions(dateTime.timeZone), [dateTime.timeZone]);
  const dateOptions = useMemo(() => dateFormatSelectOptions(), []);
  const timeOptions = useMemo(() => timeFormatSelectOptions(), []);

  const isDirty =
    timeZone !== saved.timeZone || dateFormat !== saved.dateFormat || timeFormat !== saved.timeFormat;
  const isStandard =
    timeZone === dateTime.suggestedTimeZone &&
    dateFormat === STANDARD_DATE_FORMAT &&
    timeFormat === STANDARD_TIME_FORMAT;
  const pinned = memberCount - dateTime.membersAutomatic;

  const save = useMutation({
    mutationFn: () =>
      workspaceApi.updateDateTime({
        timeZone: timeZone === dateTime.suggestedTimeZone ? null : timeZone,
        dateFormat: dateFormat === STANDARD_DATE_FORMAT ? null : dateFormat,
        timeFormat: timeFormat === STANDARD_TIME_FORMAT ? null : timeFormat,
      }),
    onSuccess: async (workspace) => {
      queryClient.setQueryData(workspaceApi.WORKSPACE_KEY, workspace);
      // A follower's mailbox sends by the new zone, and the auth summary carries the admin's own clock.
      void queryClient.invalidateQueries({ queryKey: mailboxApi.MAILBOX_KEY });
      await reload();
      toast(settingsWording.text("workspaceDateTimeCard.dateAndTimeSavedToast"));
    },
    onError: (error) => toast.error(messageFor(error)),
  });

  const handleReset = () => {
    setTimeZone(dateTime.suggestedTimeZone);
    setDateFormat(STANDARD_DATE_FORMAT);
    setTimeFormat(STANDARD_TIME_FORMAT);
  };

  return (
    <section aria-labelledby="workspace-date-time" className="mt-4 rounded-u-card border border-u-border bg-u-raised p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex-1">
          <h2 id="workspace-date-time" className="text-sm font-semibold">
            {settingsWording.text("common.dateTime")}
          </h2>
          <p className="mt-0.5 font-mono text-meta text-u-text3">
            {settingsWording.text("workspaceDateTimeCard.howDatesAndTimesRead", {
              workspaceName: workspaceName ?? "",
            })}
          </p>
        </div>
        {!isStandard && (
          <button
            type="button"
            onClick={handleReset}
            className="flex-none text-note font-medium text-u-accent hover:underline"
          >
            {settingsWording.text("workspaceDateTimeCard.resetToStandard")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <Field
          label={settingsWording.text("workspaceDateTimeCard.defaultTimeZone")}
          hint={
            timeZone === dateTime.suggestedTimeZone && dateTime.suggestedFrom
              ? settingsWording.text("workspaceDateTimeCard.fromUntilAMembersDevice", {
                suggestedFrom: dateTime.suggestedFrom,
              })
              : settingsWording.text("workspaceDateTimeCard.untilAMembersDeviceIs")
          }
        >
          <ListboxSelect
            aria-label={settingsWording.text("workspaceDateTimeCard.defaultTimeZone")}
            value={timeZone}
            options={zoneOptions}
            onChange={setTimeZone}
            searchable
            searchPlaceholder={settingsWording.text("common.searchByCityCountryOr")}
            noMatch={settingsWording.text("workspaceDateTimeCard.noTimeZoneMatches")}
            width={340}
            className="bg-u-surface"
          />
        </Field>

        <Field label={settingsWording.text("common.dateFormat")}>
          <ListboxSelect
            aria-label={settingsWording.text("common.dateFormat")}
            value={dateFormat}
            options={dateOptions}
            onChange={setDateFormat}
            className="bg-u-surface"
          />
        </Field>

        <div className="mb-4">
          <span className="mb-1.5 block type-micro-label font-mono text-u-text3">
            {settingsWording.text("common.timeFormat")}
          </span>
          <SegmentedControl label={settingsWording.text("common.timeFormat")} options={timeOptions} value={timeFormat} onChange={setTimeFormat} />
        </div>
      </div>

      <DateTimePreview
        preferences={{ timeZone, dateFormat, timeFormat }}
        note={
          pinned > 0
            ? settingsWording.text("workspaceDateTimeCard.ofMembersFollowTheirDevice", {
              membersAutomatic: dateTime.membersAutomatic,
              memberCount,
              pinned,
            })
            : settingsWording.text("workspaceDateTimeCard.everyMembersTimeZoneFollows")
        }
      />

      <p className="mt-3 text-meta text-u-text3">
        {settingsWording.text("workspaceDateTimeCard.aMembersTimeZoneAlso")}
      </p>

      <div className="mt-5 flex justify-end">
        <Button loading={save.isPending} disabled={!isDirty} onClick={() => save.mutate()}>
          {settingsWording.text("workspaceDateTimeCard.saveDateTime")}
        </Button>
      </div>
    </section>
  );
}
