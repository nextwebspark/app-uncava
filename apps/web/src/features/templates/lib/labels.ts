import type { PositionDiscipline } from "../../position/api/types";
import type { TemplateScope } from "../api/types";
import { templatesWording } from "../wording";

/** The groups a Templates list is sorted into, in the order it shows them. */
export const DISCIPLINE_LABELS: Record<PositionDiscipline, string> = {
  get EXECUTIVE() { return templatesWording.text("labels.executive"); },
  get FINANCE() { return templatesWording.text("labels.finance"); },
  get OPERATIONS() { return templatesWording.text("labels.operations"); },
  get TECHNOLOGY() { return templatesWording.text("labels.technology"); },
  get PEOPLE() { return templatesWording.text("labels.people"); },
  get COMMERCIAL() { return templatesWording.text("labels.commercial"); },
  get GOVERNANCE() { return templatesWording.text("labels.governance"); },
  get INVESTMENT() { return templatesWording.text("labels.investment"); },
};

export const DISCIPLINES = Object.keys(DISCIPLINE_LABELS) as PositionDiscipline[];

export const TEMPLATE_LIBRARY_PATH = "/platform/templates";

export const SCOPE_COPY: Record<TemplateScope, { heading: string; path: string }> = {
  library: { get heading() { return templatesWording.text("labels.templates"); }, path: TEMPLATE_LIBRARY_PATH },
  workspace: { get heading() { return templatesWording.text("labels.templates"); }, path: "/settings/templates" },
};
