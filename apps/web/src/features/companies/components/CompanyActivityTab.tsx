import { useQuery } from "@tanstack/react-query";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { LinesSkeleton } from "../../../components/ui";
import { formatInstantDateTime } from "../../../lib/datetime";
import { messageFor } from "../../../lib/errorCodes";
import { OVERVIEW_QUERY } from "../../../lib/overviewQueries";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow, TouchpointKind } from "../api/types";
import { TOUCHPOINT_LABELS } from "../lib/companyLabels";
import { companyDirectoryWording } from "../wording";

const TOUCHPOINT_ICONS: Readonly<Record<TouchpointKind, keyof typeof ICONS>> = {
  CALL: "phoneCall",
  MEETING: "calendar",
  EMAIL: "mail",
  LINKEDIN: "noteBubble",
  WHATSAPP: "noteBubble",
};

/** Who was in touch with whom, and when. What was said stays on the person's own record. */
export function CompanyActivityTab({
  company,
  onOpenPerson,
}: {
  company: CompanyRow;
  onOpenPerson: (personId: string) => void;
}) {
  const activity = useQuery({
    queryKey: directoryApi.COMPANY_ACTIVITY_KEY(company.id),
    queryFn: ({ signal }) => directoryApi.companyActivity(company.id, signal),
    meta: OVERVIEW_QUERY,
  });
  return (
    <div className="py-4">
      <p className="mb-3 text-note text-u-text3">
        {companyDirectoryWording.text("drawer.whatAppearsHere", { name: company.name })}
      </p>
      {activity.isPending ? (
        <LinesSkeleton />
      ) : activity.isError ? (
        <p className="text-note text-u-text3">{messageFor(activity.error)}</p>
      ) : activity.data.length === 0 ? (
        <p className="text-note text-u-text3">{companyDirectoryWording.text("drawer.noActivity")}</p>
      ) : (
        <ul className="divide-y divide-u-border">
          {activity.data.map((line, index) => (
            <li key={`${line.personId}-${line.at}-${index}`} className="flex items-start gap-2.5 py-2.5">
              <Icon d={ICONS[TOUCHPOINT_ICONS[line.kind]]} size={14} className="mt-0.5 flex-none text-u-text3" />
              <span className="min-w-0 flex-1 text-note text-u-text2">
                {TOUCHPOINT_LABELS[line.kind]} with{" "}
                <button
                  type="button"
                  onClick={() => onOpenPerson(line.personId)}
                  className="font-semibold text-u-text hover:underline"
                >
                  {line.personName}
                </button>
                <span className="block text-meta text-u-text3">
                  {[line.colleague?.name, formatInstantDateTime(line.at)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
