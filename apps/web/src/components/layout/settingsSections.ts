import type { User } from "../../features/auth/api/types";
import { isPureClient } from "../../features/auth/roles";
import { ICONS } from "./Icon";
import { appShellWording } from "./wording";

/**
 * The settings sections that exist, in the mockup's groups.
 *
 * One table drives the rail, the breadcrumb and where `/settings` opens, so a section cannot appear in the rail
 * under one name and in the header under another. Team lives at `/team`, the one roster, and is listed here so an
 * admin looking for it in Settings finds it.
 */
export type SettingsGroupLabel = "Your account" | "Workspace";

export interface SettingsSection {
  to: string;
  label: string;
  /** The breadcrumb's name, where the mockup shortens the rail's. */
  title?: string;
  icon: string;
  group: SettingsGroupLabel;
  /** In Your account, but not a pure client's. */
  staffOnly?: boolean;
  /** In Workspace, and every staff member's rather than only an admin's. */
  everyStaff?: boolean;
  /** Leads out of Settings; said beside the item. */
  leavesShell?: string;
  /** Offered only while the deployment bills (`GET /billing`'s `enforced`). */
  billing?: boolean;
}

/** What this deployment offers, beside who the caller is. */
export interface SettingsOffers {
  billing: boolean;
}

const NOTHING_OFFERED: SettingsOffers = { billing: false };

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    to: "/settings/profile",
    get label() { return appShellWording.text("settingsSections.profile"); },
    icon: ICONS.profile,
    group: "Your account",
  },
  {
    to: "/settings/signature",
    get label() { return appShellWording.text("settingsSections.emailSignature"); },
    icon: ICONS.pencil,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/email-templates",
    get label() { return appShellWording.text("settingsSections.emailTemplates"); },
    icon: ICONS.fileText,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/notifications",
    get label() { return appShellWording.text("settingsSections.notifications"); },
    icon: ICONS.bell,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/availability",
    get label() { return appShellWording.text("settingsSections.availability"); },
    icon: ICONS.calendar,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/security",
    get label() { return appShellWording.text("settingsSections.security"); },
    icon: ICONS.lock,
    group: "Your account",
  },
  {
    to: "/settings/workspaces",
    get label() { return appShellWording.text("settingsSections.workspaces"); },
    icon: ICONS.allProjects,
    group: "Your account",
  },
  {
    to: "/settings/api-keys",
    get label() { return appShellWording.text("settingsSections.apiKeys"); },
    icon: ICONS.key,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/ai-apps",
    get label() { return appShellWording.text("settingsSections.connectedAiApps"); },
    icon: ICONS.sparkle,
    group: "Your account",
    staffOnly: true,
  },
  {
    to: "/settings/general",
    get label() { return appShellWording.text("settingsSections.general"); },
    icon: ICONS.settings,
    group: "Workspace",
  },
  {
    to: "/settings/meetings",
    get label() { return appShellWording.text("settingsSections.meetingsEmail"); },
    icon: ICONS.clock,
    group: "Workspace",
  },
  {
    to: "/team",
    get label() { return appShellWording.text("settingsSections.team"); },
    icon: ICONS.members,
    group: "Workspace",
    everyStaff: true,
    get leavesShell() { return appShellWording.text("settingsSections.opensTheTeamPageOutside"); },
  },
  {
    to: "/settings/candidate-tags",
    get label() { return appShellWording.text("settingsSections.candidateTags"); },
    icon: ICONS.tag,
    group: "Workspace",
  },
  {
    to: "/settings/task-presets",
    get label() { return appShellWording.text("settingsSections.taskPresets"); },
    icon: ICONS.checklist,
    group: "Workspace",
  },
  {
    to: "/settings/pipeline-stages",
    get label() { return appShellWording.text("settingsSections.pipelineStages"); },
    icon: ICONS.columns,
    group: "Workspace",
    everyStaff: true,
  },
  {
    to: "/settings/integrations",
    get label() { return appShellWording.text("settingsSections.integrations"); },
    icon: ICONS.plug,
    group: "Workspace",
  },
  {
    to: "/settings/webhooks",
    get label() { return appShellWording.text("settingsSections.webhooks"); },
    icon: ICONS.webhook,
    group: "Workspace",
  },
  {
    to: "/settings/billing",
    get label() { return appShellWording.text("settingsSections.billing"); },
    icon: ICONS.card,
    group: "Workspace",
    everyStaff: true,
    billing: true,
  },
  {
    to: "/settings/templates",
    get label() { return appShellWording.text("settingsSections.templates"); },
    icon: ICONS.file,
    group: "Workspace",
  },
  {
    to: "/settings/report-templates",
    get label() { return appShellWording.text("settingsSections.confidentialReports"); },
    get title() { return appShellWording.text("settingsSections.confidentialReportTemplates"); },
    icon: ICONS.fileCheck,
    group: "Workspace",
  },
  {
    to: "/settings/data",
    get label() { return appShellWording.text("settingsSections.dataRetention"); },
    icon: ICONS.database,
    group: "Workspace",
  },
];

/**
 * The sections this caller reaches. Your account is everyone's — a portal guest has a name and a timezone like
 * anyone else — except Email signature, Email templates, Notifications, Availability, API keys and Connected AI apps, which are staff's. Workspace is admin-only
 * but for Team, Pipeline stages and Billing, which every staff member reads.
 * Hiding them is presentation; the route guards are the gate.
 */
export function visibleSettingsSections(
  user: User | null,
  offers: SettingsOffers = NOTHING_OFFERED,
): SettingsSection[] {
  const roles = user?.workspace?.roles ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isClient = isPureClient(roles);
  return SETTINGS_SECTIONS.filter((section) => {
    if (section.billing && !offers.billing) return false;
    if (section.group === "Workspace") return !isClient && (isAdmin || !!section.everyStaff);
    return !(isClient && section.staffOnly);
  });
}

/** The section a path belongs to, if it is one of Settings' own pages. */
export function settingsSectionOf(pathname: string): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find(
    (section) =>
      section.to.startsWith("/settings/") && (pathname === section.to || pathname.startsWith(`${section.to}/`)),
  );
}

const lastSectionKey = (user: User) => `lightmove.settings.lastSection.${user.id}`;

export function rememberSettingsSection(user: User | null, pathname: string, offers?: SettingsOffers): void {
  const section = settingsSectionOf(pathname);
  // A section typed in that the guard is about to bounce is not one to come back to.
  if (!user || !section || !visibleSettingsSections(user, offers).includes(section)) return;
  try {
    localStorage.setItem(lastSectionKey(user), section.to);
  } catch {
    // Storage can be blocked; Settings then opens on the default section, which is still somewhere sensible.
  }
}

/**
 * Where `/settings` opens: the section last visited, while the caller can still reach it; otherwise General for an
 * admin, whose reason to open Settings is usually the workspace, and Profile for everyone else.
 */
export function settingsLandingOf(user: User | null, offers?: SettingsOffers): string {
  const visible = visibleSettingsSections(user, offers);
  let remembered: string | null = null;
  try {
    remembered = user ? localStorage.getItem(lastSectionKey(user)) : null;
  } catch {
    remembered = null;
  }
  if (remembered && visible.some((section) => section.to === remembered)) return remembered;
  return user?.workspace?.roles.includes("ADMIN") ? "/settings/general" : "/settings/profile";
}
