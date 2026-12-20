import type { SuggestedPerson } from "../api/sourcingApi";
import { sourcingWording } from "../wording";

const TITLE_LEVEL_LABELS: Record<string, string> = {
  get TOP() { return sourcingWording.text("suggestionReasons.cLevel"); },
  get SENIOR_VICE_PRESIDENT() { return sourcingWording.text("suggestionReasons.svpEvpLevel"); },
  get HEAD() { return sourcingWording.text("suggestionReasons.headOrDirectorLevel"); },
  get MANAGER() { return sourcingWording.text("suggestionReasons.managerLevel"); },
};

function split(reason: string): [string, string | null] {
  const at = reason.indexOf(":");
  return at < 0 ? [reason, null] : [reason.slice(0, at), reason.slice(at + 1)];
}

/**
 * A reason code as the chip under someone who fits reads it; null for one that shows as no chip. The countries
 * are named through {@code countryName}, which falls back to the code.
 */
export function reasonChip(reason: string, countryName: (code: string) => string): string | null {
  const [code, value] = split(reason);
  switch (code) {
    case "ROLE_WORD":
    case "SEARCH_WORD":
      return value ? sourcingWording.text("suggestionReasons.inTitle", { word: value }) : null;
    case "TITLE_CONFIRMED":
      return sourcingWording.text("suggestionReasons.titleConfirmed");
    case "LEVEL":
      return value ? (TITLE_LEVEL_LABELS[value] ?? null) : null;
    case "LIVES_IN_ROLE_COUNTRY":
    case "LIVES_IN_REGION":
    case "LIVES_ELSEWHERE":
      return value ? sourcingWording.text("suggestionReasons.livesIn", { country: countryName(value) }) : null;
    case "FOUND_BY_BOTH":
      return sourcingWording.text("suggestionReasons.foundByTwoSources");
    case "NEW_IN_ROLE":
      return value ? sourcingWording.text("suggestionReasons.newInRoleValueMo", { value }) : sourcingWording.text("suggestionReasons.newInRole");
    default:
      return null;
  }
}

/** Why someone who was found does not fit the role, in the panel's words. */
export function whyNot(person: SuggestedPerson): string {
  const [code, value] = split(person.reasons[0] ?? "");
  switch (code) {
    case "BELOW_LEVEL":
      return sourcingWording.text("suggestionReasons.belowTheLevelsSearched");
    case "NO_FUNCTION_WORD":
      return sourcingWording.text("suggestionReasons.noneOfTheTitleWords");
    case "LEAVE_OUT":
      return sourcingWording.text("suggestionReasons.leaveOutWord", { named: value ? "yes" : "no", word: value ?? "" });
    case "NOT_THE_TOP_SEAT":
      return sourcingWording.text("suggestionReasons.notTheCompanysTopRole");
    default:
      return sourcingWording.text("suggestionReasons.doesntFitTheRole");
  }
}

/** The level a title reads at, from its LEVEL reason; null for someone with no title or who does not fit. */
export function titleLevelOf(person: SuggestedPerson): string | null {
  const level = person.reasons.map(split).find(([code]) => code === "LEVEL");
  return level?.[1] ?? null;
}
