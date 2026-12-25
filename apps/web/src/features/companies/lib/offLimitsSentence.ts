import { formatInstantDate, todayKey } from "../../../lib/datetime";
import type { CompanyDetail, OffLimits } from "../api/types";
import { companyDirectoryWording } from "../wording";

/** The drawer's one sentence on what is agreed. It always opens by saying that pitching for work is allowed. */
export function offLimitsSentence({ company, offLimitsTerm: term }: CompanyDetail): string {
  const holds = company.offLimits;
  const throughTheGroup = groupOffLimitsSentence(holds);
  if (throughTheGroup) return throughTheGroup;
  const where = term.coversGroup && company.groupName ? ` across ${company.groupName} and its companies` : "";
  switch (term.mode) {
    case "NONE":
      return companyDirectoryWording.text("offLimits.noneAgreed");
    case "WHILE_LIVE":
      return companyDirectoryWording.text(holds ? "offLimits.whileASearchIsLive" : "offLimits.startsWithASearch", { where });
    case "UNTIL":
      if (term.until !== null && term.until < todayKey()) {
        return companyDirectoryWording.text("offLimits.ended", { date: formatInstantDate(term.until) });
      }
      return companyDirectoryWording.text("offLimits.untilADate", {
        date: formatInstantDate(term.until),
        where,
        from: term.placementRole ? `, from the ${term.placementRole} placement` : "",
      });
  }
}

/** Null unless another company's term is what holds here, whatever this company's own says. */
export function groupOffLimitsSentence(holds: OffLimits | null): string | null {
  if (!holds?.groupCompanyName) return null;
  return companyDirectoryWording.text("offLimits.throughTheGroup", {
    how: holds.until ? `until ${formatInstantDate(holds.until)}` : "while a search is live",
    company: holds.groupCompanyName,
  });
}

/** Why a row in Strategy, a position's companies or Find executives carries the flag. */
export function sourcingFlagTitle(offLimits: OffLimits): string {
  return offLimits.until
    ? companyDirectoryWording.text("sourcing.offLimitsUntil", { date: formatInstantDate(offLimits.until) })
    : companyDirectoryWording.text("sourcing.offLimitsWhileLive");
}
