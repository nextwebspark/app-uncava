import type { SearchLevel } from "../api/sourcingApi";
import { sourcingWording } from "../wording";

/** The levels a search may take, highest first, as the panel offers them. */
export const LEVEL_OPTIONS: readonly { level: SearchLevel; label: string; hint: string }[] = [
  {
    level: "C_LEVEL",
    get label() { return sourcingWording.text("searchLevels.cLevel"); },
    get hint() { return sourcingWording.text("searchLevels.chiefPresidentCeoManagingDirector"); },
  },
  {
    level: "SENIOR_VP",
    get label() { return sourcingWording.text("searchLevels.svpEvp"); },
    get hint() { return sourcingWording.text("searchLevels.seniorAndExecutiveVicePresident"); },
  },
  {
    level: "VP_HEAD_DIRECTOR",
    get label() { return sourcingWording.text("searchLevels.vpHeadDirector"); },
    get hint() { return sourcingWording.text("searchLevels.vicePresidentHeadDirector"); },
  },
  {
    level: "MANAGER",
    get label() { return sourcingWording.text("searchLevels.manager"); },
    get hint() { return sourcingWording.text("searchLevels.managerLeadPrincipal"); },
  },
  {
    level: "SPECIALIST",
    get label() { return sourcingWording.text("searchLevels.specialist"); },
    get hint() { return sourcingWording.text("searchLevels.specialistOfficerSupervisor"); },
  },
];

export const levelLabel = (level: SearchLevel) => LEVEL_OPTIONS.find((option) => option.level === level)?.label ?? level;

/** "C-level, SVP / EVP, VP · Head · Director", in the bands' own order whatever order they were picked in. */
export function levelsSummary(levels: readonly SearchLevel[]): string {
  const picked = LEVEL_OPTIONS.filter((option) => levels.includes(option.level));
  return picked.length === 0 ? sourcingWording.text("searchLevels.anyLevel") : picked.map((option) => option.label).join(", ");
}

/** The tabs that filter what was found, keyed by the level a title reads at (the LEVEL reason's value). */
export const LEVEL_TABS: readonly { key: string; label: string }[] = [
  { key: "TOP", get label() { return sourcingWording.text("searchLevels.cLevel"); } },
  { key: "SENIOR_VICE_PRESIDENT", get label() { return sourcingWording.text("searchLevels.svpEvp"); } },
  { key: "HEAD", get label() { return sourcingWording.text("searchLevels.vpHeadDirector"); } },
  { key: "MANAGER", get label() { return sourcingWording.text("searchLevels.manager"); } },
];
