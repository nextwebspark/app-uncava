import { ICONS } from "../Icon";
import type { MobileTab } from "./MobileTabBar";
import { appShellWording } from "../wording";

/** The workspace's bottom bar — Home and the lists, Settings included. A pure client has Home and their positions. */
export function workspaceTabs(clientOnly: boolean, listSearch = ""): MobileTab[] {
  const home: MobileTab = { to: "/", label: appShellWording.text("workspaceLayout.home"), icon: ICONS.home, end: true };
  if (clientOnly) return [home, { to: "/positions", label: appShellWording.text("topbar.positions"), icon: ICONS.myProjects, end: true }];
  return [
    home,
    { to: `/positions${listSearch}`, label: appShellWording.text("topbar.positions"), icon: ICONS.myProjects, end: true },
    { to: "/tasks", label: appShellWording.text("mobileTabs.tasks"), icon: ICONS.checkCircle },
    { to: "/candidates", label: appShellWording.text("workspaceLayout.candidates"), icon: ICONS.candidates },
  ];
}

/**
 * A position's bottom bar. A researcher's day is the brief, the companies — the pipeline is one of their views — and
 * the conversations; a client seat reads the brief, the map and the report.
 */
export function positionTabs(projectId: string, isStaff: boolean): MobileTab[] {
  const base = `/projects/${projectId}`;
  const companies: MobileTab = {
    to: `${base}/companies/universe`,
    label: appShellWording.text("mobileTabs.companies"),
    icon: ICONS.globe,
    activeWhen: (path) => path.startsWith(`${base}/companies/`),
  };
  return isStaff
    ? [
        { to: base, label: appShellWording.text("projectLayout.brief"), icon: ICONS.position, end: true },
        companies,
        { to: `${base}/outreach`, label: appShellWording.text("projectLayout.outreach"), icon: ICONS.outreach },
      ]
    : [
        { to: base, label: appShellWording.text("projectLayout.brief"), icon: ICONS.position, end: true },
        companies,
        { to: `${base}/reports`, label: appShellWording.text("projectLayout.dashboard"), icon: ICONS.dashboard },
      ];
}
