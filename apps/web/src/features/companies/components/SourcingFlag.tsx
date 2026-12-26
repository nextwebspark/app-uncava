import { useQuery } from "@tanstack/react-query";
import { OVERVIEW_QUERY } from "../../../lib/overviewQueries";
import { useAuth } from "../../auth/AuthProvider";
import { isPureClient } from "../../auth/roles";
import { useWorkspaceMode } from "../../workspace/lib/vocabulary";
import * as directoryApi from "../api/companyDirectoryApi";
import { sourcingFlagTitle } from "../lib/offLimitsSentence";
import { offLimitsHolding, type SourcedCompany } from "../lib/sourcedCompany";

/**
 * The warning beside a company the firm has agreed not to source from, wherever people are sourced. It never blocks,
 * and it is the agency's own agreement, so a client seat is not told of it.
 */
export function SourcingFlag({ company }: { company: SourcedCompany }) {
  const { user } = useAuth();
  const isAgency = useWorkspaceMode() === "AGENCY";
  const offLimits = useQuery({
    queryKey: directoryApi.OFF_LIMITS_KEY,
    queryFn: ({ signal }) => directoryApi.offLimitsCompanies(signal),
    enabled: isAgency && !isPureClient(user?.workspace?.roles ?? []),
    meta: OVERVIEW_QUERY,
  });
  const held = offLimits.data && offLimitsHolding(offLimits.data, company);
  if (!held) return null;
  const why = sourcingFlagTitle(held.offLimits);
  return (
    <span
      title={why}
      className="flex-none whitespace-nowrap rounded-full bg-u-signal-tint px-2 py-0.5 text-meta font-semibold text-u-signal"
    >
      Off-limits<span className="sr-only">. {why}</span>
    </span>
  );
}
