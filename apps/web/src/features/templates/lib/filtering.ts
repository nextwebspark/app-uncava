import type { TemplateOrigin, TemplateOverview, TemplateScope } from "../api/types";
import { DISCIPLINE_LABELS } from "./labels";
import { templatesWording } from "../wording";

const WORKSPACE_STATUS_ORDER: TemplateOrigin[] = ["OWN", "CUSTOMISED", "LIBRARY", "HIDDEN"];

export function filterTemplates(templates: TemplateOverview[], query: string): TemplateOverview[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return templates;
  return templates.filter((template) => searchTextOf(template).includes(needle));
}

/** The order the Status column sorts in: what the firm made first, what it hid last. */
export function statusRank(scope: TemplateScope, template: TemplateOverview): number {
  if (scope === "library") return template.fallback ? 0 : template.active ? 1 : 2;
  return WORKSPACE_STATUS_ORDER.indexOf(template.origin ?? "LIBRARY");
}

const TOGGLE_LABELS = {
  get archive() { return templatesWording.text("filtering.archive"); },
  get restore() { return templatesWording.text("filtering.restore"); },
  get hide() { return templatesWording.text("filtering.hide"); },
  get show() { return templatesWording.text("filtering.show"); },
};

/** Which toggle a row offers, if any: the label and the accessible name both choose by it. */
export function toggleOf(scope: TemplateScope, template: TemplateOverview): "archive" | "restore" | "hide" | "show" | null {
  if (template.fallback) return null;
  if (scope === "library") return template.active ? "archive" : "restore";
  if (template.origin === "LIBRARY") return "hide";
  if (template.origin === "HIDDEN") return "show";
  return null;
}

export function toggleLabelOf(scope: TemplateScope, template: TemplateOverview): string | null {
  const toggle = toggleOf(scope, template);
  return toggle === null ? null : TOGGLE_LABELS[toggle];
}

/** A library template seen from a firm carries no reviser's name: the author is Uncava, not a colleague. */
export function reviserOf(scope: TemplateScope, template: TemplateOverview): string | null {
  if (template.revisedByName) return template.revisedByName;
  const isLibraryRow = template.origin === "LIBRARY" || template.origin === "HIDDEN";
  return scope === "workspace" && isLibraryRow ? "Uncava" : null;
}

function searchTextOf(template: TemplateOverview): string {
  return [
    template.title,
    template.code,
    template.summary ?? "",
    DISCIPLINE_LABELS[template.discipline],
    ...template.keywords,
  ]
    .join(" ")
    .toLowerCase();
}
