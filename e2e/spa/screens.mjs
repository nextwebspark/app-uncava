/** Every screen the stubbed-API sweeps visit: the responsive sweep and the pseudo-language sweep. */
export const ROUTES = [
  { path: "/login", name: "login", anonymous: true },
  { path: "/login/sso", name: "login-sso", anonymous: true },
  { path: "/signup", name: "signup", anonymous: true },
  { path: "/forgot-password", name: "forgot-password", anonymous: true },
  { path: "/", name: "home" },
  { path: "/positions", name: "positions" },
  { path: "/clients", name: "clients" },
  { path: "/team", name: "team" },
  { path: "/settings/profile", name: "settings-profile" },
  { path: "/settings/security", name: "settings-security" },
  { path: "/settings/workspaces", name: "settings-workspaces" },
  { path: "/settings/general", name: "settings-general" },
  { path: "/settings/integrations", name: "settings-integrations" },
  { path: "/projects/proj-1", name: "project-position" },
  // One step of the brief renders at a time, so each is its own sweep: the org chart and the
  // weighting tables live past the first.
  { path: "/projects/proj-1?step=reporting", name: "project-position-reporting" },
  { path: "/projects/proj-1?step=compensation", name: "project-position-compensation" },
  { path: "/projects/proj-1?step=assessment", name: "project-position-assessment" },
  { path: "/projects/proj-1?step=review", name: "project-position-review" },
  { path: "/projects/proj-1/strategy", name: "project-strategy" },
  { path: "/projects/proj-1/companies/universe", name: "project-companies-universe" },
  { path: "/projects/proj-1/companies/declined", name: "project-companies-declined" },
  { path: "/projects/proj-1/companies/universe?view=pipeline", name: "project-companies-pipeline" },
  { path: "/projects/proj-1/reports", name: "project-reports" },
  // One chapter renders at a time, so each is its own sweep: the charts live past the first.
  { path: "/projects/proj-1/reports?chapter=market", name: "project-reports-market" },
  { path: "/projects/proj-1/reports?chapter=comp", name: "project-reports-remuneration" },
  { path: "/projects/proj-1/reports?chapter=dei", name: "project-reports-diversity" },
  { path: "/projects/proj-1/team", name: "project-team" },
  { path: "/projects/proj-1/outreach", name: "project-outreach" },
  { path: "/projects/proj-1/outreach?candidate=cand-1", name: "project-outreach-conversation" },
  { path: "/projects/proj-1/outreach/sequences", name: "project-outreach-sequences" },
  // Not screens anyone links to: an unknown URL and an unreadable project id render the not-found
  // page at the address that was asked for, so "reaches the path" is itself the assertion.
  { path: "/nowhere-in-particular", name: "not-found" },
  { path: "/projects/no-such-project", name: "not-found-project" },
];
