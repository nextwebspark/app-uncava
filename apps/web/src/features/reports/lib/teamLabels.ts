import { formatRelativeTime, isActiveNow } from "../../../lib/format";
import type { ResearcherRole } from "../api/types";
import { reportsWording } from "../wording";

const ROLE_LABELS: Record<ResearcherRole, string> = {
  get LEAD() { return reportsWording.text("teamLabels.lead"); },
  get RESEARCHER() { return reportsWording.text("teamLabels.researcher"); },
  get FORMER() { return reportsWording.text("teamLabels.formerMember"); },
};

export function roleLabel(role: ResearcherRole): string {
  return ROLE_LABELS[role];
}

/** "filed 2 days ago" — coarse on purpose, like every relative time in the app. */
export function sinceLabel(lastAddedAt: string | null): string {
  if (!lastAddedAt) return reportsWording.text("teamLabels.nothingFiledYet");
  return isActiveNow(lastAddedAt) ? reportsWording.text("teamLabels.filedJustNow") : reportsWording.text("teamLabels.filedRelativeTime", { relativeTime: formatRelativeTime(lastAddedAt) });
}
