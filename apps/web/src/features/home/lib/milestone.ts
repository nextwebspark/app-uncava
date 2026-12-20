import { daysBetween } from "../../../lib/datetime/zone";
import { formatShortDate, formatWeekdayDate } from "../../../lib/datetime/format";
import type { Project, ProjectStage } from "../../projects/api/types";
import { STAGE_ORDER } from "../../projects/lib/filtering";
import { homeWording } from "../wording";

/** A position's next dated step, as Home's table says it: what, and when — or how late. */
export interface Milestone {
  label: string;
  when: string;
  overdue: boolean;
}

const reached = (stage: ProjectStage, step: ProjectStage) => STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(step);

/**
 * The first of the position's dates not yet met: the universe mapped by its mapping date (met once outreach is
 * live), the map or shortlist by its delivery date (met once delivered), then the target start, while it is ahead.
 * A date passed and not met is overdue. Null when the position has no date still in play.
 */
export function nextMilestoneOf(project: Project, today: string): Milestone | null {
  const steps: { step: "universe" | "map" | "shortlist" | "target"; date: string | null; label: string; met: boolean; lapses: boolean }[] = [
    {
      step: "universe",
      date: project.mappingTargetDate,
      label: homeWording.text("milestone.universeMapped"),
      met: reached(project.stage, "OUTREACH"),
      lapses: true,
    },
    {
      step: project.projectType === "MAPPING" ? "map" : "shortlist",
      date: project.deliveryDate,
      label: project.projectType === "MAPPING" ? homeWording.text("milestone.mapDelivered") : homeWording.text("milestone.shortlistDelivered"),
      met: reached(project.stage, "DELIVERED"),
      lapses: true,
    },
    { step: "target", date: project.targetDate, label: homeWording.text("milestone.targetStart"), met: reached(project.stage, "CLOSED"), lapses: false },
  ];
  for (const step of steps) {
    if (!step.date || step.met) continue;
    const days = daysBetween(today, step.date);
    if (days < 0) {
      if (!step.lapses) continue;
      return {
        label: homeWording.text("milestone.overdue", { step: step.step }),
        when: homeWording.text("milestone.wasDue", { date: formatShortDate(step.date) ?? step.date }),
        overdue: true,
      };
    }
    const when = days === 0 ? homeWording.text("milestone.today") : days === 1 ? homeWording.text("milestone.tomorrow") : (formatWeekdayDate(step.date) ?? step.date);
    return { label: step.label, when, overdue: false };
  }
  return null;
}
