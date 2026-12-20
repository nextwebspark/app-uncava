import type { PositionSection, StartPage, StartPageKind } from "../api/types";
import { startPageWording } from "../wording";

const SECTION_PATH: Record<PositionSection, string> = {
  BRIEF: "",
  STRATEGY: "/strategy",
  UNIVERSE: "/companies/universe",
  OUTREACH: "/outreach",
  DASHBOARD: "/reports",
};

/** Where a start page opens; Home for none, and for one the member can no longer open. */
export function startPagePath(startPage: StartPage | null | undefined): string {
  if (!startPage?.available) return "/";
  switch (startPage.kind) {
    case "POSITIONS":
      return "/positions";
    case "CANDIDATES":
      return "/candidates";
    case "TASKS":
      return "/tasks";
    case "DASHBOARD":
      return startPage.dashboardId ? `/dashboards?dashboard=${encodeURIComponent(startPage.dashboardId)}` : "/";
    case "POSITION":
      return startPage.projectId
        ? `/projects/${encodeURIComponent(startPage.projectId)}${SECTION_PATH[startPage.section ?? "BRIEF"]}`
        : "/";
    default:
      return "/";
  }
}

export interface StartPageOption {
  kind: StartPageKind;
  label: string;
  hint: string;
  staffOnly: boolean;
}

export const START_PAGE_OPTIONS: StartPageOption[] = [
  {
    kind: "HOME",
    get label() { return startPageWording.text("startPage.home"); },
    get hint() { return startPageWording.text("startPage.whatNeedsYouToday"); },
    staffOnly: false,
  },
  {
    kind: "POSITIONS",
    get label() { return startPageWording.text("startPage.positions"); },
    get hint() { return startPageWording.text("startPage.theListOfPositions"); },
    staffOnly: false,
  },
  {
    kind: "CANDIDATES",
    get label() { return startPageWording.text("startPage.candidates"); },
    get hint() { return startPageWording.text("startPage.everyoneYourFirmHasMapped"); },
    staffOnly: true,
  },
  {
    kind: "TASKS",
    get label() { return startPageWording.text("startPage.tasks"); },
    get hint() { return startPageWording.text("startPage.yourTasksDueAndComing"); },
    staffOnly: true,
  },
  {
    kind: "DASHBOARD",
    get label() { return startPageWording.text("startPage.oneOfYourDashboards"); },
    get hint() { return startPageWording.text("startPage.yoursOrOneSharedWith"); },
    staffOnly: true,
  },
  {
    kind: "POSITION",
    get label() { return startPageWording.text("startPage.aPosition"); },
    get hint() { return startPageWording.text("startPage.oneYouAreOnOn"); },
    staffOnly: false,
  },
];

export const POSITION_SECTIONS: { section: PositionSection; label: string; staffOnly: boolean }[] = [
  { section: "BRIEF", get label() { return startPageWording.text("startPage.brief"); }, staffOnly: false },
  { section: "STRATEGY", get label() { return startPageWording.text("startPage.strategy"); }, staffOnly: false },
  { section: "UNIVERSE", get label() { return startPageWording.text("startPage.inUniverse"); }, staffOnly: false },
  { section: "OUTREACH", get label() { return startPageWording.text("startPage.outreach"); }, staffOnly: true },
  {
    section: "DASHBOARD",
    get label() { return startPageWording.text("common.dashboard"); },
    staffOnly: false,
  },
];

/** The start page in a few words, for Home's Options. */
export function startPageLabel(startPage: StartPage | null | undefined): string {
  if (!startPage?.available) return startPageWording.text("startPage.home");
  return START_PAGE_OPTIONS.find((option) => option.kind === startPage.kind)?.label ?? startPageWording.text("startPage.home");
}
