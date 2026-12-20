import type { WorkspaceVocabulary } from "../../../workspace/lib/vocabulary";
import type { ScorecardPanel } from "../../api/scorecardTypes";
import type { ReportSection } from "../../lib/useScorecardEditor";
import { candidatesWording } from "../../wording";

export const PANEL_LOOK: Record<ScorecardPanel, { label: string; dot: string; text: string; tint: string }> = {
  technical: {
    get label() { return candidatesWording.text("assessmentVocabulary.technical"); },
    dot: "bg-u-inferred",
    text: "text-u-inferred",
    tint: "bg-u-inferred-tint",
  },
  behavioural: {
    get label() { return candidatesWording.text("assessmentVocabulary.behavioural"); },
    dot: "bg-u-signal",
    text: "text-u-signal",
    tint: "bg-u-signal-tint",
  },
};

export function reportSectionsOf(
  vocabulary: WorkspaceVocabulary,
): readonly { id: ReportSection; title: string; placeholder: string }[] {
  return [
    {
      id: "careerSummary",
      title: candidatesWording.text("assessmentVocabulary.careerSummary"),
      placeholder: candidatesWording.text("assessmentVocabulary.theArcOfTheirCareer"),
    },
    {
      id: "coreValue",
      title: candidatesWording.text("assessmentVocabulary.coreValueToTheUnitLower", { unitLower: vocabulary.unitLower }),
      placeholder: candidatesWording.text("assessmentVocabulary.whatTheyWouldBringThat"),
    },
    {
      id: "concerns",
      title: candidatesWording.text("assessmentVocabulary.concernsAreasToProbe"),
      placeholder: candidatesWording.text("assessmentVocabulary.gapsRisksAndWhatTo"),
    },
    {
      id: "workingStyle",
      title: candidatesWording.text("assessmentVocabulary.personalityWorkingStyle"),
      placeholder: candidatesWording.text("assessmentVocabulary.howTheyLeadAndWork"),
    },
    { id: "motivation", title: candidatesWording.text("assessmentVocabulary.motivationForTheRole"), placeholder: candidatesWording.text("assessmentVocabulary.whyThisMoveAndWhy") },
  ];
}
